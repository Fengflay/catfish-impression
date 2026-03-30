# CMPAA-23 交接文件

## 任務

- Sprint 1 Iterate：本機驗證流程
- 範圍：修正 `wrangler dev` 因 `compatibility_date` 造成的不穩定啟動，並把 README / operations / handoff 的本機驗證指令收斂成單一路徑

## 本次完成

- 新增 backend 整合測試，直接執行 `npm run dev -w @catfish/backend`，鎖住「不需要額外覆蓋 `compatibility_date` 也能啟動」
- 將 `packages/backend/wrangler.jsonc` 的 `compatibility_date` 從 `2026-03-30` 改為 `2026-03-29`，排除 UTC 尚未跨日時被 Wrangler 視為 future date 的問題
- 修正 root `package.json` 的 `npm run dev`，改成同時啟動 backend 與 frontend，不再卡在 workspace 順序執行
- 更新 `README.md`，把本機驗證流程收斂成單一路徑：`npm install` → `npm run db:migrate:local -w @catfish/backend` → `npm run dev`
- 新增 `docs/operations.md`，提供一致的本機驗證與 Wrangler 注意事項

## 主要檔案

- `package.json`
- `packages/backend/wrangler.jsonc`
- `packages/backend/test/wrangler-config.test.js`
- `README.md`
- `docs/operations.md`

## QA 驗收重點

- fresh local workflow 應可依文件直接執行：`npm install` → `npm run db:migrate:local -w @catfish/backend` → `npm run dev`
- `npm run dev -w @catfish/backend` 不應再出現 `Compatibility date "... is in the future and unsupported"`
- root `npm run dev` 應能把前端與後端都拉起來，前端在 `http://localhost:3000`，後端 health check 在 `http://localhost:8787/api/health`

## 驗證結果

- `npm run db:migrate:local -w @catfish/backend`：通過（`No migrations to apply!`）
- `node --test packages/backend/test/wrangler-config.test.js`：通過（2/2）
- `npm test`：通過（23/23）
- `npm run build`：通過

## 已知問題

- `npm` 仍會輸出既有 `Unknown env config "auto-install-peers"` / `"recursive"` warning；不影響本次 `wrangler dev` future-date 修正，這次任務未處理
- `vite build` 仍有既有 chunk size warning，這次任務未處理前端切 chunk
