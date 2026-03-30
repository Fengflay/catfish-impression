# CMPAA-20 交接文件

## 任務

- Sprint 1 Iterate：綠界建單 fail-fast
- 範圍：ECPay secrets 缺失時不可建立 pending 訂單，不可輸出壞 HTML 表單

## 本次完成

- 在 `POST /api/payment/create-order` 入口新增 ECPay 設定檢查：
  - `ECPAY_MERCHANT_ID`
  - `ECPAY_HASH_KEY`
  - `ECPAY_HASH_IV`
- 缺任一設定時直接回傳：
  - HTTP `503`
  - JSON `code = "ECPAY_CONFIG_MISSING"`
  - `missing` 陣列列出缺少的 key
- fail-fast 發生時不建立 `subscriptions` / `payments` pending 紀錄，不回傳 HTML 表單
- 設定齊全時維持原本建單行為，並驗證表單中的 `MerchantID` 不會是 `undefined`

## 主要檔案

- `packages/backend/src/routes/payment.js`
- `packages/backend/test/payment-create-order.test.js`
- `package.json`

## QA 最短驗證路徑

### 1. 自動化驗證

執行：

```bash
npm run test:payment-proof
```

本題相關觀測點：

- `create-order fails fast when ECPay secrets are missing`
- `create-order returns a valid ECPay form when secrets are configured`

### 2. 手動驗證：缺 secret

1. 在 QA / local Worker 環境移除至少一個 ECPay secret。
2. 以已登入使用者呼叫：

```bash
curl -i -X POST \
  -H 'Cookie: session_token=<你的 session token>' \
  'https://<qa-host>/api/payment/create-order'
```

預期：

- HTTP `503`
- JSON 內有 `code = "ECPAY_CONFIG_MISSING"`
- `missing` 會列出缺少的 secret key
- 不會回傳 `<form`
- 不應建立新的 pending 訂單

### 3. 手動驗證：secret 齊全

1. 補齊 `ECPAY_MERCHANT_ID`、`ECPAY_HASH_KEY`、`ECPAY_HASH_IV`。
2. 以同樣方式呼叫 `POST /api/payment/create-order`。

預期：

- HTTP `200`
- 回傳 HTML 表單
- 表單內 `MerchantID` 為實際設定值，不得出現 `undefined`
- 會建立一筆 pending `subscription` 與一筆 pending `payment`

## 驗證結果

- `node --test packages/backend/test/payment-create-order.test.js`：通過
- `npm run test:payment-proof`：通過
- `npm test`：通過

## 注意事項

- HashKey / HashIV / MerchantID 只能放在 Workers Secrets，不可出現在前端或 git
- 這個 fail-fast 只處理建單前置設定缺失，不影響既有 callback 驗證邏輯
