#!/bin/bash
# Exercise the exact release logic without contacting production or Docker.
set -euo pipefail
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
sed -e 's|/usr/local/sbin/mewo-image|bash "$tmp/load"|' -e 's|^cd /opt/mewoghaser-kie$|cd "$tmp"|' -e 's|^state=/var/lib/mewo-release$|state="$tmp"|' deploy/continuous.sh > "$tmp/run"
sed 's|/var/tmp/mewo-image|$tmp/mewo-image|' deploy/load-image.sh > "$tmp/load"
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
    'image inspect --format'*) echo "linux/amd64 $([[ $mode == revision ]] && echo stale || echo "$sha")" ;;
    inspect*) echo mewo:bbbbbbbbbbbb ;;
    *backup.sh*) [[ $mode != backup ]] ;;
    *'run --rm --no-deps migrate') [[ $mode != migration ]] ;;
    *'up -d'*) [[ $mode != rollout || $RELEASE_TAG == bbbbbbbbbbbb ]] ;;
  esac
}
curl() {
  case "$*" in
    *api.github.com*/releases/tags/*)
      digest=$(printf qa | sha256sum | cut -d' ' -f1)
      printf '{"tag_name":"runtime-%s","assets":[{"state":"uploaded","digest":"sha256:%s","browser_download_url":"https://github.com/nonnoqteh/mewoghaser-kie/releases/download/runtime-%s/mewo-amd64.tar.gz"}]}' "$sha" "$digest" "$sha" ;;
    *releases/download/*)
      [[ $mode != offline ]] || return 22
      while [[ $1 != -o ]]; do shift; done
      if [[ $mode == corrupt ]]; then printf broken; else printf qa; fi > "$2" ;;
    *api.github.com*)
      printf '{"workflow_runs":[{"event":"push","head_branch":"main","head_sha":"%s","status":"completed","conclusion":"success"}]}' "$([[ $mode == wrong ]] && echo stale || echo "$sha")" ;;
    */api/me) echo '{"profile":null}' ;;
    *) echo 'میوقصر کیه' ;;
  esac
}
export -f git docker curl
for mode in wrong infrastructure offline corrupt revision backup migration rollout success; do
  export mode
  : > "$tmp/log"
  if bash "$tmp/run"; then [[ $mode == success ]]; else [[ $mode != success ]]; fi
  if grep -q ' build ' "$tmp/log"; then exit 1; fi
  case $mode in
    wrong|infrastructure|offline|corrupt) if grep -q "image load" "$tmp/log"; then exit 1; fi ;;
    revision) if grep -q 'backup.sh' "$tmp/log"; then exit 1; fi ;;
    backup|migration) if grep -q 'up -d' "$tmp/log"; then exit 1; fi ;;
    rollout) grep -q '^bbbbbbbbbbbb .*up -d' "$tmp/log" ;;
    success) grep -q "image load" "$tmp/log"; grep -q "$sha" "$tmp/success" ;;
  esac
  if [[ -f $tmp/failed ]]; then mv "$tmp/failed" "$tmp/failed-$mode"; fi
  echo "Passed $mode"
done

# Use real Git to reproduce the original installer permissions and preserve edits.
(
  unset -f git
  mkdir -p "$tmp/repo/deploy"
  cp deploy/{prepare-files.sh,backup.sh,init-db.sh,Caddyfile} "$tmp/repo/deploy/"
  cd "$tmp/repo"
  git init -q
  git config core.filemode true
  git add deploy
  git -c user.name=QA -c user.email=qa@example.org commit -qm fixture
  chmod 644 deploy/backup.sh
  [[ $(git diff --name-only) == deploy/backup.sh ]]
  sh deploy/prepare-files.sh
  git diff --exit-code HEAD
  echo '# local edit' >> deploy/backup.sh
  chmod 644 deploy/backup.sh
  if sh deploy/prepare-files.sh; then exit 1; fi
  grep -q '^# local edit' deploy/backup.sh
  [[ ! -x deploy/backup.sh ]]
  echo "Passed mode repair and local edit protection"
)
