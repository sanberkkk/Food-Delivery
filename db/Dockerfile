FROM postgres:16-bookworm
RUN apt-get update \
 && apt-get install -y --no-install-recommends postgresql-16-postgis-3 postgresql-16-h3 \
 && rm -rf /var/lib/apt/lists/*
COPY init/20_h3.sql /docker-entrypoint-initdb.d/20_h3.sql
