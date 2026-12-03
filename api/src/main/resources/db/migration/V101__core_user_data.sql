-- Kişi 1 · Hafta 2: KVKK açık rıza kaydı ve abonelik takvimi.

-- Rıza bir olay günlüğüdür: her onay ve geri çekme ayrı satır, hiçbiri silinmez/güncellenmez.
-- Geçerli durum = kullanıcının o türdeki en son satırı. Metin değişince sürüm artar ve yeniden onay istenir.
create table consent (
    id           bigserial primary key,
    user_id      text        not null references app_user (id) on delete cascade,
    kind         text        not null check (kind in ('HEALTH_DATA')),
    text_version text        not null,
    granted      boolean     not null,        -- true: onay, false: geri çekme
    actor        text        not null,        -- hesap id'si, 'seed' veya 'legacy-demo'
    at           timestamptz not null default now()
);
create index consent_latest on consent (user_id, kind, at desc, id desc);

-- Sabit haftalık abonelik. Satır yoksa varsayılan: hafta içi her gün, günde bir öğün.
create table subscription (
    user_id       text        primary key references app_user (id) on delete cascade,
    days          text[]      not null
        check (cardinality(days) between 1 and 5
            and days <@ array ['MON','TUE','WED','THU','FRI']::text[]),
    meals_per_day smallint    not null default 1 check (meals_per_day = 1),
    updated_at    timestamptz not null default now()
);
