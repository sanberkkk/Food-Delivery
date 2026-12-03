alter table hub_assignment add column scheduled_days integer[] not null default ARRAY[0,1,2,3,4];
