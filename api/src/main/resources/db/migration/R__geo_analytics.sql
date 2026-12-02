-- Tekrarlanabilir (repeatable) migration: analitik görünümler.
-- Eklentiden bağımsız görünümler her zaman kurulur. h3-pg / PostGIS kuruluysa
-- (docker db imajı) ek görünümler de oluşturulur; değilse sessizce atlanır.

create or replace view v_demand_r8 as
select h3_r8                                                     as cell,
       count(*)                                                  as users,
       count(*) filter (where source = 'WAITLIST')               as waitlist,
       count(*) filter (where subscription_status = 'ACTIVE')    as active
from app_user
group by h3_r8;

create or replace view v_demand_r7 as
select h3_r7 as cell, count(*) as users
from app_user
group by h3_r7;

-- EM hub yeri girdisi: talep hücresi hiçbir hub service_area kaydında değil.
-- service_area satırları seed'de Java H3 ile (ve h3-pg varsa aşağıda yeniden) doldurulur.
create or replace view v_uncovered_demand as
select d.cell, d.users, d.waitlist
from v_demand_r8 d
where not exists (select 1 from service_area s where s.h3_cell = d.cell);

do $$
begin
    if exists (select 1 from pg_extension where extname = 'h3') then
        -- Hub hizmet alanı ve kapsanan talep doğrudan SQL'de (h3-pg).
        execute $v$
            create or replace view v_hub_coverage as
            select h.id as hub_id, count(u.id) as users_in_ring
            from hub h
                     cross join lateral h3_grid_disk(h.h3_r8::h3index, h.service_ring) as ring(cell)
                     join app_user u on u.h3_r8 = ring.cell::text
            group by h.id
        $v$;
        if exists (
            select 1 from information_schema.tables
            where table_schema = 'public' and table_name = 'service_area'
        ) then
            execute 'delete from service_area';
            execute $i$
                insert into service_area (hub_id, h3_cell)
                select h.id, ring.cell::text
                from hub h
                         cross join lateral h3_grid_disk(h.h3_r8::h3index, h.service_ring) as ring(cell)
            $i$;
            execute $v$
                create or replace view v_uncovered_demand as
                select d.cell, d.users, d.waitlist
                from v_demand_r8 d
                where not exists (select 1 from service_area s where s.h3_cell = d.cell)
            $v$;
        end if;
    end if;
    if exists (select 1 from pg_extension where extname = 'postgis') then
        -- GIS araçları (QGIS vb.) için nokta geometrisi.
        execute $v$
            create or replace view v_user_geo as
            select id, h3_r8, source, ST_SetSRID(ST_MakePoint(lng, lat), 4326) as geom
            from app_user
        $v$;
    end if;
    if exists (select 1 from pg_extension where extname = 'h3_postgis') then
        execute $v$
            create or replace view v_demand_r8_geom as
            select d.*, h3_cell_to_boundary_geometry(d.cell::h3index) as geom
            from v_demand_r8 d
        $v$;
    end if;
end
$$;
