# 剛剛の數位小教室｜Bio-Class v5.3.12

## ✅ 以後新增單元：只編輯 apps.json

`apps.json` 是**唯一的單元資料來源**。網站建置程式會從它自動：

1. 繪製首頁與各次選單，包含灰色卡片、外部站與原本順序。
2. 找出屬於 `pipipopo7410.github.io` 的自製教材，去重複並自動製作離線鏡像候選清單。
3. 將完整清單編入首頁備援程式，避免 PWA 斷網時使用過時的寫死清單。
4. 產生 `portal-version.json`、建置識別 `buildId`、同步寫入首頁程式與 Service Worker。
5. 用 GitHub Actions 檢查版本與教材清單一致，通過後才部署。

**新增新單元不需再修改** `scripts/build_offline.py`、`sw.js`、`app.js`、`index.html` 或 workflow。
`GITHUB_SHA` 及教材鏡像版本決定 buildId，發生變更即自動換版本；週期性建置無變更就不打擾 iPad。

## 如何新增單元

首頁新增一張卡片，只需在 `apps.json` 的 `topics` 陣列正確位置加一筆：

```json
{
  "id": "cell-transport",
  "name": "物質運輸",
  "url": "https://pipipopo7410.github.io/Cell-Transport/"
}
```

若要加入分類選單，將該筆放在對應 `children` 內；`id` 全站不得重複。
自製教材必須具有對應的公開 GitHub 儲存庫及網站入口 `index.html`，離線鏡像才可能建立成功。
必要時可設 `"offline": false` 停止嘗試鏡像；大型教材可加 `"offlineMaxBytes": 180000000`。
若頁面路徑與 GitHub 儲存庫名稱不同，可加 `"offlineRepo": "實際儲存庫名稱"`。
同一網站多個入口若需要共用離線快取，可加同一個 `offlineModuleId`。既有分類四階段會自動合併。
明確標為 `"external": true` 的網站只連結、不鏡像、不附加返回首頁按鈕。

## 上傳（只需要一次整包覆蓋）

1. 下載 ZIP、解壓縮，**不要把 ZIP 本身當成一個檔案上傳 GitHub**。
2. 建議使用 GitHub Desktop → `Bio-Class` → Repository → Show in Explorer。
3. 選取解壓縮內的**所有檔案及資料夾**，複製覆蓋到儲存庫根目錄。
   - 特別留意 `scripts/build_offline.py`
   - 特別留意隱藏資料夾 `.github/workflows/build-offline.yml`
   - `scripts/sources.json` 會被覆蓋成**已停用告示**；新程式不再讀取，真正清單只有 `apps.json`。
4. GitHub Desktop：Commit → Push origin。
5. GitHub Actions → `Build offline classroom`，確定 `build` 與 `deploy` 都成功。
6. 點開 [版本資料](https://pipipopo7410.github.io/Bio-Class/portal-version.json)，確認 `buildId` 不等於 `source-preview`；再點首頁右上角更新鍵。

⚠️ 用 GitHub 網頁版 `Add files via upload` 只傳根目錄的檔案，**可能漏傳資料夾**，是之前版本檢查失效的主因。完整覆蓋請優先使用 GitHub Desktop。

## iPad 與離線

- 每次連網進站自動檢查版本**一次**，亦可右上角手動檢查。無定時輪詢。
- 新版本在首頁閒置時更新，不中斷學生正在操作的次選單或教材。
- 入口網站更新不會清除 `gg-module-v1-*` 離線教材資料。
- 舊版 PWA 若卡住，可使用 [獨立修復頁](https://pipipopo7410.github.io/Bio-Class/refresh.html)，不需要在首頁加一張修復卡片。
- 鏡像成功**不代表完全離線可用**；需在 iPad 關閉 Wi-Fi 後驗證互動功能。

## 測試

- `python3 tests/verify.py`：完整目錄、13 張卡片、16 個離線候選項、灰色 PK、JS 語法。
- `python3 tests/test_release.py`：模擬只新增第 17 個教材；不用修改別的設定。
- `python3 scripts/build_offline.py --fixture <fixtures> --output <output> --no-vendor`：建立完整本機測試站台。
- GitHub Actions 在每次正式部署前重新建置全部候選單元並比對版本。

本次已通過 Python/JS 靜態檢查與 16→17 教材的本機 fixture 建置；尚未在真實 iPad 上驗證 Safari 行為。
