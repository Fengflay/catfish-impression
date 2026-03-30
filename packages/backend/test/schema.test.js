import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

test('migrations define the minimal auth and billing tables needed by downstream tasks', async () => {
  const migrationFiles = [
    'packages/backend/migrations/0001_init.sql',
    'packages/backend/migrations/0002_add_auth_fields.sql',
    'packages/backend/migrations/0003_add_session_and_payment_records.sql',
    'packages/backend/migrations/0004_add_generation_packages.sql',
    'packages/backend/migrations/0005_add_payment_events.sql',
  ]

  const migrationSql = (await Promise.all(
    migrationFiles.map((file) => readFile(new URL(`../../../${file}`, import.meta.url), 'utf8')),
  )).join('\n')

  assert.match(migrationSql, /CREATE TABLE IF NOT EXISTS sessions/i)
  assert.match(migrationSql, /CREATE TABLE IF NOT EXISTS payments/i)
  assert.match(migrationSql, /CREATE TABLE IF NOT EXISTS subscriptions/i)
  assert.match(migrationSql, /CREATE TABLE IF NOT EXISTS generation_packages/i)
  assert.match(migrationSql, /CREATE TABLE IF NOT EXISTS quota_usage_records/i)
  assert.match(migrationSql, /CREATE TABLE IF NOT EXISTS payment_events/i)
})
