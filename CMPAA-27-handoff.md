# CMPAA-27 交接文件

## 任務

- [Sprint 1][Post-Ship] Stage 環境補齊
- 範圍：補齊 `packages/backend/wrangler.jsonc` 的 stage / production D1、KV、`ENVIRONMENT` 配置，建立對應 Cloudflare 資源，完成一次 stage 部署並留下可重現步驟

## 本次完成

- 建立 production D1 / KV：
  - D1 `catfish-db`：`26afb597-2468-4d31-af2d-67b86296ab56`
  - KV `catfish-session`：`328e2c9225574304a9f2b10de977db89`
- 建立 staging D1 / KV：
  - D1 `catfish-db-stage`：`53e8866c-41fb-4653-a213-1cb6faad1ed1`
  - KV `catfish-session-stage`：`3798e40df3dd41bf8472735388815368`
- 更新 `packages/backend/wrangler.jsonc`：
  - top-level production Worker 維持 `catfish-api`
  - 新增 `env.staging.name = "catfish-api-stage"`
  - production / staging 都有真實 D1、KV 綁定與 `ENVIRONMENT`
  - repo 內未寫入任何 ECPay secret
- 更新 backend scripts：
  - `deploy:stage`
  - `deploy:prod`
  - `db:migrate:stage`
  - `db:migrate:prod`
- 更新 `README.md` 與 `docs/operations.md`，補齊 stage / production migration、deploy、secret 操作步驟
- 新增 Wrangler config 測試，鎖住：
  - 不可再有 `TODO_REPLACE_WITH_REAL_ID`
  - 必須存在獨立 staging Worker / D1 / KV / `ENVIRONMENT`
- 已將 stage D1 migration 全數套用
- 已將 stage Worker 部署到：
  - `https://catfish-api-stage.wtty225.workers.dev`
  - Version ID：`fc667553-800c-4a05-aa57-5c39456dde16`

## 主要檔案

- `packages/backend/wrangler.jsonc`
- `packages/backend/package.json`
- `packages/backend/test/wrangler-config.test.js`
- `README.md`
- `docs/operations.md`
- `CMPAA-27-handoff.md`

## 最小 Smoke 結果

- `GET /api/health`：200，回傳 `{"status":"ok"}`
- `POST /api/auth/register`：201，stage 可正常建立帳號與寫入 session
- `GET /api/auth/me`：200，cookie session 可回讀
- `POST /api/generation-packages`：201，stage 可登入後建立一筆生成包，證明 D1 / KV / auth 路徑正常

## QA / CTO 驗收重點

- stage backend URL：`https://catfish-api-stage.wtty225.workers.dev`
- 重新套用 stage migration：

```bash
npm run db:migrate:stage -w @catfish/backend
```

- 重新部署 stage：

```bash
npm run deploy:stage -w @catfish/backend
```

- production 目前已完成：
  - D1 / KV 建立
  - migration 套用
  - deploy dry-run 驗證
- 若要正式建立 production Worker，再執行：

```bash
npm run deploy:prod -w @catfish/backend
```

## Secrets 狀態

- staging `wrangler secret list --env staging` 目前為空陣列 `[]`
- 代表 stage 真人付款 smoke 前，仍需補：
  - `ECPAY_MERCHANT_ID`
  - `ECPAY_HASH_KEY`
  - `ECPAY_HASH_IV`
- 這三個值本次未寫入 repo，仍維持只能透過 Workers Secrets 設定

## 驗證結果

- `node --test packages/backend/test/wrangler-config.test.js`：通過（3/3）
- `npm test`：通過（26/26）
- `npm run build`：通過
- `npm run db:migrate:stage -w @catfish/backend`：通過
- `npm run db:migrate:prod -w @catfish/backend`：通過
- `npx wrangler deploy --dry-run --env staging`：通過
- `npm run deploy:prod -w @catfish/backend -- --dry-run`：通過
- `npm run deploy:stage -w @catfish/backend`：通過

## 已知問題

- `vite build` 仍有既有 chunk size warning，本次未處理前端切 chunk
- production Worker `catfish-api` 本次未正式 deploy，只完成 config / resource / migration / dry-run；驗收標準已由明確 stage Worker `catfish-api-stage` 滿足
- stage 付款流程尚未可 smoke，因 Workers Secrets 仍未填入 ECPay 測試憑證
