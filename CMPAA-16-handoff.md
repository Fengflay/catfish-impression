# CMPAA-16 交接文件

## 任務

- Sprint 1 綠界回調
- 範圍：CheckMac 驗證、訂單狀態遷移、會員開通、防重放、付款結果導頁

## 本次完成

- 建立 `POST /api/payment/ecpay-callback`，驗證 `CheckMacValue` 後才處理綠界 server callback
- 成功付款時同步更新 `subscriptions`、`payments`、`users.plan`，完成會員開通與付款紀錄回寫
- 重複成功 callback 以既有 `active` 狀態短路，避免重複開通或重複寫入
- 失敗 callback 會把 `subscriptions` / `payments` 標記為 `failed`，不會誤升級會員
- 建立 `POST /api/payment/ecpay-return` 與 `GET /api/payment/ecpay-cancel`，把瀏覽器導回結果頁並同步取消狀態
- 補齊綠界欄位 migration 與支付測試，覆蓋 CheckMac、成功回調、防重放、結果導頁

## 主要檔案

- `packages/backend/src/routes/payment.js`
- `packages/backend/src/lib/ecpay.js`
- `packages/backend/src/index.js`
- `packages/backend/migrations/0003_add_payment_tracking.sql`
- `packages/backend/test/ecpay.test.js`
- `packages/backend/test/payment.test.js`

## 驗證結果

- `npm test`：通過（12/12）
- `npm run build`：通過

## 已知問題

- `payment.test.js` 目前直接驗證成功 callback 與瀏覽器成功導頁，失敗/取消分支已有實作但尚未各自獨立成測試案例
- `vite build` 仍有既有 chunk size warning，未在本任務處理

## 部署方式

- 後端 migration：`npm run db:migrate:local` / `npm run db:migrate:remote`
- 綠界敏感值必須使用 Workers Secrets 提供：`ECPAY_HASH_KEY`、`ECPAY_HASH_IV`、`ECPAY_MERCHANT_ID`
- 部署前確認 `wrangler.jsonc` 未寫入任何 HashKey / HashIV / API 憑證
