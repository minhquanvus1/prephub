#!/usr/bin/env bash
# Nightly database dump to /opt/goielts/backups (keeps 14 days). Restore:
#   gunzip -c FILE.sql.gz | docker compose -f /opt/goielts/app/deploy/lightsail/docker-compose.yml --env-file /opt/goielts/.env exec -T postgres psql -U goielts goielts
# If BACKUP_S3_URI (e.g. s3://goielts-backups) is set in .env and the AWS CLI is configured, the dump is also uploaded there.
set -euo pipefail
. /opt/goielts/.env
umask 077
mkdir -p /opt/goielts/backups && chmod 700 /opt/goielts/backups
F=/opt/goielts/backups/goielts-$(date +%F-%H%M).sql.gz
docker compose -f /opt/goielts/app/deploy/lightsail/docker-compose.yml --env-file /opt/goielts/.env \
  exec -T postgres pg_dump -U goielts --no-owner goielts | gzip > "$F"
find /opt/goielts/backups -name '*.sql.gz' -mtime +14 -delete
if [ -n "${BACKUP_S3_URI:-}" ] && command -v aws >/dev/null; then aws s3 cp "$F" "$BACKUP_S3_URI/" --only-show-errors; fi
echo "$(date -Is) backup $F ($(du -h "$F" | cut -f1))"
