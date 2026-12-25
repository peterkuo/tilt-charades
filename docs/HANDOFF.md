# 專案交接（tilt-charades）

## 目標與使用情境
- **歪頭有戲｜Tilt Charades**（`v001 · Beta`）：補齊專案庫「貼額頭體感猜詞」品類的 S 級聚會遊戲。
- 目標為 100% 離線、大字高對比、實體翻牌機質感的橫向猜詞體驗：3 秒開局選題庫／演出模式／秒數，倒數 3-2-1 後滿版大字；往前點頭答對、往後仰跳過；原生提供觸控雙區備援（左＝跳過、右＝答對）與 iOS 體感一鍵授權。

## 使用者已確認的偏好、專案例外及原因
- 使用者授權自主完成 `tilt-charades` `v001 · Beta` 建置、驗證、本機 Git、GitHub 建倉與 Pages 發布、投遞公開目錄佇列、收尾並封存對話。
- 視覺遵循 `webapp-kit/docs/TASTE.md`：暖紙底色（`#f2efe8`）＋霧白實體翻牌卡（`#fbfaf6`）＋深岩灰主色（`#1c2026`）＋翠綠答對（`#1c6b48`）／低彩暗紅跳過（`#9e342d`）／暖黃銅最久題標記（`#9b6b18`）；等寬數字防抖動、全線條 SVG、禁用 emoji 主介面圖示。
- 版號 `v001 · Beta`（`version.js` 維持 `const RELEASE = 'v001';`，頁首低調顯示 `v001 · Beta by TaiOne`）。

## 檔案分工、資料保存、版本與快取機制
- `index.html` / `style.css` / `app.js`：主流程（設定／倒數／對局／結算）、體感物理、WebAudio 合成音效、觸控雙區、鍵盤快捷鍵、分享戰績與「？」自訂題庫。
- `word-packs.js`：6 大跨世代主題 × 30 題（`zh-TW` 180 題 + `en` 180 題，每題含 2 個禁講關鍵字提示）。
- `locales.js`：18 語系系統殼＋完整 `zh-TW`／`en` 遊戲介面＋其餘 16 語系精簡遊戲標籤。
- `tools/directory-names.json`：18 語系公開目錄名稱。
- `tools/icons.mjs`：純 Node zlib 產生實體翻牌＋上下傾角箭頭 PNG 圖示（180／192／512）。
- `sw.js` / `offline.html` / `download.js` / `versions.js` / `site.js`：沿用 `webapp-kit` 雙軌快取（瀏覽器自動／主畫面手動）、單檔離線與 GoatCounter 正式站限定計數。
- `localStorage` 僅存 `tilt-charades.language`、`tilt-charades.prefs`、`tilt-charades.customWords`。

## 本機預覽、測試、建置及發布指令
```sh
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
node tools/smoke.mjs
```

## GitHub 儲存庫、分支、Pages 來源、正式網址
- 儲存庫：`https://github.com/peterkuo/tilt-charades`（公開，`main` 根目錄部署 Pages）
- 正式網址：`https://peterkuo.github.io/tilt-charades/`（`https_enforced: true`）
- 產品發布提交：`1cb3b8d2f73d620baaab2617456bf336615a6e7e`（`main` 與 `origin/main` 一致）
- Pages 建置狀態：GitHub API 回報 `status: "built"`（build `1502812067`，耗時 `40.55s`，`updated_at: 2026-12-25T08:29:39Z`，無錯誤）。
- `origin/main` 內容核對：透過 GitHub API 確認 `version.js` 為 `const RELEASE = 'v001';`。
- 公開目錄投遞箱：已排入 `directory_queue`（`id: 9`，`version: v001`，`status: pending`）。
- Local 清單登記：已執行 `catalog.mjs --add tilt-charades "歪頭有戲"`；`--refresh` 因本機 4417 服務未啟動而未即時連線刷新。

## 已測項目與結果、實機待測項目
- `node tools/prepare-preview.mjs`：`Preview v001` 通過。
- `node --test tools/verify.mjs`：20 / 20 通過（含 18 語系完整鍵值、6 大題庫 × 30 題＝中英各 180 題、無萬向節鎖俯仰角投影公式、離線單檔一致性、雙軌快取、更新防護、GoatCounter 隔離、歷史版本規範、`directory-names.json` 驗證）。
- `node tools/stability-lint.mjs tilt-charades`：`0 error(s), 0 warn(s)`。
- `node tools/stability-smoke.mjs tilt-charades`：`5/5 gates` 通過。
- 無頭 Edge CDP E2E 實測：通過自訂題庫保存與重整還原、禁詞模式標籤、觸控雙區計分、結算最久題標記、合成 `DeviceOrientationEvent`（前傾答對／遲滯防連跳／回正重武裝／後仰跳過）、桌機 `1280×800`／橫向手機 `844×390`／直向手機 `390×844`（`zh-TW`、`en`、`de`、`ar` RTL）零水平溢位、0 `console.error` / 0 `pageerror`。
- **線上驗證備註**：本機 shell 執行 `Resolve-DnsName peterkuo.github.io` 解析至 `202.39.62.156`（同網段對既有的 `webApps/` 亦逾時），因此無法直接從本機 curl 驗證正式站 HTTPS 回應；部署狀態已由官方 GitHub Pages API 確認為 `built`。建議使用手機或正常 DNS 環境開啟 `https://peterkuo.github.io/tilt-charades/` 複驗。
- 實機待測：iPhone Safari iOS 13+ 體感權限彈窗、實際橫向貼額頭俯仰角手感（`±32°` 門檻／`±16°` 回正遲滯）與震動回饋、Android Chrome 陀螺儀方向。

## 已知限制與下一步
- 本機 GitHub OAuth token 未具 `workflow` scope，首次推送時已移除 `.github/workflows/verify.yml`（不影響 Pages `main` 根目錄部署）；日後若補授權可再加回 CI。
- 轉正前可再依實機聚會回饋微調體感觸發角與新增「隊伍積分／回合連戰」或更多語系內建題庫。
