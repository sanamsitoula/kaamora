#!/usr/bin/env bash
# Back up PostgreSQL and the private KYC files into one timestamped folder.
#
#   DATABASE_URL=postgres://... BACKUP_DIR=/secure/path scripts/backup.sh
#
# Schedule it daily (cron or Task Scheduler). The folder holds identity documents:
# keep BACKUP_DIR encrypted, access-controlled, and copied off this machine.
set -euo pipefail
umask 077

: "${DATABASE_URL:?Set DATABASE_URL}"
: "${BACKUP_DIR:?Set BACKUP_DIR}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
MEDIA_DIR="${MEDIA_DIR:-$ROOT/backend/private_media}"
KEEP_DAYS="${KEEP_DAYS:-14}"

stamp="$(date -u +%Y%m%dT%H%M%SZ)"
mkdir -p "$BACKUP_DIR"
# Build under a temporary name so a failed run never looks like a good backup.
work="$(mktemp -d "$BACKUP_DIR/.partial-XXXXXX")"
trap 'rm -rf "$work"' EXIT

pg_dump --format=custom --no-owner --dbname="$DATABASE_URL" --file="$work/db.dump"
if [ -d "$MEDIA_DIR" ]; then
  tar -czf "$work/media.tar.gz" -C "$MEDIA_DIR" .
fi
(cd "$work" && sha256sum -- * > SHA256SUMS)
mv "$work" "$BACKUP_DIR/kaamsathi-$stamp"
trap - EXIT

# Only ever removes folders this script named, and only after a new one succeeded.
find "$BACKUP_DIR" -mindepth 1 -maxdepth 1 -type d -name 'kaamsathi-????????T??????Z' \
  -mtime "+$KEEP_DAYS" -exec rm -rf {} +
echo "$BACKUP_DIR/kaamsathi-$stamp"
