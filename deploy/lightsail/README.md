# GoIELTS on AWS Lightsail (one server)

Everything runs on one Ubuntu 24.04 instance with Docker Compose:
`caddy` (80/443, automatic Let's Encrypt HTTPS) → `frontend` (nginx + React + SEO includes) → `backend` (Spring Boot) → `postgres` + `redis`.

## First setup
1. Lightsail → Create instance → Singapore → Linux/Unix → OS only → Ubuntu 24.04 → paste `launch-script.sh` as the launch script → 2 GB plan.
2. Networking: attach a static IP; IPv4 firewall: SSH 22, HTTP 80, HTTPS 443.
3. Connect using SSH (browser): `cat /opt/goielts/deploy_key.pub` → GitHub repo → Settings → Deploy keys → Add (read-only).
4. `sudo /opt/goielts/first-deploy.sh` → open `http://<static-ip>` after ~3 minutes.

## Day to day
- **Deploys:** push to `main`; the server checks GitHub every 2 minutes and rebuilds (`journalctl -u goielts-deploy -f`).
- **Settings/secrets:** `sudo nano /opt/goielts/.env`, then `sudo /opt/goielts/app/deploy/lightsail/deploy.sh --force`.
- **Admin password:** `sudo grep ADMIN_ /opt/goielts/.env`.
- **Logs:** `cd /opt/goielts/app/deploy/lightsail && sudo docker compose --env-file /opt/goielts/.env logs -f backend`.
- **Backups:** nightly at 03:00 to `/opt/goielts/backups` (14 days); set `BACKUP_S3_URI` to also copy to S3. Take Lightsail snapshots too.

## Connect the domain
1. Cloudflare DNS: `A @ → static IP` and `A www → static IP` (DNS only / grey cloud while Caddy gets the first certificate).
2. In `.env`: `SITE_ADDRESS=luyen-thi-ielts.com, www.luyen-thi-ielts.com`, `PUBLIC_BASE_URL=https://luyen-thi-ielts.com`,
   `APP_PRODUCTION=true`, `JWT_SECURE_COOKIE=true` → `deploy.sh --force`.
3. Optional: turn the Cloudflare proxy (orange cloud) on with SSL mode **Full (strict)**.

## Moving later (EC2, Kubernetes, RDS)
`backup.sh` produces a plain `pg_dump`; restore it into the new database and point `DB_URL` at it. The images are the same everywhere.
