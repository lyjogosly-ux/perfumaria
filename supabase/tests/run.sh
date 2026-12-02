#!/usr/bin/env bash
# Executa as migrations num Postgres local descartável e roda os testes de regras de negócio e RLS.
# Uso: DATABASE_URL=postgres://postgres@localhost:5432/postgres bash supabase/tests/run.sh
#   (Postgres 15+ com extensões pg_trgm e unaccent; NÃO use o banco de produção)
set -euo pipefail
cd "$(dirname "$0")/../.."
: "${DATABASE_URL:?Defina DATABASE_URL apontando para um Postgres de TESTE}"
DB="perfumaria_teste_$$"
psql "$DATABASE_URL" -q -c "create database $DB" >/dev/null
trap 'psql "$DATABASE_URL" -q -c "drop database if exists $DB" >/dev/null; for r in anon authenticated service_role; do psql "$DATABASE_URL" -q -c "drop role if exists $r" >/dev/null 2>&1 || true; done' EXIT
BASE="${DATABASE_URL%%\?*}"; QS="${DATABASE_URL#"$BASE"}"
URL="${BASE%/*}/$DB$QS"
for r in anon authenticated service_role; do psql "$DATABASE_URL" -q -c "drop role if exists $r" >/dev/null 2>&1 || true; done
for f in supabase/tests/00_supabase_stub.sql supabase/migrations/*.sql; do psql "$URL" -q -v ON_ERROR_STOP=1 -f "$f" >/dev/null; done
for t in supabase/tests/0[1-9]_*.sql; do
  echo "== $t"
  psql "$URL" -q -t -v ON_ERROR_STOP=1 -f "$t" 2>&1 | grep -E "ok -|ERROR|FALHOU" | sed 's/.*NOTICE:  //'
done
