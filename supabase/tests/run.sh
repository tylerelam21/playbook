#!/usr/bin/env bash
# Test the migrations and access rules on a throwaway local Postgres.
# Needs Postgres 16 binaries (initdb, pg_ctl, psql). Run as root or a normal user.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
bin="${PG_BIN:-/usr/lib/postgresql/16/bin}"
dir="$(mktemp -d /tmp/gadraw-pg.XXXXXX)"
chmod 755 "$dir"
run() { if [ "$(id -u)" = 0 ]; then su postgres -c "$*"; else bash -c "$*"; fi; }
[ "$(id -u)" = 0 ] && chown postgres "$dir"
run "$bin/initdb -D $dir/data -A trust >/dev/null"
run "$bin/pg_ctl -D $dir/data -o '-p 5499 -k $dir -c wal_level=logical' -l $dir/log -w start >/dev/null"
trap 'run "$bin/pg_ctl -D $dir/data -m fast stop >/dev/null"; rm -rf "$dir"' EXIT
psql=(psql -h "$dir" -p 5499 -U postgres -v ON_ERROR_STOP=1 -q -d postgres)
"${psql[@]}" -f "$here/stub_supabase.sql"
for f in "$here"/../migrations/*.sql; do "${psql[@]}" -f "$f"; done
"${psql[@]}" -f "$here/rls_test.sql" 2>&1 | grep -E "ok:|FAILED|ERROR|PASSED" | sed 's/^psql:[^:]*:[0-9]*: //; s/^NOTICE:  //'
