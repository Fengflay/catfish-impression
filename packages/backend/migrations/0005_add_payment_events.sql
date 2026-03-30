-- 付款流程事件追蹤，支援 callback 防重放稽核與會員開通追溯

CREATE TABLE IF NOT EXISTS payment_events (
  id TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  event_source TEXT NOT NULL,
  event_status TEXT NOT NULL,
  merchant_trade_no TEXT,
  provider_trade_no TEXT,
  subscription_id TEXT,
  payment_id TEXT,
  user_id TEXT,
  payload_json TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_payment_events_merchant_trade_no
ON payment_events(merchant_trade_no);

CREATE INDEX IF NOT EXISTS idx_payment_events_subscription_id
ON payment_events(subscription_id);

CREATE INDEX IF NOT EXISTS idx_payment_events_payment_id
ON payment_events(payment_id);
