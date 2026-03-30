-- 主題包生成與額度使用紀錄

CREATE TABLE IF NOT EXISTS generation_packages (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  idempotency_key TEXT NOT NULL,
  topic TEXT NOT NULL,
  source_text TEXT NOT NULL,
  tone TEXT NOT NULL,
  platform TEXT NOT NULL,
  package_json TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'completed',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(user_id, idempotency_key)
);

CREATE INDEX IF NOT EXISTS idx_generation_packages_user_id
  ON generation_packages(user_id);
CREATE INDEX IF NOT EXISTS idx_generation_packages_created_at
  ON generation_packages(created_at);

CREATE TABLE IF NOT EXISTS quota_usage_records (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  generation_package_id TEXT REFERENCES generation_packages(id),
  quota_type TEXT NOT NULL,
  units INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(generation_package_id)
);

CREATE INDEX IF NOT EXISTS idx_quota_usage_records_user_id
  ON quota_usage_records(user_id);
CREATE INDEX IF NOT EXISTS idx_quota_usage_records_quota_type
  ON quota_usage_records(quota_type);
