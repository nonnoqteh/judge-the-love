#!/bin/bash
set -euo pipefail
: "${GITHUB_SHA:?}" "${TEST_DATABASE_URL:?}"
image="mewo:${GITHUB_SHA:0:12}"
docker build --platform linux/amd64 --label "org.opencontainers.image.revision=$GITHUB_SHA" -t "$image" .
docker run --rm --network host -e DATABASE_URL="$TEST_DATABASE_URL" "$image" npm run db:migrate
cleanup() {
  docker logs ci-web || true
  docker logs ci-api || true
  docker rm -f ci-web ci-api >/dev/null || true
}
trap cleanup EXIT
docker run --name ci-api -d --network host -e DATABASE_URL="$TEST_DATABASE_URL" \
  -e APP_ORIGIN=https://example.org -e SESSION_SECRET="$(openssl rand -hex 32)" \
  -e ADMIN_TOKEN="$(openssl rand -hex 32)" "$image" node backend/server.mts
docker run --name ci-web -d --network host -e EDGE_API=1 "$image"
curl --retry 10 --retry-connrefused --retry-delay 2 -fsS http://127.0.0.1:3100/health/ready
curl --retry 10 --retry-connrefused --retry-delay 2 -fsS http://127.0.0.1:3000/ | grep 'میوقصر کیه' >/dev/null
curl -fsS 'http://127.0.0.1:3100/api/stories?q=check' | grep '"items"' >/dev/null
docker save "$image" | gzip -2 > mewo-amd64.tar.gz
sha256sum mewo-amd64.tar.gz
du -h mewo-amd64.tar.gz
docker image load -i mewo-amd64.tar.gz
test "$(docker image inspect --format '{{.Os}}/{{.Architecture}} {{index .Config.Labels "org.opencontainers.image.revision"}}' "$image")" = "linux/amd64 $GITHUB_SHA"
