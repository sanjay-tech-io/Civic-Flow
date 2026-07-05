#!/usr/bin/env bash
# Nightly backup for a single-server, local-disk-storage deployment (see README.md's storage
# section - this script is what makes "local disk" an acceptable answer instead of a data-loss
# risk). Backs up the Postgres database and every uploaded report photo/video.
#
# Usage: ./scripts/backup.sh
# Requires: DATABASE_URL set (source apps/backend/.env first, or export it in cron's environment),
# pg_dump and tar on PATH.
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BACKUP_DIR="$ROOT_DIR/backups"
UPLOAD_DIR="$ROOT_DIR/apps/backend/uploads"
TIMESTAMP="$(date +%Y%m%d-%H%M%S)"

if [ -z "${DATABASE_URL:-}" ]; then
  echo "DATABASE_URL is not set - source apps/backend/.env first (e.g. 'set -a; . apps/backend/.env; set +a; ./scripts/backup.sh')" >&2
  exit 1
fi

mkdir -p "$BACKUP_DIR"

echo "Backing up database..."
pg_dump "$DATABASE_URL" | gzip > "$BACKUP_DIR/db-$TIMESTAMP.sql.gz"

if [ -d "$UPLOAD_DIR" ]; then
  echo "Backing up uploads..."
  tar czf "$BACKUP_DIR/uploads-$TIMESTAMP.tar.gz" -C "$ROOT_DIR/apps/backend" uploads
else
  echo "No uploads directory found at $UPLOAD_DIR - skipping (nothing uploaded yet?)"
fi

echo "Done: $BACKUP_DIR/db-$TIMESTAMP.sql.gz, $BACKUP_DIR/uploads-$TIMESTAMP.tar.gz"

# Restore:
#   Database:  gunzip -c backups/db-<timestamp>.sql.gz | psql "$DATABASE_URL"
#   Uploads:   tar xzf backups/uploads-<timestamp>.tar.gz -C apps/backend/
