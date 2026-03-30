-- 綠界付款結果追蹤欄位與唯一交易索引
ALTER TABLE subscriptions ADD COLUMN ecpay_trade_no TEXT;
ALTER TABLE subscriptions ADD COLUMN payment_type TEXT;
ALTER TABLE subscriptions ADD COLUMN failure_reason TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_subscriptions_ecpay_trade_no
ON subscriptions(ecpay_merchant_trade_no)
WHERE ecpay_merchant_trade_no IS NOT NULL;
