#!/usr/bin/env bash
set -euo pipefail

# PostgreSQL ve dosya deposu yedekleme betiği (PDF 27)
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
OUT_DIR="${BACKUP_DIR:-./backups}/${STAMP}"
mkdir -p "${OUT_DIR}"

: "${DATABASE_URL:?DATABASE_URL ortam degiskeni gerekli}"
pg_dump --format=custom --no-owner --file="${OUT_DIR}/database.dump" "${DATABASE_URL}"

if [ -d "${UPLOAD_DIR:-./storage}" ]; then
  tar -czf "${OUT_DIR}/storage.tar.gz" -C "${UPLOAD_DIR:-./storage}" .
fi

echo "Yedek tamamlandi: ${OUT_DIR}"
