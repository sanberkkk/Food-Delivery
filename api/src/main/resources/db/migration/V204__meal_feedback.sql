create table meal_feedback (
    week_id text not null,
    user_id text not null,
    day smallint not null check (day between 0 and 4),
    score smallint not null check (score between 1 and 5),
    updated_at timestamptz not null default now(),
    primary key (week_id, user_id, day),
    foreign key (week_id, user_id, day) references meal_assignment(week_id, user_id, day) on delete cascade
);
