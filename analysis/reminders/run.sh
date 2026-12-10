#!/bin/sh
# Kör ett SQL-skript mot den lokala databasen: sh run.sh 01-deltagare-15.sql
docker exec -i sci-postgres-1 sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -A -F"|"' < "$(dirname "$0")/$1" | grep -v '^SELECT\|^CREATE INDEX\|^ANALYZE'
