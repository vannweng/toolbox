#!/usr/bin/env bash
# 打包 ZIP：每個工具一個，再加一個全部合集。輸出到 _zips/
# 解壓後資料夾名稱 = 工具 id，裡面有 manifest.json，可直接用 Figma 匯入。
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$ROOT/_zips"
rm -rf "$OUT"; mkdir -p "$OUT"
cd "$ROOT/tools"
for d in */; do
  id="${d%/}"
  cp "$ROOT/LICENSE" "$ROOT/tools/$id/LICENSE"
  zip -r -X -q "$OUT/$id.zip" "$id" -x '*.DS_Store'
  rm "$ROOT/tools/$id/LICENSE"
  echo "✔ $id.zip"
done
cp "$ROOT/LICENSE" "$ROOT/tools/LICENSE"
zip -r -X -q "$OUT/toolbox-all.zip" . -x '*.DS_Store'
rm "$ROOT/tools/LICENSE"
echo "✔ toolbox-all.zip"
