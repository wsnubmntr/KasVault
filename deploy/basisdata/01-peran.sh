#!/bin/sh
# Aplikasi memakai peran terbatas: boleh mengubah baris, tidak boleh mengubah tabel.
set -e
psql -v ON_ERROR_STOP=1 -v sandi="$APP_PASSWORD" -U "$POSTGRES_USER" -d "$POSTGRES_DB" <<'SQL'
CREATE ROLE kasvault_app LOGIN PASSWORD :'sandi';
GRANT USAGE ON SCHEMA public TO kasvault_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO kasvault_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO kasvault_app;
SQL
