#!/usr/bin/env bash
set -euo pipefail

# Yedekten geri yükleme betiği (PDF 27)
BACKUP_PATH="${1:?Kullanim: ./scripts/restore.sh <yedek-klasoru>}"
: "${DATABASE_URL:?DATABASE_URL ortam degiskeni gerekli}"

pg_restore --clean --if-exists --no-owner --dbname="${DATABASE_URL}" "${BACKUP_PATH}/database.dump"

if [ -f "${BACKUP_PATH}/storage.tar.gz" ]; then
  mkdir -p "${UPLOAD_DIR:-./storage}"
  tar -xzf "${BACKUP_PATH}/storage.tar.gz" -C "${UPLOAD_DIR:-./storage}"
fi

echo "Geri yukleme tamamlandi: ${BACKUP_PATH}"
