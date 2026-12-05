#!/usr/bin/env bash
# Pull the latest main branch and rebuild/restart only what changed. Safe to run any time.
#   deploy.sh          deploy if GitHub has new commits
#   deploy.sh --force  rebuild and restart even if nothing changed
set -euo pipefail
APP=/opt/goielts/app
COMPOSE="docker compose -f $APP/deploy/lightsail/docker-compose.yml --env-file /opt/goielts/.env"
exec 9>/opt/goielts/deploy.lock
flock -n 9 || { echo "another deploy is running"; exit 0; }

cd "$APP"
git fetch --quiet origin main
if [ "${1:-}" != "--force" ] && [ "$(git rev-parse HEAD)" = "$(git rev-parse origin/main)" ]; then
  exit 0
fi
git reset --quiet --hard origin/main
echo "$(date -Is) deploying $(git log --oneline -1)"
$COMPOSE up -d --build --remove-orphans
# The Caddyfile is mounted from git, so pick up edits without dropping connections
$COMPOSE exec -T caddy caddy reload --config /etc/caddy/Caddyfile >/dev/null 2>&1 || true
docker image prune -f >/dev/null
echo "$(date -Is) deployed $(git rev-parse --short HEAD)"
