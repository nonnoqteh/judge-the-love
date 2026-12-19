#!/bin/bash
# Exercise the exact release logic without contacting production or Docker.
set -euo pipefail
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
sed -e 's|^cd /opt/mewoghaser-kie$|cd "$tmp"|' -e 's|^state=/var/lib/mewo-release$|state="$tmp"|' deploy/continuous.sh > "$tmp/run"
export tmp sha=aaaaaaaaaaaa1111111111111111111111111111
echo SITE_HOST=example.org > "$tmp/.env.production-server"
git() {
  case "$1" in
    branch) echo main ;;
    rev-parse|ls-remote) echo "$sha" ;;
    diff) [[ $mode != infrastructure ]] ;;
  esac
}
docker() {
  echo "${RELEASE_TAG:-initial} $*" >> "$tmp/log"
  case "$*" in
    inspect*) echo mewo:bbbbbbbbbbbb ;;
    *backup.sh*) [[ $mode != backup ]] ;;
    *'run --rm --no-deps migrate') [[ $mode != migration ]] ;;
    *'up -d'*) [[ $mode != rollout || $RELEASE_TAG == bbbbbbbbbbbb ]] ;;
  esac
}
curl() {
  case "$*" in
    *api.github.com*)
      printf '{"workflow_runs":[{"event":"push","head_branch":"main","head_sha":"%s","status":"completed","conclusion":"success"}]}' "$([[ $mode == wrong ]] && echo stale || echo "$sha")" ;;
    */api/me) echo '{"profile":null}' ;;
    *) echo 'میوقصر کیه' ;;
  esac
}
export -f git docker curl
for mode in wrong infrastructure backup migration rollout success; do
  export mode
  : > "$tmp/log"
  if bash "$tmp/run"; then [[ $mode == success ]]; else [[ $mode != success ]]; fi
  case $mode in
    wrong|infrastructure) if grep -q 'build --pull' "$tmp/log"; then exit 1; fi ;;
    backup|migration) if grep -q 'up -d' "$tmp/log"; then exit 1; fi ;;
    rollout) grep -q '^bbbbbbbbbbbb .*up -d' "$tmp/log" ;;
    success) grep -q "$sha" "$tmp/success" ;;
  esac
  if [[ -f $tmp/failed ]]; then mv "$tmp/failed" "$tmp/failed-$mode"; fi
  echo "Passed $mode"
done
