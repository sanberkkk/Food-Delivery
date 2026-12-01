-- Kişi 3 (V200–V299): hub hizmet alanı hücreleri.
-- H3 kimliği metin olarak saklanır (JavaScript 64-bit kaybı yok).
-- Satırlar h3-pg varsa R__geo_analytics.sql içinde doldurulur; yoksa Java H3Service halkayı hesaplar.

create table service_area (
    hub_id  text not null references hub (id) on delete cascade,
    h3_cell text not null,
    primary key (hub_id, h3_cell)
);
create index service_area_cell on service_area (h3_cell);
