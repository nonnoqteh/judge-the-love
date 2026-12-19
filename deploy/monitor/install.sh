#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
[[ $EUID == 0 ]]
/usr/bin/python3 -I -c 'import sqlite3'
install -m 755 status.py /usr/local/sbin/mewo-status
install -m 700 disk.py /usr/local/sbin/mewo-disk
install -m 644 mewo-monitor.service mewo-monitor.timer /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now mewo-monitor.timer
systemctl start mewo-monitor.service
/usr/local/sbin/mewo-status
