#!/bin/sh
set -eu
cd "$(dirname "$0")"
mkdir -p assets
cp ../backend/panel/* assets/
cp ../public/icon.svg assets/
cp ../node_modules/@fontsource-variable/vazirmatn/files/vazirmatn-arabic-wght-normal.woff2 assets/font.woff2
cp ../public/Vazirmatn-LICENSE.txt assets/
cat monitor.js device.js > assets/device.js
cp Go-LICENSE.txt assets/
cat device.css monitor.css >>assets/panel.css
sed -i '/<script src="\/panel.js"/a\    <script src="/device.js" defer></script>' assets/index.html
GOOS=windows GOARCH=amd64 CGO_ENABLED=0 go build -trimpath -ldflags="-s -w -H=windowsgui" -o MewoPanel.exe .
