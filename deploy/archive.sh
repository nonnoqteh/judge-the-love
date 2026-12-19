#!/usr/bin/env bash
# Run on the Docker host. Only the public encryption key is needed here.
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."
: "${BACKUP_PUBLIC_KEY:?Set BACKUP_PUBLIC_KEY to the verified public key file}"
: "${BACKUP_REMOTE:?Set BACKUP_REMOTE to a configured rclone remote and folder}"
[[ "$BACKUP_REMOTE" =~ ^[a-zA-Z0-9_][a-zA-Z0-9_-]*:.+ && -r "$BACKUP_PUBLIC_KEY" ]] || exit 2
for tool in docker gpg rclone sha256sum; do command -v "$tool" >/dev/null; done
compose=(docker compose -p "${COMPOSE_PROJECT_NAME:-mewoghaser}" --env-file "${MEWO_ENV_FILE:-.env.production-server}")
archive=$("${compose[@]}" exec -T backup sh -ec '
  latest=$(find /backups -type f -name "mewo-*.dump" -mmin -1560 | sort | tail -1)
  test -n "$latest" || { echo "No recent database backup" >&2; exit 1; }
  pg_restore -l "$latest" >/dev/null
  printf "%s" "$latest"
')
[[ "$archive" =~ ^/backups/mewo-[0-9]{8}T[0-9]{6}Z.dump$ ]] || exit 2
temp=$(mktemp -d)
trap 'rm -f -- "$temp/backup.gpg"; rmdir -- "$temp"' EXIT
"${compose[@]}" exec -T backup cat "$archive" |
  gpg --batch --recipient-file "$BACKUP_PUBLIC_KEY" --output "$temp/backup.gpg" --encrypt
target="${BACKUP_REMOTE%/}/${archive##*/}.gpg"
rclone copyto --immutable "$temp/backup.gpg" "$target"
expected=$(sha256sum < "$temp/backup.gpg")
actual=$(rclone cat "$target" | sha256sum)
[[ "$expected" == "$actual" ]] || { echo "Backup verification failed" >&2; exit 1; }
echo "Verified ${archive##*/}.gpg"
