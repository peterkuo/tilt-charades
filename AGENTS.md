# tilt-charades 專案規則

本專案為獨立靜態 Web App「歪頭有戲｜Tilt Charades」（`v001 · Beta`），遵循同層 `webapp-kit` 之 `AGENTS.md`、`docs/TASTE.md`、`design.md`、`languages.md`、`legal.md` 與 `publishing.md`。

## 專案定位與範圍
- 橫向貼額頭體感猜詞派對工具：100% 純靜態離線可用、零外部執行期 CDN、純 WebAudio 合成音效。
- 介面預設支援 18 語系系統殼（`zh-TW` 與 `en` 為完整翻譯，其餘 16 語系含完整系統說明與精簡遊戲標籤）；內建題庫涵蓋 `zh-TW`（繁中）與 `en`（英文），各 6 大主題 × 30 題＝**180 題**，另支援於「？」內貼上自訂題庫（僅存本機 `localStorage`）。
- 支援兩種輸入模式：陀螺儀傾角（`DeviceOrientationEvent`，以螢幕法線 Z 軸分量 `cos(β)·cos(γ)` 計算無萬向節鎖俯仰角，支援 iOS 13+ 一鍵授權）與原生觸控雙區備援（點左半＝跳過、點右半＝答對），並具感應器逾時自動降級防呆。

## 版號與發布
- `version.js` 採三位數版號（首版 `v001`）；頁首於版號旁低調標記 `v001 · Beta by TaiOne`（`Beta` 試作標記）。
- 預覽前執行 `node tools/prepare-preview.mjs`；測試執行 `node --test tools/verify.mjs` 與 `node tools/smoke.mjs`；發布須從乾淨的 `main` 分支經 `tools/publish.mjs` 執行（並配合 `gh-throttle.mjs` 與 `directory-queue.mjs`）。
- 統計端點限定正式站 `https://peterkuo.github.io/tilt-charades/`（GoatCounter），排除本機、離線檔、測試站與任何私人參數／自訂題庫。

## 儲存鍵
- `tilt-charades.language`（手動語系）
- `tilt-charades.prefs`（題庫、模式、秒數、操作方式、音效）
- `tilt-charades.customWords`（自訂題庫陣列）
- 歷史版本封存由 `tools/history.mjs` 自動隔離為 `archive:tilt-charades:<version>:`。
