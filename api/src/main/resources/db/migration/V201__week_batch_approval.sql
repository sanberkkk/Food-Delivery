-- Minimum parti gevşetilerek üretilen menü, admin onaylamadan CONFIRMED olamaz.
create table week_batch_approval (
    week_id     text primary key references week (id) on delete cascade,
    actor       text        not null,
    approved_at timestamptz not null default now()
);
