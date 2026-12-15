Table Importer（Figma 外掛）安裝方式

1. 解壓縮這個 zip，資料夾放在固定位置（之後不要搬動或刪除）。
2. 開啟 Figma 桌面版（網頁版無法匯入開發中外掛）。
3. 選單 Plugins → Development → Import plugin from manifest…（從 manifest 匯入外掛）。
4. 選這個資料夾裡的 manifest.json。
5. 之後從 Plugins → Development → Table Importer 開啟。

功能：
- 插入表格：檔案（Excel / CSV / Markdown / Notion 匯出 .zip）、Google Sheets 連結、貼上表格。
- 資料合併：把表格每一列填進 Component 版型。版型的文字圖層改名成欄位名稱（例如「#人名」），
  或在文字中寫 {{人名}}。可「延伸」複製多份，或「取代」既有版型，最多 50 筆。
