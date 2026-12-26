#!/usr/bin/env bash
# Prove a backup restores: load it into a new scratch database, compare, drop it.
#
#   DATABASE_URL=postgres://.../kaamsathi scripts/test_restore.sh /secure/path/kaamsathi-<stamp>
#
# DATABASE_URL is only read. The scratch database name is generated here.
set -euo pipefail

: "${DATABASE_URL:?Set DATABASE_URL}"
backup="${1:?Give the backup folder}"
scratch="restore_test_$(date +%s)_$$"
scratch_url="${DATABASE_URL%/*}/$scratch"

(cd "$backup" && sha256sum --quiet -c SHA256SUMS)
psql -qX "$DATABASE_URL" -c "CREATE DATABASE $scratch"
trap 'psql -qX "$DATABASE_URL" -c "DROP DATABASE IF EXISTS $scratch"' EXIT
pg_restore --exit-on-error --no-owner --dbname="$scratch_url" "$backup/db.dump"

tables="$(psql -XAt "$scratch_url" -c \
  "SELECT quote_ident(tablename) FROM pg_tables WHERE schemaname='public' ORDER BY 1" | tr -d '\r')"
[ -n "$tables" ] || { echo "FAIL: no tables restored"; exit 1; }
total=0
for table in $tables; do
  rows="$(psql -XAt "$scratch_url" -c "SELECT count(*) FROM $table" | tr -d '\r')"
  total=$((total + rows))
done
users="$(psql -XAt "$scratch_url" -c "SELECT count(*) FROM accounts_user" | tr -d '\r')"
[ "$users" -gt 0 ] || { echo "FAIL: no users restored"; exit 1; }
if [ -f "$backup/media.tar.gz" ]; then tar -tzf "$backup/media.tar.gz" > /dev/null; fi
echo "OK: $(echo "$tables" | wc -l) tables, $total rows, $users users restored"
