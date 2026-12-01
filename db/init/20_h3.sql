-- İlk açılışta (boş veri dizini) çalışır. Şema Flyway ile Spring Boot tarafından kurulur.
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS h3;
CREATE EXTENSION IF NOT EXISTS h3_postgis CASCADE;
