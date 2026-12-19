#!/usr/bin/env bash
# Siteyi GitHub Pages'e yayınlar: web/ Monad testnet ayarıyla derlenir, çıktı gh-pages dalına gönderilir.
# Kullanım (repo kökünden, Git Bash): bash deploy/publish.sh
# Yalnızca Kerem çalıştırır. web/.env.local olsa bile aşağıdaki değişkenler onu ezer.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
REMOTE="$(git -C "$ROOT" remote get-url origin)"
SHA="$(git -C "$ROOT" rev-parse --short HEAD)"

cd "$ROOT/web"
VITE_CHAIN_ID=10143 \
VITE_RPC_URL=https://testnet-rpc.monad.xyz \
VITE_OPEN_ALARM_ADDRESS=0x4F691cF44D061Bc6fa373cEa567805B06A744a52 \
  pnpm build

if grep -rq "127.0.0.1:8545" dist/assets; then
  echo "HATA: derleme yerel zincire bakıyor, yayınlanmadı." >&2
  exit 1
fi

TMP="$(mktemp -d)"
cp -r dist/. "$TMP/"
touch "$TMP/.nojekyll"
cd "$TMP"
git init -q -b gh-pages
git add -A
git commit -q -m "yayın: main@$SHA"
git push -q -f "$REMOTE" gh-pages
echo "gh-pages dalına gönderildi (main@$SHA). Yayına çıkması 1-2 dakika sürer."
