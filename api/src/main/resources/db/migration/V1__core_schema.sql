-- YemekKapımda çekirdek şema.
-- Bilinçli olarak eklenti (PostGIS / h3-pg) gerektirmez: H3 hücreleri uygulama katmanında
-- (Uber h3-java) hesaplanıp metin olarak saklanır. Eklentiler varsa R__geo_analytics.sql
-- ek analitik görünümleri kurar. Böylece şema her PostgreSQL'de çalışır (yedek plan).

-- ---------------------------------------------------------------- katalog
create table allergen (
    id   text primary key,
    name text not null
);

create table ingredient (
    id   text primary key,
    name text not null
);

create table ingredient_allergen (
    ingredient_id text not null references ingredient (id) on delete cascade,
    allergen_id   text not null references allergen (id),
    primary key (ingredient_id, allergen_id)
);

create table dish (
    id          text primary key,
    name        text    not null,
    description text    not null default '',
    region      text    not null default '',
    active      boolean not null default true
);

create table dish_ingredient (
    dish_id       text not null references dish (id) on delete cascade,
    ingredient_id text not null references ingredient (id),
    primary key (dish_id, ingredient_id)
);

-- Yemeğin alerjenleri elle girilmez; malzemelerinden türetilir.
create view dish_allergen as
select distinct di.dish_id, ia.allergen_id
from dish_ingredient di
         join ingredient_allergen ia on ia.ingredient_id = di.ingredient_id;

-- ---------------------------------------------------------------- hub'lar
create table hub (
    id               text primary key,
    name             text             not null,
    neighborhood     text             not null,
    lat              double precision not null,
    lng              double precision not null,
    h3_r8            text             not null,
    h3_r9            text             not null,
    daily_capacity   int              not null check (daily_capacity > 0),
    max_daily_dishes int              not null default 4 check (max_daily_dishes > 0),
    max_week_menu    int              not null default 8 check (max_week_menu > 0),
    min_batch        int              not null default 3 check (min_batch > 0),
    service_ring     int              not null default 4 check (service_ring between 0 and 20),
    active           boolean          not null default true
);

-- Çapraz bulaşma: bu mutfakta işlenen alerjenler.
create table hub_allergen_flag (
    hub_id      text not null references hub (id) on delete cascade,
    allergen_id text not null references allergen (id),
    primary key (hub_id, allergen_id)
);

-- MCLP aday tesisleri (mutfak başvuruları).
create table hub_candidate (
    id           text primary key,
    name         text             not null,
    neighborhood text             not null,
    lat          double precision not null,
    lng          double precision not null,
    h3_r8        text             not null,
    status       text             not null default 'APPLIED'
        check (status in ('APPLIED', 'APPROVED', 'REJECTED'))
);

-- ---------------------------------------------------------------- kullanıcılar
create table app_user (
    id                  text primary key,
    display_name        text             not null,
    neighborhood        text             not null,
    lat                 double precision not null,
    lng                 double precision not null,
    h3_r7               text             not null,
    h3_r8               text             not null,
    h3_r9               text             not null,
    source              text             not null check (source in ('SUBSCRIBER', 'WAITLIST')),
    subscription_status text             not null default 'ACTIVE'
        check (subscription_status in ('ACTIVE', 'UNPAID', 'CANCELED', 'NONE')),
    created_at          timestamptz      not null default now()
);
create index app_user_h3_r8 on app_user (h3_r8);
create index app_user_h3_r7 on app_user (h3_r7);

-- KVKK: alerji bilgisi sağlık verisi (özel nitelikli kişisel veri).
-- Ayrı tabloda, uygulama katmanında AES-GCM ile şifreli tutulur; açık rıza zamanı saklanır.
create table user_health (
    user_id       text        primary key references app_user (id) on delete cascade,
    allergies_enc bytea       not null,
    severe        boolean     not null default false,
    key_version   int         not null default 1,
    consent_at    timestamptz not null,
    updated_at    timestamptz not null default now()
);

-- Beğeni puanı: yemek veya malzeme düzeyinde (1..5).
create table user_preference (
    user_id text     not null references app_user (id) on delete cascade,
    item_id text     not null,
    score   smallint not null check (score between 1 and 5),
    primary key (user_id, item_id)
);

-- ---------------------------------------------------------------- haftalık döngü
create table week (
    id         text primary key,                -- ör. 2026-W48
    label      text        not null,
    starts_on  date        not null,
    cutoff_at  timestamptz not null,
    status     text        not null default 'DRAFT'
        check (status in ('DRAFT', 'LOCKED', 'OPTIMIZED', 'CONFIRMED', 'IN_PRODUCTION', 'DELIVERED')),
    version    int         not null default 0,  -- iyimser kilit
    updated_at timestamptz not null default now()
);

create table week_transition (
    id          bigserial primary key,
    week_id     text        not null references week (id),
    from_status text,
    to_status   text        not null,
    actor       text        not null,
    note        text,
    at          timestamptz not null default now()
);

-- Kilit anında dondurulan kullanıcı -> hub eşleşmesi (hub_id null: kapsama dışı / kapasite).
create table hub_assignment (
    week_id text not null references week (id),
    user_id text not null references app_user (id),
    hub_id  text references hub (id),
    reason  text not null,
    primary key (week_id, user_id)
);
create index hub_assignment_hub on hub_assignment (week_id, hub_id);

-- Veritabanı tabanlı iş kuyruğu: hub başına bir iş, FOR UPDATE SKIP LOCKED ile alınır.
create table optimization_job (
    id            bigserial primary key,
    week_id       text        not null references week (id),
    hub_id        text        not null references hub (id),
    status        text        not null default 'QUEUED'
        check (status in ('QUEUED', 'RUNNING', 'DONE', 'FAILED')),
    attempts      int         not null default 0,
    run_after     timestamptz not null default now(),
    locked_by     text,
    locked_at     timestamptz,
    result_status text,                          -- OK | DEGRADED | FAILED (optimizer)
    stats         jsonb,
    validation    jsonb,
    last_error    text,
    created_at    timestamptz not null default now(),
    finished_at   timestamptz,
    unique (week_id, hub_id)
);
create index optimization_job_pick on optimization_job (status, run_after);

create table menu_day (
    week_id       text     not null references week (id),
    hub_id        text     not null references hub (id),
    day           smallint not null check (day between 0 and 6),
    dish_id       text     not null references dish (id),
    portions      int      not null check (portions >= 0),
    solver_status text,
    primary key (week_id, hub_id, day, dish_id)
);

-- En büyük tablo: haftaya göre bölümlenir (Bölüm 3.5, darboğaz 3).
-- Yeni hafta oluşturulurken o haftanın bölümü açılır; default bölüm güvenlik ağıdır.
create table meal_assignment (
    week_id    text        not null,
    user_id    text        not null,
    day        smallint    not null check (day between 0 and 6),
    hub_id     text        not null,
    dish_id    text        not null,
    score      int         not null,
    source     text        not null check (source in ('OPTIMIZER', 'GREEDY', 'SWAP')),
    updated_at timestamptz not null default now(),
    primary key (week_id, user_id, day)
) partition by list (week_id);
create table meal_assignment_default partition of meal_assignment default;
create index meal_assignment_hub_day on meal_assignment (week_id, hub_id, day, dish_id);

-- ShedLock: zamanlanmış işlerin birden çok API örneğinde tek kez çalışması.
create table shedlock (
    name       varchar(64)  primary key,
    lock_until timestamp    not null,
    locked_at  timestamp    not null,
    locked_by  varchar(255) not null
);
