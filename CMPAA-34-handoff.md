# CMPAA-34 交接文件

## 任務

- [Sprint 1][Post-Ship Recovery] Stage 前台鏈路收斂
- 範圍：補齊 stage 公網 `/pricing -> payment-result -> dashboard` 入口，並同步修正 `APP_BASE_URL`、CORS 與 session cookie 策略，讓真人付款 smoke 可在同域 stage 繼續執行

## 本次實作

- 採同域方案，不另開第二個 stage 網域：
  - 以 `catfish-api-stage` Worker 同時承載 API 與 frontend SPA 靜態資產
  - `packages/backend/wrangler.jsonc` 新增 `assets.directory = "../frontend/dist"`
  - `not_found_handling = "single-page-application"`，讓 `/pricing`、`/payment-result`、`/dashboard` 直接回到 React SPA 而不是 `404`
  - `run_worker_first = ["/api/*"]`，保留 `/api/*` 由 Hono Worker 處理
- 補 `APP_BASE_URL`
  - production：`https://catfish-api.wtty225.workers.dev`
  - staging：`https://catfish-api-stage.wtty225.workers.dev`
  - ECPay `ReturnURL` / `OrderResultURL` / browser cancel URL 會優先使用 `APP_BASE_URL`，不再依賴 request origin 猜測
- 修正 stage credential 行為
  - CORS 允許 `http://localhost:3000` 與當前 `APP_BASE_URL`
  - session cookie 改為依實際 public base URL / request protocol 決定是否加 `Secure`
  - stage / production 公網流程會送出 `Secure; SameSite=Lax`
- 調整 deploy script
  - `npm run deploy:stage -w @catfish/backend`
  - `npm run deploy:prod -w @catfish/backend`
  - 兩者都會先 build frontend，再 deploy Worker，避免 stage 靜態資產落後於程式碼

## 主要檔案

- `packages/backend/src/index.js`
- `packages/backend/src/lib/session.js`
- `packages/backend/src/routes/payment.js`
- `packages/backend/wrangler.jsonc`
- `packages/backend/package.json`
- `packages/backend/test/payment-create-order.test.js`
- `packages/backend/test/stage-origin.test.js`
- `packages/backend/test/wrangler-config.test.js`
- `README.md`
- `docs/operations.md`
- `CMPAA-34-handoff.md`

## 驗證重點

- `APP_BASE_URL` 會出現在：
  - ECPay callback / return URL
  - 允許的 credentialed CORS origin
- stage cookie 須帶：
  - `HttpOnly`
  - `SameSite=Lax`
  - `Secure`
- stage public URL：
  - `https://catfish-api-stage.wtty225.workers.dev/pricing`
  - `https://catfish-api-stage.wtty225.workers.dev/payment-result`
  - `https://catfish-api-stage.wtty225.workers.dev/dashboard`

## 本地測試

- `node --test packages/backend/test/payment-create-order.test.js packages/backend/test/stage-origin.test.js packages/backend/test/wrangler-config.test.js`
- 待部署前再跑一次完整 `npm test`

## 對下一棒的意義

- [CMPAA-33](/CMPAA/issues/CMPAA-33) 補完 stage ECPay secrets 後，支付專家小錢可直接用 stage 同域入口續跑真人 smoke
- 不需要再額外找前台 stage URL；直接使用 `catfish-api-stage` 單一 origin 即可驗證 `/pricing -> create-order -> payment-result -> dashboard`
