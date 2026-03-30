import test from 'node:test'
import assert from 'node:assert/strict'

import app from '../src/index.js'
import { createJsonRequest, createTestEnv, getCookieHeader } from './helpers/test-env.js'

async function registerAndGetCookie(env, email = 'generator@example.com') {
  const registerResponse = await app.fetch(
    createJsonRequest('/api/auth/register', {
      email,
      password: 'password123',
      name: '生成測試',
    }),
    env,
  )

  assert.equal(registerResponse.status, 201)
  return getCookieHeader(registerResponse)
}

function createGenerationRequest(cookie, overrides = {}) {
  return createJsonRequest('/api/generation-packages', {
    topic: '三步驟把直播內容整理成可發社群圖卡',
    sourceText: '先整理直播重點，再拆成 3 個觀點，最後補上行動呼籲，讓粉絲知道下一步要做什麼。',
    tone: 'professional',
    platform: 'instagram',
    idempotencyKey: 'idem-key-1',
    ...overrides,
  }, {
    headers: {
      Cookie: cookie,
    },
  })
}

test('free user can generate a carousel package and consume one trial quota', async () => {
  const env = createTestEnv()
  const cookie = await registerAndGetCookie(env)

  const response = await app.fetch(createGenerationRequest(cookie), env)

  assert.equal(response.status, 201)

  const body = await response.json()
  assert.equal(body.idempotent, false)
  assert.equal(body.package.cards[0].type, 'cover')
  assert.ok(body.package.cards.some((card) => card.type === 'body'))
  assert.ok(Array.isArray(body.package.ctaSuggestions))
  assert.equal(body.quota.freeTrialLimit, 2)
  assert.equal(body.quota.freeTrialUsed, 1)
  assert.equal(body.quota.remainingFreeGenerations, 1)
  assert.equal(env.DB.state.generationPackages.length, 1)
  assert.equal(env.DB.state.quotaUsageRecords.length, 1)
})

test('repeating the same idempotency key returns the existing package without consuming quota twice', async () => {
  const env = createTestEnv()
  const cookie = await registerAndGetCookie(env, 'idem@example.com')

  const first = await app.fetch(createGenerationRequest(cookie, {
    idempotencyKey: 'duplicate-key',
  }), env)
  assert.equal(first.status, 201)

  const second = await app.fetch(createGenerationRequest(cookie, {
    idempotencyKey: 'duplicate-key',
  }), env)

  assert.equal(second.status, 200)

  const firstBody = await first.json()
  const secondBody = await second.json()

  assert.equal(secondBody.idempotent, true)
  assert.equal(secondBody.package.id, firstBody.package.id)
  assert.equal(secondBody.quota.freeTrialUsed, 1)
  assert.equal(secondBody.quota.remainingFreeGenerations, 1)
  assert.equal(env.DB.state.generationPackages.length, 1)
  assert.equal(env.DB.state.quotaUsageRecords.length, 1)
})

test('third generation attempt for a free user returns a paywall-ready quota limit response', async () => {
  const env = createTestEnv()
  const cookie = await registerAndGetCookie(env, 'quota@example.com')

  const first = await app.fetch(createGenerationRequest(cookie, {
    idempotencyKey: 'quota-1',
  }), env)
  const second = await app.fetch(createGenerationRequest(cookie, {
    idempotencyKey: 'quota-2',
  }), env)
  const third = await app.fetch(createGenerationRequest(cookie, {
    idempotencyKey: 'quota-3',
  }), env)

  assert.equal(first.status, 201)
  assert.equal(second.status, 201)
  assert.equal(third.status, 403)

  const body = await third.json()
  assert.equal(body.code, 'FREE_TRIAL_EXHAUSTED')
  assert.equal(body.quota.freeTrialUsed, 2)
  assert.equal(body.quota.remainingFreeGenerations, 0)
  assert.equal(body.paywall.required, true)
  assert.equal(env.DB.state.generationPackages.length, 2)
  assert.equal(env.DB.state.quotaUsageRecords.length, 2)
})

test('dashboard exposes remaining free generation quota after a successful package generation', async () => {
  const env = createTestEnv()
  const cookie = await registerAndGetCookie(env, 'dashboard@example.com')

  await app.fetch(createGenerationRequest(cookie, {
    idempotencyKey: 'dashboard-key',
  }), env)

  const dashboardResponse = await app.fetch(new Request('http://localhost/api/user/dashboard', {
    headers: {
      Cookie: cookie,
    },
  }), env)

  assert.equal(dashboardResponse.status, 200)

  const body = await dashboardResponse.json()
  assert.equal(body.quota.freeTrialUsed, 1)
  assert.equal(body.quota.remainingFreeGenerations, 1)
})

test('dashboard includes recent payment records for the member center', async () => {
  const env = createTestEnv()
  const cookie = await registerAndGetCookie(env, 'payments@example.com')
  const userId = env.DB.state.users[0].id

  env.DB.state.subscriptions.push({
    id: 'sub-paid-1',
    user_id: userId,
    plan: 'paid',
    status: 'active',
    ecpay_merchant_trade_no: 'MerchantTrade001',
    ecpay_trade_no: 'Trade001',
    payment_type: 'Credit_CreditCard',
    failure_reason: null,
    started_at: '2026-03-30T00:00:00.000Z',
    expires_at: '2026-04-29T00:00:00.000Z',
    created_at: '2026-03-30T00:00:00.000Z',
    updated_at: '2026-03-30T00:00:00.000Z',
  })
  env.DB.state.payments.push({
    id: 'pay-1',
    user_id: userId,
    subscription_id: 'sub-paid-1',
    provider: 'ecpay',
    provider_trade_no: 'Trade001',
    amount_twd: 199,
    currency: 'TWD',
    status: 'paid',
    paid_at: '2026-03-30T00:05:00.000Z',
    created_at: '2026-03-30T00:00:00.000Z',
    updated_at: '2026-03-30T00:05:00.000Z',
  })

  const dashboardResponse = await app.fetch(new Request('http://localhost/api/user/dashboard', {
    headers: {
      Cookie: cookie,
    },
  }), env)

  assert.equal(dashboardResponse.status, 200)

  const body = await dashboardResponse.json()
  assert.equal(body.paymentHistory.length, 1)
  assert.equal(body.paymentHistory[0].status, 'paid')
  assert.equal(body.paymentHistory[0].amount_twd, 199)
  assert.equal(body.paymentHistory[0].provider_trade_no, 'Trade001')
})
