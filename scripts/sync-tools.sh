#!/usr/bin/env bash
# 把各工具「要給使用者的檔案」從原始資料夾複製進 tools/。
# 用法：在 toolbox/ 底下執行  bash scripts/sync-tools.sh
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SRC="$(cd "$ROOT/.." && pwd)"          # 各工具原始資料夾所在處（本機）
OUT="$ROOT/tools"

copy_plain() {  # 單純的外掛資料夾：manifest + code.js + ui.html + README
  local from="$1" to="$2"
  rm -rf "$OUT/$to"; mkdir -p "$OUT/$to"
  for f in manifest.json code.js ui.html README.md; do
    [ -f "$SRC/$from/$f" ] && cp "$SRC/$from/$f" "$OUT/$to/$f"
  done
  echo "✔ $to"
}

# 表格與設計延伸：需先在原始專案 node build.mjs 產生 dist/
rm -rf "$OUT/table-importer"; mkdir -p "$OUT/table-importer/dist"
cp "$SRC/figma-table-importer/manifest.json" "$OUT/table-importer/"
cp "$SRC/figma-table-importer/dist/code.js" "$SRC/figma-table-importer/dist/ui.html" "$OUT/table-importer/dist/"
cp "$SRC/figma-table-importer/INSTALL.txt" "$OUT/table-importer/README.txt"
echo "✔ table-importer"

copy_plain bug-reporter bug-reporter
copy_plain device-frames device-frames
find "$OUT" -name .DS_Store -delete
