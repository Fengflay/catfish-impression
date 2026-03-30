-- 添加認證相關欄位
ALTER TABLE users ADD COLUMN password_hash TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN trial_expires_at TEXT;
