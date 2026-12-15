# W's Toolbox

個人小工具合集網站（目前是 Figma 外掛）。靜態網站，資料集中在 `site/tools.json`，用 GitHub Pages 發佈，ZIP 用 GitHub Releases 發佈。

## 資料夾

| 路徑 | 用途 |
|---|---|
| `site/tools.json` | 所有工具的資料（名稱、介紹、功能、步驟、版本）。**新增工具只要改這個檔** |
| `site/build.mjs` | 讀 tools.json 產生整個網站到 `_site/` |
| `site/assets/shots/` | 放截圖與 GIF，檔名填進 tools.json 的 `thumb`／`demo`／`gallery` |
| `tools/<id>/` | 每個工具「給使用者的檔案」，會被打包成 ZIP |
| `scripts/sync-tools.sh` | 從本機各工具原始資料夾複製最新檔案進 `tools/` |
| `scripts/package-zips.sh` | 打包 ZIP 到 `_zips/` |

## 日常流程

```bash
# 1. 工具改好之後，同步進來（表格工具需先在它的專案跑 node build.mjs）
bash scripts/sync-tools.sh

# 2. 本機預覽網站
node site/build.mjs && open _site/index.html

# 3. 推到 main：網站自動部署
git add -A && git commit -m "更新工具" && git push

# 4. 要發佈新版 ZIP：打標籤，Actions 會自動打包到 Releases
git tag v1.0.0 && git push --tags
```

下載連結固定指向 `releases/latest/download/<工具id>.zip` 與 `toolbox-all.zip`，所以每次發新版後網站不用改。

## 新增一個工具

1. 把檔案放進 `tools/<新id>/`（要有 `manifest.json`；可以在 `scripts/sync-tools.sh` 加一段同步）。
2. 在 `site/tools.json` 的 `tools` 加一筆（照現有的格式）。
3. 如果是新類型（例如 `Web Tool`），在 `categories` 加一筆；首頁的篩選標籤會自動出現。
4. 截圖放 `site/assets/shots/`，填進 `thumb`、`demo`、`gallery`。沒填會顯示示意圖。

## 第一次上線要做的設定

1. 在 GitHub repo 的 **Settings → Pages → Source** 選 **GitHub Actions**。
2. `site/tools.json` 的 `site.repo` 填實際的 `帳號/repo名稱`（目前預設 `vannweng/toolbox`）（下載與 GitHub 連結都從這來）。
3. 至少發佈一次 Release（打標籤），ZIP 下載連結才會有檔案。

## 授權

[MIT](LICENSE)，可自由使用、修改與散布。
