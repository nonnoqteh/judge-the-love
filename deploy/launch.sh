#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
host=${1:-mewoghaser-kie.nonnoqteh.ir}
for tool in git docker curl openssl ss getent bash sha256sum python3; do
  command -v "$tool" >/dev/null || { echo "Missing $tool"; exit 1; }
done
docker compose version
docker info >/dev/null
getent ahostsv4 "$host" >/dev/null || { echo "Set the DNS A record for $host first."; exit 1; }
compose() {
  docker compose -p mewoghaser --env-file .env.production-server "$@"
}
if [ ! -e .env.production-server ]; then
  if docker volume inspect mewoghaser_pgdata >/dev/null 2>&1; then
    echo "Restore .env.production-server for the existing database first."
    exit 1
  fi
  sh deploy/configure.sh "$host"
fi
grep -Fxq "SITE_HOST=$host" .env.production-server || { echo "Domain differs from saved configuration."; exit 1; }
compose config -q
if [ -z "$(compose ps -q edge)" ] && ss -Hltn '( sport = :80 or sport = :443 )' | grep -q .; then
  echo "Existing web server found. Use the reverse proxy instructions in docs/PRODUCTION.md."
  exit 1
fi
if [ -z "$(compose ps -q api)" ] && ss -Hltn 'sport = :3100' | grep -q .; then
  echo "Port 3100 is already in use. No services were stopped."
  exit 1
fi
sh deploy/prepare-files.sh
export RELEASE_TAG=$(git rev-parse --short=12 HEAD)
bash deploy/load-image.sh "$(git rev-parse HEAD)"
if docker volume inspect mewoghaser_pgdata >/dev/null 2>&1; then
  compose up -d --wait --wait-timeout 120 db
  compose run --rm --no-deps --entrypoint /bin/sh backup /backup.sh
fi
compose up -d --no-build --wait --wait-timeout 240
for i in $(seq 1 36); do
  if curl --fail --silent --max-time 5 --resolve "$host:443:127.0.0.1" "https://$host/api/me" | grep -q '"profile"' &&
     curl --fail --silent --max-time 5 --resolve "$host:443:127.0.0.1" "https://$host/" | grep -q 'میوقصر کیه'; then
    echo "Local HTTPS verified. Check https://$host/ from a second network."
    exit 0
  fi
  sleep 5
done
echo "HTTPS verification failed. Check DNS, firewall and edge logs."
exit 1
