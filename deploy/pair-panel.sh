#!/bin/sh
# Explicit owner-run enrolment of one device. The device has no shell or forwarding.
set -eu
umask 077
cd "$(dirname "$0")/.."
home=/var/lib/mewo-panel
user=mewo-panel
test "$(id -u)" = 0 || { echo "Run as root"; exit 1; }
if [ "${1:-}" = revoke ]; then
  test -f "$home/.managed-by-mewo" || exit 1
  unlink "$home/.ssh/authorized_keys"
  echo "Device revoked."
  exit
fi
test -f .env.production-server
test -f /etc/ssh/ssh_host_ed25519_key.pub
python3 -I - "$1" <<'PY'
import base64, sys
key = base64.b64decode(sys.argv[1], validate=True)
if len(key)!=51 or key[:19]!=b'\0\0\0\x0bssh-ed25519\0\0\0 ':
    sys.exit("Invalid device public key")
PY
if id "$user" >/dev/null 2>&1; then
  test -f "$home/.managed-by-mewo" && test "$(getent passwd "$user" | cut -d: -f6)" = "$home" || exit 1
else
  test ! -e "$home"
  useradd --system --user-group --home-dir "$home" --no-create-home --shell /bin/sh "$user"
  install -d -m 750 -o root -g "$user" "$home"
  touch "$home/.managed-by-mewo"
fi
install -d -m 750 -o root -g "$user" "$home/.ssh"
install -o root -g "$user" -m 640 deploy/panel-bridge.py "$home/bridge.py"
python3 -I - <<'PY'
import json,os,grp
from pathlib import Path
cfg=dict(l.split('=',1) for l in Path('.env.production-server').read_text().splitlines() if '=' in l and not l.startswith('#'))
p=Path('/var/lib/mewo-panel/api.new')
p.write_text(json.dumps(dict(origin='https://'+cfg['SITE_HOST'],key=cfg['ADMIN_TOKEN'])))
os.chown(p,0,grp.getgrnam('mewo-panel').gr_gid)
p.chmod(0o640)
p.replace(p.with_name('api.json'))
PY
printf 'restrict,command="/usr/bin/python3 -I /var/lib/mewo-panel/bridge.py" ssh-ed25519 %s\n' "$1" > "$home/.ssh/device.new"
chown root:"$user" "$home/.ssh/device.new"
chmod 640 "$home/.ssh/device.new"
mv "$home/.ssh/device.new" "$home/.ssh/authorized_keys"
sh deploy/monitor/enable-panel.sh
ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub | awk '{print $2}'
