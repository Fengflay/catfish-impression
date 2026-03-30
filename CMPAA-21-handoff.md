# CMPAA-21 交接文件

## 任務

- Sprint 1 Iterate：綠界回調驗證
- 範圍：成功 / 失敗 / 取消 / 重複回調收斂，並提供 QA 可獨立驗證的會員開通證據

## 本次完成

- 擴充 `GET /api/subscription/status`，除既有 `user_plan` 與 `subscription` 外，新增：
  - `payment`：單筆訂單對應的付款紀錄
  - `paymentEvents`：同一 `MerchantTradeNo` 的 callback / cancel 事件鏈
- 新增 `packages/backend/test/payment-proof.test.js`，用真實 `app.fetch` 流程覆蓋：
  - 成功 callback 後會員開通
  - 重複成功 callback 不重複開通，只新增 `duplicate` 稽核事件
  - 失敗 callback 不升級會員
  - 使用者取消付款後狀態收斂為 `cancelled`
- 新增 `npm run test:payment-proof`，讓 QA 或 CTO 可單獨跑付款證據相關測試

## 主要檔案

- `packages/backend/src/index.js`
- `packages/backend/test/payment-proof.test.js`
- `packages/backend/test/helpers/test-env.js`
- `package.json`

## QA 最短驗證路徑

### 1. 自動化證據

執行：

```bash
npm run test:payment-proof
```

預期：

- `subscription status exposes callback proof for successful and repeated notifications`
- `subscription status keeps failed payment proof without granting membership`
- `subscription status shows cancellation proof for browser-abandoned checkout`

三個測試都通過，代表成功 / 失敗 / 取消 / 重複路徑都有獨立證據。

### 2. QA 環境手動驗證

1. 用 QA 帳號登入前端，發起一次升級付款。
2. 完成或放棄綠界測試付款。
   成功付款可使用綠界測試卡：
   `4311-9522-2222-2222`、有效年月任意未來日期、CVV 任意三碼、3DS `1234`
3. 在同一登入態下呼叫：

```bash
curl -sS \
  -H 'Cookie: session_token=<你的 session token>' \
  'https://<qa-host>/api/subscription/status'
```

若需要鎖定特定訂單，可改查：

```bash
curl -sS \
  -H 'Cookie: session_token=<你的 session token>' \
  'https://<qa-host>/api/subscription/status?tradeNo=<MerchantTradeNo>'
```

## QA 觀測點

- 成功付款：
  - `user_plan = "paid"`
  - `subscription.status = "active"`
  - `payment.status = "paid"`
  - `paymentEvents` 至少包含 `ecpay_callback / paid`
- 重複 callback：
  - `user_plan` 仍是 `"paid"`
  - `paymentEvents` 追加 `ecpay_callback / duplicate`
  - 不應出現第二筆會員開通結果
- 付款失敗：
  - `user_plan = "free"`
  - `subscription.status = "failed"`
  - `payment.status = "failed"`
  - `paymentEvents` 包含 `ecpay_callback / failed`
- 使用者取消：
  - `user_plan = "free"`
  - `subscription.status = "cancelled"`
  - `payment.status = "cancelled"`
  - `paymentEvents` 包含 `browser_cancel / cancelled`

## 驗證結果

- `npm test`：通過（21/21）
- `npm run test:payment-proof`：通過

## 注意事項

- `ECPAY_HASH_KEY` / `ECPAY_HASH_IV` / `ECPAY_MERCHANT_ID` 仍必須透過 Workers Secrets 提供，不可寫入 git
- QA 若要指定某筆訂單觀測，建議從建立訂單回應中的 `MerchantTradeNo` 或瀏覽器 Network 記錄取得 `tradeNo`
