#!/bin/bash
# Installed separately. Only deploy application updates on the existing production stack.
set -euo pipefail
umask 077
cd /opt/mewoghaser-kie
state=/var/lib/mewo-release
exec 9>"$state/lock"
flock -n 9 || exit 0
repo=nonnoqteh/mewoghaser-kie
compose() { docker compose -p mewoghaser --env-file .env.production-server "$@"; }
host=$(sed -n 's/^SITE_HOST=//p' .env.production-server)
[[ $host =~ ^[a-zA-Z0-9.-]+$ ]]
healthy() {
  local url="https://$host" args=(-fsS --max-time 8 --resolve "$host:443:127.0.0.1")
  curl "${args[@]}" "$url/api/me" | grep '"profile"' >/dev/null &&
    curl "${args[@]}" "$url/" | grep 'میوقصر کیه' >/dev/null
}
start_app() {
  export RELEASE_TAG="$1"
  compose up -d --no-deps --no-build --wait --wait-timeout 180 api web || return 1
  for i in {1..10}; do
    if healthy; then return 0; fi
    sleep 3
  done
  return 1
}
rollback() {
  local old target
  read -r old target < "$state/pending"
  [[ $old =~ ^[0-9a-f]{12}$ && $target =~ ^[0-9a-f]{40}$ ]]
  echo "Rolling application back to $old. Database retained."
  start_app "$old" || { echo "Rollback needs operator attention"; exit 1; }
  mv "$state/pending" "$state/failed"
  exit 1
}
if [[ -f $state/pending ]]; then rollback; fi
running() {
  docker inspect --format '{{.Config.Image}}' "$(compose ps -q "$1")"
}
old=$(running api)
[[ $old =~ ^mewo:[0-9a-f]{12}$ && $(running web) == "$old" ]]
old=${old#mewo:}
[[ $(git branch --show-current) == main ]] || { echo "Expected main branch"; exit 1; }
changes=$(git status --porcelain --untracked-files=no)
if [[ -n $changes ]]; then
  echo "Deployment stopped. Review local changes to tracked files:" >&2
  printf '%s\n' "$changes" >&2
  exit 1
fi
git fetch --quiet "https://github.com/$repo.git" refs/heads/main
target=$(git rev-parse FETCH_HEAD)
tag=${target:0:12}
if [[ $tag == "$old" ]]; then echo "Current $old"; exit 0; fi
if [[ -f $state/failed ]] && grep -q " $target$" "$state/failed"; then
  echo "Failed release $target held for review"; exit 1
fi
git merge-base --is-ancestor HEAD "$target"
# Keep the host configuration and database services under operator control.
if ! git diff --quiet HEAD "$target" -- compose.yaml deploy/Caddyfile deploy/init-db.sh deploy/backup.sh; then
  echo "Infrastructure changed. Review and apply manually."; exit 1
fi
url="https://api.github.com/repos/$repo/actions/workflows/verify.yml/runs?event=push&branch=main&head_sha=$target&per_page=1"
curl -fsS --max-time 30 "$url" | python3 -c '
import json,sys
runs=json.load(sys.stdin)["workflow_runs"]
if not runs or not all(runs[0].get(k)==v for k,v in dict(
    event="push",head_branch="main",head_sha=sys.argv[1],
    status="completed",conclusion="success").items()):
    sys.exit("Waiting for successful Verify on main "+sys.argv[1])
' "$target"
healthy
docker image inspect "mewo:$old" >/dev/null
git merge --ff-only "$target"
export RELEASE_TAG="$tag"
compose config -q
/usr/local/sbin/mewo-image "$target"
# A newer push while downloading should supersede this release.
[[ $(git ls-remote "https://github.com/$repo.git" refs/heads/main | cut -f1) == "$target" ]]
compose run --rm --no-deps --entrypoint /bin/sh backup /backup.sh
printf '%s %s\n' "$old" "$target" > "$state/next"
mv "$state/next" "$state/pending"
if ! compose run --rm --no-deps migrate; then
  mv "$state/pending" "$state/failed"
  echo "Migration failed. Previous containers retained."
  exit 1
fi
if ! start_app "$tag"; then rollback; fi
mv "$state/pending" "$state/success"
echo "Verified release $target"
