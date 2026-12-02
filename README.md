# 剛剛の數位小教室 Bio-Class v5.3.11｜版本檢查修復

## 為何右上角出現「目前無法確認版本」？

已發現 GitHub main 分支上仍使用過期的 `scripts/build_offline.py` 與 `.github/workflows/build-offline.yml`：
舊建置流程未將 `portal-version.json` 放進發布用 `_site/`，也未將 `__GG_BUILD_ID__` 換成真正的版本識別。
因此首頁有更新按鈕，卻無法有效檢查版本；這不一定是 iPad 網路問題。

## 本版修正

1. **完整的網站檔案一起更新**，尤其不得漏掉 `scripts/` 和隱藏資料夾 `.github/`。
2. 建置流程自動產生 `portal-version.json` 與一致的 `buildId`。
3. GitHub Actions 部署前新增檢查：版本檔缺失或版本未注入時中止部署。
4. 手動檢查更新時，不再把 404 誤報成「請檢查網路」。
5. 查詢版本必須成功連上網路，不用離線快取假裝確認是最新版。
6. 保留 13 張卡片、灰色雙人 PK、養分次選單、右上角更新鍵、離線教材，及原有固定全畫面設計。

## 上傳步驟（非常重要）

解壓 ZIP，選取 ZIP 內**所有檔案及資料夾**，覆蓋本機 `Bio-Class` 儲存庫根目錄。
特別確認 `scripts/build_offline.py` 和 `.github/workflows/build-offline.yml` 已被覆蓋。
在 GitHub Desktop 的 Changes 畫面，應看到 `scripts/build_offline.py` 及 `.github/workflows/build-offline.yml` 有變動。
Commit、Push，等 GitHub Actions `Build offline classroom` 的 build 和 deploy 均成功，再於 Safari 重新開啟入口。

如 iPad 仍殘留舊版畫面，可透過 `https://pipipopo7410.github.io/Bio-Class/refresh.html` 修復入口快取；不必清除整個 github.io 的網站資料。

## 測試範圍

程式語法、完整打包、離線 fixture 建置、版本檔產出、識別一致性、13 張首頁卡片及 16 個單元候選項。
iPad 實機仍須部署後驗收。
