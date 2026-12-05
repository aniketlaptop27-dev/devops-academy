#!/usr/bin/env bash
# Builds the portable Windows package: dist/DevOps-Academy/ (+ .zip)
#   DevOps Academy.exe   launcher (Go): starts the server and opens Brave
#   runtime/node.exe     official Node.js for Windows (bundled, no install needed)
#   app/                 Next.js standalone server, static assets, videos, seed.db
# Requirements on the build machine: Node 22, Go 1.22+, zip. Run from the repo root.
set -euo pipefail

NODE_VERSION="${NODE_VERSION:-22.23.4}"
OUT=dist/DevOps-Academy
TMP=dist/build-tmp
LIBSQL_VERSION=$(node -p "require('fs').readFileSync('node_modules/libsql/package.json','utf8').match(/\"version\": \"([^\"]+)\"/)[1]")

rm -rf dist && mkdir -p "$OUT/app" "$OUT/runtime" "$TMP"

echo "▸ Building the standalone server"
rm -rf .next
NEXT_STANDALONE=1 npx next build
cp -r .next/standalone/. "$OUT/app/"
cp -r .next/static "$OUT/app/.next/static"
cp -r public "$OUT/app/public"
rm -f "$OUT/app/.env" "$OUT/app/.env."*   # never ship a local .env (the launcher provides settings)

echo "▸ Swapping in Windows native modules (libsql $LIBSQL_VERSION)"
rm -rf "$OUT/app/node_modules/@libsql/linux-"* "$OUT/app/node_modules/@libsql/darwin-"* "$OUT/app/node_modules/@img" "$OUT/app/node_modules/sharp"
( cd "$TMP" && npm pack "@libsql/win32-x64-msvc@$LIBSQL_VERSION" "node-win-x64@$NODE_VERSION" >/dev/null )
mkdir -p "$OUT/app/node_modules/@libsql/win32-x64-msvc"
tar -xzf "$TMP"/libsql-win32-x64-msvc-*.tgz -C "$OUT/app/node_modules/@libsql/win32-x64-msvc" --strip-components=1
tar -xzf "$TMP"/node-win-x64-*.tgz -C "$TMP"
cp "$TMP/package/bin/node.exe" "$OUT/runtime/node.exe"

echo "▸ Building the pre-seeded database"
npx tsx scripts/build-seed-db.ts "$OUT/app/seed.db"

echo "▸ Building the launcher"
( cd launcher && GOOS=windows GOARCH=amd64 CGO_ENABLED=0 go build -trimpath -ldflags "-s -w" -o "../$OUT/DevOps Academy.exe" . )
( cd "$TMP" && npm init -y >/dev/null && npm i resedit@2 --silent )
NODE_PATH="$TMP/node_modules" node launcher/stamp.cjs "$OUT/DevOps Academy.exe" launcher/app.ico

cp launcher/README-FIRST.txt "$OUT/README-FIRST.txt"
rm -rf "$TMP"

echo "▸ Zipping"
( cd dist && zip -qr -9 DevOps-Academy-Windows.zip DevOps-Academy )
du -sh "$OUT" dist/DevOps-Academy-Windows.zip
