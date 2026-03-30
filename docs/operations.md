# Operations

## 本機驗證流程

這份專案的標準本機驗證路徑如下，QA 與開發請使用同一套指令，不要額外覆蓋 `wrangler dev` 參數。

1. 安裝依賴：

```bash
npm install
```

2. 套用本地 D1 migration：

```bash
npm run db:migrate:local -w @catfish/backend
```

3. 啟動前後端：

```bash
npm run dev
```

4. 驗證服務：

- 前端：`http://localhost:3000`
- 後端：`http://localhost:8787/api/health`

## Wrangler 注意事項

- `packages/backend/wrangler.jsonc` 目前固定使用 `compatibility_date: "2026-03-29"`。
- 若未來需要更新 `compatibility_date`，請確認該日期對 Wrangler/Cloudflare 來說不是 future date，再提交變更。
- 不要依賴 CLI 臨時覆蓋 `--compatibility-date` 作為日常開發或 QA 驗收流程。

## Stage / Production 部署

- production Worker：`catfish-api`
- staging Worker：`catfish-api-stage`
- production D1：`catfish-db`
- staging D1：`catfish-db-stage`
- production KV：`catfish-session`
- staging KV：`catfish-session-stage`

### 遠端 migration

```bash
npm run db:migrate:stage -w @catfish/backend
npm run db:migrate:prod -w @catfish/backend
```

### 部署

```bash
npm run deploy:stage -w @catfish/backend
npm run deploy:prod -w @catfish/backend
```

說明：

- deploy 會先執行 `npm run build -w @catfish/frontend`
- 再由 `packages/backend/wrangler.jsonc` 的 `assets.directory = "../frontend/dist"` 一起發布 SPA 靜態資產
- `run_worker_first = ["/api/*"]`，所以 `/api/*` 繼續走 Hono Worker，其他 route 由 SPA 接手

### Stage 公網驗證

- stage 單一入口：`https://catfish-api-stage.wtty225.workers.dev`
- 驗證以下頁面不再是 `404`：
  - `/pricing`
  - `/payment-result`
  - `/dashboard`
- 驗證 API / session：
  - `APP_BASE_URL` 必須與實際 stage origin 一致
  - 允許的 credentialed origin 只有 `http://localhost:3000` 與當前 `APP_BASE_URL`
  - session cookie 在 stage 需帶 `Secure; SameSite=Lax`

### Secrets 規範

- `ECPAY_MERCHANT_ID`、`ECPAY_HASH_KEY`、`ECPAY_HASH_IV` 一律使用 Workers Secrets。
- staging 設定：

```bash
npx wrangler secret put ECPAY_MERCHANT_ID --env staging
npx wrangler secret put ECPAY_HASH_KEY --env staging
npx wrangler secret put ECPAY_HASH_IV --env staging
```

- production 設定：

```bash
npx wrangler secret put ECPAY_MERCHANT_ID
npx wrangler secret put ECPAY_HASH_KEY
npx wrangler secret put ECPAY_HASH_IV
```
