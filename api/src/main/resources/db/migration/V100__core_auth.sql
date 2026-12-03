-- Kişi 1 (V100–V199): kimlik doğrulama.
-- Giriş bilgisi (e-posta, şifre özeti, rol) app_user'dan ayrı tutulur: app_user adres/abonelik profilidir ve
-- kayıt anında henüz adres olmadığı için oluşmaz; PUT /me/address ile oluşup bu hesaba bağlanır (Hafta 2).

create table user_account (
    id            text primary key,                       -- UUID metin (contracts: ID'ler UUID)
    email         text        not null unique,            -- uygulama küçük harfe çevirir
    password_hash text        not null,                   -- pbkdf2-sha256$iter$tuz$özet
    role          text        not null check (role in ('USER', 'KITCHEN', 'ADMIN')),
    display_name  text        not null,
    app_user_id   text unique references app_user (id) on delete set null,
    hub_id        text references hub (id) on delete cascade,   -- mutfak hesabı hub ile birlikte silinir
    created_at    timestamptz not null default now(),
    last_login_at timestamptz,
    constraint user_account_email_lower check (email = lower(email)),
    -- Mutfak hesabı bir hub'a bağlıdır; USER/ADMIN hub taşımaz.
    constraint user_account_hub_role check ((role = 'KITCHEN') = (hub_id is not null))
);
create index user_account_role on user_account (role);
