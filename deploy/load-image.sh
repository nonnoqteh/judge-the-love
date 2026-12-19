#!/bin/bash
# Receive an image for a full, verified Git commit. Never compile on the VPS.
set -euo pipefail
umask 077
target=${1:?Expected full Git commit}
[[ $target =~ ^[0-9a-f]{40}$ && $(uname -m) == x86_64 ]] || exit 1
repo=nonnoqteh/mewoghaser-kie
name=mewo-amd64.tar.gz
release=runtime-$target
url="https://github.com/$repo/releases/download/$release/$name"
digest=$(curl -fsS --retry 2 --max-time 30 "https://api.github.com/repos/$repo/releases/tags/$release" |
  python3 -c '
import json,re,sys
data=json.load(sys.stdin)
asset, = [a for a in data["assets"] if a["browser_download_url"]==sys.argv[1] and a["state"]=="uploaded"]
digest=asset.get("digest") or ""
if data["tag_name"]!=sys.argv[2] or not re.fullmatch("sha256:[a-f0-9]{64}",digest):
    sys.exit("Missing release checksum or mismatched tag")
print(digest[7:])
' "$url" "$release")
staging=$(mktemp -d /var/tmp/mewo-image.XXXXXXXX)
trap 'rm -f -- "$staging/image.gz"; rmdir -- "$staging"' EXIT
echo "Downloading tested image for $target"
curl --proto '=https' -fsSL --retry 2 --connect-timeout 20 --max-time 900 --retry-max-time 900 -o "$staging/image.gz" "$url"
printf '%s  %s\n' "$digest" "$staging/image.gz" | sha256sum --check -
docker image load -i "$staging/image.gz"
actual=$(docker image inspect --format '{{.Os}}/{{.Architecture}} {{index .Config.Labels "org.opencontainers.image.revision"}}' "mewo:${target:0:12}")
[[ $actual == "linux/amd64 $target" ]] || { echo "Image revision or architecture mismatch"; exit 1; }
