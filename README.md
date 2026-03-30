# 貓魚印象 (Catfish Impression)

台灣市場的 SaaS 平台。

## Tech Stack

- **Frontend**: React 19 + Vite 7 + Tailwind CSS v4
- **Backend**: Cloudflare Workers + Hono
- **Database**: Cloudflare D1 (SQLite)
- **Session**: Cloudflare KV
- **Payment**: 綠界支付 (ECPay)

## 專案結構

```
packages/
  frontend/   # React SPA
  backend/    # Cloudflare Workers API
```

## 本地開發

### 前置需求

- Node.js >= 20
- npm >= 10

### 標準本機驗證流程

1. 安裝依賴：

```bash
npm install
```

2. 先套用 fresh local D1 migration：

```bash
npm run db:migrate:local -w @catfish/backend
```

3. 啟動前後端開發伺服器：

```bash
npm run dev
```

4. 驗證服務是否就緒：

- 前端首頁：`http://localhost:3000`
- 後端 health check：`http://localhost:8787/api/health`

前端的 `/api` 路徑會自動 proxy 到後端 `localhost:8787`。

### 資料庫

部署到遠端：

```bash
npm run db:migrate:stage -w @catfish/backend
npm run db:migrate:prod -w @catfish/backend
```

### Wrangler 設定注意事項

`packages/backend/wrangler.jsonc` 的 `compatibility_date` 必須使用 Wrangler 可接受的日期。若未來需要更新，請避免直接填入本地時區的「今天」，以免在 UTC 尚未跨日的時段被視為 future date，導致 `wrangler dev` 直接失敗。

目前環境配置如下：

- production Worker：`catfish-api`
- staging Worker：`catfish-api-stage`
- production D1：`catfish-db`
- staging D1：`catfish-db-stage`
- production KV：`catfish-session`
- staging KV：`catfish-session-stage`

ECPay 相關敏感值只能透過 Workers Secrets 設定，不可寫入 repo：

```bash
npx wrangler secret put ECPAY_MERCHANT_ID --env staging
npx wrangler secret put ECPAY_HASH_KEY --env staging
npx wrangler secret put ECPAY_HASH_IV --env staging

npx wrangler secret put ECPAY_MERCHANT_ID
npx wrangler secret put ECPAY_HASH_KEY
npx wrangler secret put ECPAY_HASH_IV
```

### 建置

```bash
npm run build
```

若 shell 或 CI 預先注入 `NODE_ENV=development`，frontend build script 仍會強制使用 production 模式，避免 React dev runtime 被打進正式 bundle。

若建置時看到：

- `npm warn Unknown env config "auto-install-peers"`
- `npm warn Unknown env config "recursive"`

這兩條來自外部環境變數 `npm_config_auto_install_peers` / `npm_config_recursive`，不是 repo 內設定。若要排除噪音，可在執行前 unset：

```bash
unset npm_config_auto_install_peers
unset npm_config_recursive
npm run build
```

### 部署

```bash
npm run deploy:stage -w @catfish/backend
npm run deploy:prod -w @catfish/backend
```

`@catfish/backend` 的 deploy script 會先建置 `@catfish/frontend`，再把 `packages/frontend/dist` 當成 Worker 靜態資產一起部署。部署完成後，stage 公網入口與 API 使用同一個 Worker origin：

- stage app / API：`https://catfish-api-stage.wtty225.workers.dev`
- 可直接驗證：
  - `https://catfish-api-stage.wtty225.workers.dev/pricing`
  - `https://catfish-api-stage.wtty225.workers.dev/payment-result`
  - `https://catfish-api-stage.wtty225.workers.dev/dashboard`

### Stage 公網設定

- `APP_BASE_URL` 由 Wrangler vars 提供：
  - production：`https://catfish-api.wtty225.workers.dev`
  - staging：`https://catfish-api-stage.wtty225.workers.dev`
- CORS 允許：
  - `http://localhost:3000`
  - 目前環境自己的 `APP_BASE_URL`
- session cookie 策略：
  - 本機 `http://localhost` 不加 `Secure`
  - 公網 `https://...workers.dev` 自動加 `Secure`
  - `SameSite=Lax`，搭配同域 `/payment-result` / `/dashboard` 流程

## API Endpoints

| Method | Path          | Description    |
|--------|---------------|----------------|
| GET    | /api/health   | Health check   |
| GET    | /api/db-check | DB connection  |
