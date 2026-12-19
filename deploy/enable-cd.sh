#!/bin/bash
set -euo pipefail
cd /opt/mewoghaser-kie
[[ $EUID == 0 && -f .env.production-server && $(git branch --show-current) == main ]]
for tool in systemctl flock git python3 docker curl sha256sum; do command -v "$tool" >/dev/null; done
sh deploy/prepare-files.sh
install -d -m 700 /var/lib/mewo-release
install -m 700 deploy/load-image.sh /usr/local/sbin/mewo-image
install -m 700 deploy/continuous.sh /usr/local/sbin/mewo-release
cat >/etc/systemd/system/mewo-release.service <<'UNIT'
[Unit]
Description=Publish verified Mewo main release
After=network-online.target docker.service
Requires=docker.service

[Service]
Type=oneshot
ExecStart=/usr/local/sbin/mewo-release
TimeoutStartSec=45min
Environment=GIT_TERMINAL_PROMPT=0
UMask=0077
UNIT
cat >/etc/systemd/system/mewo-release.timer <<'UNIT'
[Unit]
Description=Check Mewo main every five minutes

[Timer]
OnBootSec=2min
OnUnitInactiveSec=5min
Unit=mewo-release.service

[Install]
WantedBy=timers.target
UNIT
systemctl daemon-reload
systemctl enable --now mewo-release.timer
echo "Checking GitHub release. Follow progress with journalctl -fu mewo-release.service"
if ! systemctl start mewo-release.service; then
  journalctl -u mewo-release.service -n 25 --no-pager
  exit 1
fi
journalctl -u mewo-release.service -n 10 --no-pager
