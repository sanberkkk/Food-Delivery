create table kitchen_production (
    week_id text not null references week(id),
    hub_id text not null references hub(id),
    day smallint not null check (day between 0 and 4),
    status text not null check (status in ('IN_PRODUCTION', 'DELIVERED')),
    updated_at timestamptz not null default now(),
    actor text not null,
    primary key (week_id, hub_id, day)
);
