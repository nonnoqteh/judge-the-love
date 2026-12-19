#!/bin/sh
# Older launch.sh installed the tracked backup script as 0644. Never replace local edits.
set -eu
cd "$(dirname "$0")/.."
for file in deploy/init-db.sh deploy/backup.sh deploy/Caddyfile; do
  if [ ! -f "$file" ] || [ -L "$file" ] ||
     ! git diff --cached --quiet HEAD -- "$file" ||
     ! git show "HEAD:$file" | cmp -s - "$file"; then
    echo "Review local changes to $file before deploying." >&2
    exit 1
  fi
done
chmod 755 deploy/init-db.sh deploy/backup.sh
chmod 644 deploy/Caddyfile
