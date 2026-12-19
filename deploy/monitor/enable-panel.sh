#!/bin/sh
set -eu
cd "$(dirname "$0")"
home=/var/lib/mewo-panel
test "$(id -u)" = 0
if ! test -f "$home/.managed-by-mewo"; then
  echo 'Pair the Windows app first. Pairing enables monitoring automatically.'
  exit 1
fi
if ! systemctl is-active --quiet mewo-monitor.timer; then bash install.sh; fi
install -m 700 export.py /usr/local/sbin/mewo-summary
install -m 644 mewo-summary.service /etc/systemd/system/
install -d -m 755 /etc/systemd/system/mewo-monitor.service.d
printf '[Unit]\nWants=mewo-summary.service\n' >/etc/systemd/system/mewo-monitor.service.d/summary.conf
systemctl daemon-reload
systemctl start mewo-summary.service
install -o root -g mewo-panel -m 640 ../panel-bridge.py "$home/bridge.py"
echo 'Panel monitoring enabled'
