#!/bin/bash
# Lightsail "launch script" (runs once as root on first boot of a fresh Ubuntu 24.04 instance).
# Installs Docker, adds 2 GB swap, creates a GitHub deploy key and /opt/goielts/.env with random secrets.
# Then: add /opt/goielts/deploy_key.pub to GitHub → repo Settings → Deploy keys (read-only),
#       and run:  sudo /opt/goielts/first-deploy.sh
# Lightsail runs launch scripts with /bin/sh, so this file must stay POSIX sh (no bash-only syntax).
set -eux
exec >>/var/log/goielts-setup.log 2>&1

if [ ! -f /swapfile ]; then
  fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
  echo 'vm.swappiness=10' > /etc/sysctl.d/99-swap.conf && sysctl -p /etc/sysctl.d/99-swap.conf
fi
timedatectl set-timezone Asia/Ho_Chi_Minh || true

export DEBIAN_FRONTEND=noninteractive
apt-get update
apt-get install -y docker.io docker-compose-v2 git unattended-upgrades
systemctl enable --now docker
usermod -aG docker ubuntu

mkdir -p /opt/goielts/backups /root/.ssh
[ -f /root/.ssh/goielts_deploy ] || ssh-keygen -t ed25519 -N '' -C goielts-lightsail -f /root/.ssh/goielts_deploy
cp /root/.ssh/goielts_deploy.pub /opt/goielts/deploy_key.pub && chmod 644 /opt/goielts/deploy_key.pub
cat > /root/.ssh/config <<'EOF'
Host github.com
  IdentityFile /root/.ssh/goielts_deploy
  IdentitiesOnly yes
  StrictHostKeyChecking accept-new
EOF
chmod 600 /root/.ssh/config

if [ ! -f /opt/goielts/.env ]; then
  PG=$(openssl rand -hex 24)
  cat > /opt/goielts/.env <<EOF
# GoIELTS production settings. Edit, then: sudo /opt/goielts/app/deploy/lightsail/deploy.sh --force
POSTGRES_PASSWORD=$PG
DB_PASSWORD=$PG
JWT_SECRET=$(openssl rand -base64 48 | tr -d '\n')
ADMIN_EMAIL=admin@goielts.local
ADMIN_PASSWORD=$(openssl rand -base64 18 | tr -d '\n/+=')
SEED_ENABLED=true
# Before HTTPS: SITE_ADDRESS=:80, PUBLIC_BASE_URL=http://<ip>, APP_PRODUCTION=false, JWT_SECURE_COOKIE=false
# With the domain: SITE_ADDRESS=luyen-thi-ielts.com, www.luyen-thi-ielts.com / PUBLIC_BASE_URL=https://luyen-thi-ielts.com
#                  APP_PRODUCTION=true, JWT_SECURE_COOKIE=true
SITE_ADDRESS=:80
PUBLIC_BASE_URL=http://localhost
APP_PRODUCTION=false
JWT_SECURE_COOKIE=false
MEDIA_BASE_URL=
ANTHROPIC_API_KEY=
EOF
  chmod 600 /opt/goielts/.env
fi

cat > /opt/goielts/first-deploy.sh <<'EOF'
#!/bin/bash
# Clone the app, start it, and install the auto-deploy (every 2 min) and nightly backup timers.
set -eux
[ -d /opt/goielts/app/.git ] || git clone git@github.com:minhquanvus1/prephub.git /opt/goielts/app
IP=$(curl -fsS https://checkip.amazonaws.com | tr -d '\n')
grep -q '^PUBLIC_BASE_URL=http://localhost' /opt/goielts/.env && sed -i "s#^PUBLIC_BASE_URL=.*#PUBLIC_BASE_URL=http://$IP#" /opt/goielts/.env
D=/opt/goielts/app/deploy/lightsail
cat > /etc/systemd/system/goielts-deploy.service <<UNIT
[Unit]
Description=GoIELTS: deploy new commits from GitHub
After=docker.service network-online.target
[Service]
Type=oneshot
ExecStart=$D/deploy.sh
UNIT
cat > /etc/systemd/system/goielts-deploy.timer <<UNIT
[Unit]
Description=GoIELTS: check GitHub for new commits every 2 minutes
[Timer]
OnBootSec=2min
OnUnitActiveSec=2min
[Install]
WantedBy=timers.target
UNIT
cat > /etc/systemd/system/goielts-backup.service <<UNIT
[Unit]
Description=GoIELTS: database backup
[Service]
Type=oneshot
ExecStart=$D/backup.sh
UNIT
cat > /etc/systemd/system/goielts-backup.timer <<UNIT
[Unit]
Description=GoIELTS: nightly database backup at 03:00
[Timer]
OnCalendar=*-*-* 03:00:00
Persistent=true
[Install]
WantedBy=timers.target
UNIT
systemctl daemon-reload
$D/deploy.sh --force
systemctl enable --now goielts-deploy.timer goielts-backup.timer
echo "GoIELTS is starting at http://$IP (the API needs ~2-3 minutes on first boot)."
EOF
chmod 700 /opt/goielts/first-deploy.sh
echo "SETUP DONE"
