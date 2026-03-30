import test from 'node:test'
import assert from 'node:assert/strict'

import app from '../src/index.js'
import { generateCheckMacValue } from '../src/lib/ecpay.js'
import { createJsonRequest, createTestEnv, getCookieHeader } from './helpers/test-env.js'

function seedPendingPayment(env, { userId, merchantTradeNo }) {
  const createdAt = new Date().toISOString()

  env.DB.state.subscriptions.push({
    id: 'sub-proof-1',
    user_id: userId,
    plan: 'paid',
    status: 'pending',
    ecpay_merchant_trade_no: merchantTradeNo,
    ecpay_trade_no: null,
    payment_type: null,
    failure_reason: null,
    started_at: createdAt,
    expires_at: null,
    created_at: createdAt,
    updated_at: createdAt,
  })

  env.DB.state.payments.push({
    id: 'pay-proof-1',
    user_id: userId,
    subscription_id: 'sub-proof-1',
    provider: 'ecpay',
    provider_trade_no: merchantTradeNo,
    amount_twd: 199,
    currency: 'TWD',
    status: 'pending',
    paid_at: null,
    created_at: createdAt,
    updated_at: createdAt,
  })
}

async function registerAndAuthenticate(env) {
  const response = await app.fetch(
    createJsonRequest('/api/auth/register', {
      email: 'qa-proof@example.com',
      password: 'password123',
      name: 'QA 驗證',
    }),
    env,
  )

  assert.equal(response.status, 201)

  return {
    userId: env.DB.state.users[0].id,
    cookie: getCookieHeader(response),
  }
}

async function buildCallbackBody(overrides = {}) {
  const body = {
    MerchantID: '3002607',
    MerchantTradeNo: 'ProofTrade00000001',
    RtnCode: '1',
    RtnMsg: 'Succeeded',
    TradeNo: '2301011234567890',
    TradeAmt: '199',
    PaymentDate: '2025/01/01 12:05:00',
    PaymentType: 'Credit_CreditCard',
    TradeDate: '2025/01/01 12:00:00',
    SimulatePaid: '0',
    ...overrides,
  }

  return {
    ...body,
    CheckMacValue: await generateCheckMacValue(body, 'pwFHCqoQZGmho4w6', 'EkRm7iFT261dpevs'),
  }
}

async function postForm(path, body, env) {
  return app.fetch(new Request(`https://api.example.com${path}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams(body),
  }), env)
}

test('subscription status exposes callback proof for successful and repeated notifications', async () => {
  const env = createTestEnv()
  env.ECPAY_HASH_KEY = 'pwFHCqoQZGmho4w6'
  env.ECPAY_HASH_IV = 'EkRm7iFT261dpevs'

  const { userId, cookie } = await registerAndAuthenticate(env)
  seedPendingPayment(env, { userId, merchantTradeNo: 'ProofTrade00000001' })

  const callbackBody = await buildCallbackBody()
  const firstCallback = await postForm('/api/payment/ecpay-callback', callbackBody, env)
  const secondCallback = await postForm('/api/payment/ecpay-callback', callbackBody, env)

  assert.equal(firstCallback.status, 200)
  assert.equal(secondCallback.status, 200)

  const response = await app.fetch(
    new Request('http://localhost/api/subscription/status?tradeNo=ProofTrade00000001', {
      headers: {
        Cookie: cookie,
      },
    }),
    env,
  )

  assert.equal(response.status, 200)

  const body = await response.json()
  assert.equal(body.user_plan, 'paid')
  assert.equal(body.subscription?.status, 'active')
  assert.equal(body.payment?.status, 'paid')
  assert.equal(body.payment?.provider_trade_no, '2301011234567890')
  assert.deepEqual(
    body.paymentEvents?.map(({ event_source, event_status }) => [event_source, event_status]),
    [
      ['ecpay_callback', 'duplicate'],
      ['ecpay_callback', 'paid'],
    ],
  )
})

test('subscription status keeps failed payment proof without granting membership', async () => {
  const env = createTestEnv()
  env.ECPAY_HASH_KEY = 'pwFHCqoQZGmho4w6'
  env.ECPAY_HASH_IV = 'EkRm7iFT261dpevs'

  const { userId, cookie } = await registerAndAuthenticate(env)
  seedPendingPayment(env, { userId, merchantTradeNo: 'ProofTrade00000001' })

  const callbackBody = await buildCallbackBody({
    RtnCode: '10100073',
    RtnMsg: 'Payment failed',
    TradeNo: '',
  })

  const callback = await postForm('/api/payment/ecpay-callback', callbackBody, env)
  assert.equal(callback.status, 200)

  const response = await app.fetch(
    new Request('http://localhost/api/subscription/status?tradeNo=ProofTrade00000001', {
      headers: {
        Cookie: cookie,
      },
    }),
    env,
  )

  assert.equal(response.status, 200)

  const body = await response.json()
  assert.equal(body.user_plan, 'free')
  assert.equal(body.subscription?.status, 'failed')
  assert.equal(body.payment?.status, 'failed')
  assert.deepEqual(
    body.paymentEvents?.map(({ event_source, event_status }) => [event_source, event_status]),
    [['ecpay_callback', 'failed']],
  )
})

test('subscription status shows cancellation proof for browser-abandoned checkout', async () => {
  const env = createTestEnv()

  const { userId, cookie } = await registerAndAuthenticate(env)
  seedPendingPayment(env, { userId, merchantTradeNo: 'ProofTrade00000001' })

  const cancelResponse = await app.fetch(
    new Request('http://localhost/api/payment/ecpay-cancel?tradeNo=ProofTrade00000001'),
    env,
  )

  assert.equal(cancelResponse.status, 302)

  const response = await app.fetch(
    new Request('http://localhost/api/subscription/status?tradeNo=ProofTrade00000001', {
      headers: {
        Cookie: cookie,
      },
    }),
    env,
  )

  assert.equal(response.status, 200)

  const body = await response.json()
  assert.equal(body.user_plan, 'free')
  assert.equal(body.subscription?.status, 'cancelled')
  assert.equal(body.payment?.status, 'cancelled')
  assert.deepEqual(
    body.paymentEvents?.map(({ event_source, event_status }) => [event_source, event_status]),
    [['browser_cancel', 'cancelled']],
  )
})
