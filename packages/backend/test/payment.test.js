import test from 'node:test'
import assert from 'node:assert/strict'

import app from '../src/index.js'
import { generateCheckMacValue } from '../src/lib/ecpay.js'

class FakeD1Result {
  constructor(executor, bindings = []) {
    this.executor = executor
    this.bindings = bindings
  }

  bind(...bindings) {
    return new FakeD1Result(this.executor, bindings)
  }

  first() {
    return this.executor('first', this.bindings)
  }

  run() {
    return this.executor('run', this.bindings)
  }
}

class FakeD1Database {
  constructor(state) {
    this.state = state
  }

  prepare(sql) {
    const normalized = sql.replace(/\s+/g, ' ').trim()
    return new FakeD1Result((method, bindings) => this.execute(normalized, method, bindings))
  }

  async batch(statements) {
    const results = []
    for (const statement of statements) {
      results.push(await statement.run())
    }
    return results
  }

  execute(sql, method, bindings) {
    if (sql.startsWith('SELECT id, user_id, status FROM subscriptions WHERE ecpay_merchant_trade_no = ?')) {
      const [merchantTradeNo] = bindings
      return Promise.resolve(
        this.state.subscriptions.find((item) => item.ecpay_merchant_trade_no === merchantTradeNo) ?? null
      )
    }

    if (sql.startsWith('SELECT id, user_id FROM subscriptions WHERE ecpay_merchant_trade_no = ?')) {
      const [merchantTradeNo] = bindings
      const subscription = this.state.subscriptions.find((item) => item.ecpay_merchant_trade_no === merchantTradeNo)
      if (!subscription) return Promise.resolve(null)
      return Promise.resolve({ id: subscription.id, user_id: subscription.user_id })
    }

    if (sql.startsWith('SELECT id, status FROM payments WHERE subscription_id = ?')) {
      const [subscriptionId] = bindings
      const payment = this.state.payments.find((item) => item.subscription_id === subscriptionId)
      if (!payment) return Promise.resolve(null)
      return Promise.resolve({ id: payment.id, status: payment.status })
    }

    if (sql.startsWith("UPDATE subscriptions SET status = 'active'")) {
      const [expiresAt, ecpayTradeNo, paymentType, subscriptionId] = bindings
      const subscription = this.state.subscriptions.find((item) => item.id === subscriptionId)
      subscription.status = 'active'
      subscription.expires_at = expiresAt
      subscription.ecpay_trade_no = ecpayTradeNo
      subscription.payment_type = paymentType
      subscription.updated_at = 'updated'
      return Promise.resolve({ success: true })
    }

    if (sql.startsWith("UPDATE subscriptions SET status = 'failed'")) {
      const [failureReason, ecpayTradeNo, paymentType, subscriptionId] = bindings
      const subscription = this.state.subscriptions.find((item) => item.id === subscriptionId)
      subscription.status = 'failed'
      subscription.failure_reason = failureReason
      subscription.ecpay_trade_no = ecpayTradeNo
      subscription.payment_type = paymentType
      subscription.updated_at = 'updated'
      return Promise.resolve({ success: true })
    }

    if (sql.startsWith("UPDATE subscriptions SET status = 'cancelled'")) {
      const [merchantTradeNo] = bindings
      const subscription = this.state.subscriptions.find((item) => item.ecpay_merchant_trade_no === merchantTradeNo)
      if (subscription?.status === 'pending') {
        subscription.status = 'cancelled'
        subscription.failure_reason = 'cancelled_by_user'
        subscription.updated_at = 'updated'
      }
      return Promise.resolve({ success: true })
    }

    if (sql.startsWith("UPDATE users SET plan = 'paid'")) {
      const [userId] = bindings
      const user = this.state.users.find((item) => item.id === userId)
      user.plan = 'paid'
      user.updated_at = 'updated'
      return Promise.resolve({ success: true })
    }

    if (sql.startsWith("UPDATE payments SET status = 'paid'")) {
      const [providerTradeNo, paidAt, subscriptionId] = bindings
      const payment = this.state.payments.find((item) => item.subscription_id === subscriptionId)
      payment.status = 'paid'
      payment.provider_trade_no = providerTradeNo
      payment.paid_at = paidAt
      payment.updated_at = 'updated'
      return Promise.resolve({ success: true })
    }

    if (sql.startsWith("UPDATE payments SET status = 'failed'")) {
      const [providerTradeNo, subscriptionId] = bindings
      const payment = this.state.payments.find((item) => item.subscription_id === subscriptionId)
      payment.status = 'failed'
      payment.provider_trade_no = providerTradeNo
      payment.updated_at = 'updated'
      return Promise.resolve({ success: true })
    }

    if (sql.startsWith("UPDATE payments SET status = 'cancelled'")) {
      const [subscriptionId] = bindings
      const payment = this.state.payments.find((item) => item.subscription_id === subscriptionId)
      if (payment) {
        payment.status = 'cancelled'
        payment.updated_at = 'updated'
      }
      return Promise.resolve({ success: true })
    }

    if (sql.startsWith('INSERT INTO payment_events')) {
      const [
        id,
        provider,
        eventSource,
        eventStatus,
        merchantTradeNo,
        providerTradeNo,
        subscriptionId,
        paymentId,
        userId,
        payloadJson,
      ] = bindings

      this.state.payment_events.push({
        id,
        provider,
        event_source: eventSource,
        event_status: eventStatus,
        merchant_trade_no: merchantTradeNo,
        provider_trade_no: providerTradeNo,
        subscription_id: subscriptionId,
        payment_id: paymentId,
        user_id: userId,
        payload_json: payloadJson,
      })
      return Promise.resolve({ success: true })
    }

    throw new Error(`Unsupported SQL in test fake: ${method} ${sql}`)
  }
}

function createEnv() {
  return {
    DB: new FakeD1Database({
      users: [
        { id: 'user-1', email: 'buyer@example.com', name: 'Buyer', plan: 'free' },
      ],
      subscriptions: [
        {
          id: 'sub-1',
          user_id: 'user-1',
          plan: 'paid',
          status: 'pending',
          ecpay_merchant_trade_no: 'Test1234567890',
          ecpay_trade_no: null,
          payment_type: null,
          failure_reason: null,
          expires_at: null,
        },
      ],
      payments: [
        {
          id: 'pay-1',
          user_id: 'user-1',
          subscription_id: 'sub-1',
          provider: 'ecpay',
          provider_trade_no: 'Test1234567890',
          amount_twd: 199,
          currency: 'TWD',
          status: 'pending',
          paid_at: null,
        },
      ],
      payment_events: [],
    }),
    SESSION: {
      async get() { return null },
      async put() {},
      async delete() {},
    },
    ENVIRONMENT: 'test',
    ECPAY_HASH_KEY: 'pwFHCqoQZGmho4w6',
    ECPAY_HASH_IV: 'EkRm7iFT261dpevs',
  }
}

function buildCallbackBody(overrides = {}) {
  const body = {
    MerchantID: '3002607',
    MerchantTradeNo: 'Test1234567890',
    RtnCode: '1',
    RtnMsg: 'Succeeded',
    TradeNo: '2301011234567890',
    TradeAmt: '100',
    PaymentDate: '2025/01/01 12:05:00',
    PaymentType: 'Credit_CreditCard',
    TradeDate: '2025/01/01 12:00:00',
    SimulatePaid: '0',
    ...overrides,
  }

  return generateCheckMacValue(body, 'pwFHCqoQZGmho4w6', 'EkRm7iFT261dpevs')
    .then((checkMacValue) => ({ ...body, CheckMacValue: checkMacValue }))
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

test('ecpay callback is idempotent for repeated success notifications', async () => {
  const env = createEnv()
  const body = await buildCallbackBody()

  const first = await postForm('/api/payment/ecpay-callback', body, env)
  assert.equal(first.status, 200)
  assert.equal(await first.text(), '1|OK')
  assert.equal(env.DB.state.subscriptions[0].status, 'active')
  assert.equal(env.DB.state.users[0].plan, 'paid')
  assert.equal(env.DB.state.payments[0].status, 'paid')
  assert.equal(env.DB.state.payments[0].provider_trade_no, '2301011234567890')
  assert.ok(env.DB.state.payments[0].paid_at)
  assert.equal(env.DB.state.payment_events.length, 1)
  assert.equal(env.DB.state.payment_events[0].event_source, 'ecpay_callback')
  assert.equal(env.DB.state.payment_events[0].event_status, 'paid')

  const second = await postForm('/api/payment/ecpay-callback', body, env)
  assert.equal(second.status, 200)
  assert.equal(await second.text(), '1|OK')
  assert.equal(env.DB.state.subscriptions[0].status, 'active')
  assert.equal(env.DB.state.users[0].plan, 'paid')
  assert.equal(env.DB.state.payments[0].status, 'paid')
  assert.equal(env.DB.state.payment_events.length, 2)
  assert.equal(env.DB.state.payment_events[1].event_status, 'duplicate')
})

test('ecpay callback records failed outcome without granting membership', async () => {
  const env = createEnv()
  const body = await buildCallbackBody({
    RtnCode: '10100073',
    RtnMsg: 'Payment failed',
    TradeNo: '',
  })

  const response = await postForm('/api/payment/ecpay-callback', body, env)

  assert.equal(response.status, 200)
  assert.equal(await response.text(), '1|OK')
  assert.equal(env.DB.state.subscriptions[0].status, 'failed')
  assert.equal(env.DB.state.users[0].plan, 'free')
  assert.equal(env.DB.state.payments[0].status, 'failed')
  assert.equal(env.DB.state.payment_events.length, 1)
  assert.equal(env.DB.state.payment_events[0].event_status, 'failed')
})

test('invalid checkmac callback is acknowledged but leaves state untouched and records the forgery attempt', async () => {
  const env = createEnv()
  const body = await buildCallbackBody()
  body.CheckMacValue = 'INVALIDMACVALUE'

  const response = await postForm('/api/payment/ecpay-callback', body, env)

  assert.equal(response.status, 200)
  assert.equal(await response.text(), '1|OK')
  assert.equal(env.DB.state.subscriptions[0].status, 'pending')
  assert.equal(env.DB.state.users[0].plan, 'free')
  assert.equal(env.DB.state.payments[0].status, 'pending')
  assert.equal(env.DB.state.payment_events.length, 1)
  assert.equal(env.DB.state.payment_events[0].event_status, 'invalid_mac')
})

test('browser-facing ecpay return endpoint redirects to payment result page', async () => {
  const env = createEnv()
  const body = await buildCallbackBody()

  const response = await postForm('/api/payment/ecpay-return', body, env)

  assert.equal(response.status, 302)
  assert.match(response.headers.get('location') ?? '', /\/payment-result\?status=success&tradeNo=Test1234567890/)
})

test('browser cancel updates pending payment state and records the cancellation event', async () => {
  const env = createEnv()

  const response = await app.fetch(new Request('https://api.example.com/api/payment/ecpay-cancel?tradeNo=Test1234567890'), env)

  assert.equal(response.status, 302)
  assert.equal(env.DB.state.subscriptions[0].status, 'cancelled')
  assert.equal(env.DB.state.payments[0].status, 'cancelled')
  assert.equal(env.DB.state.payment_events.length, 1)
  assert.equal(env.DB.state.payment_events[0].event_source, 'browser_cancel')
  assert.equal(env.DB.state.payment_events[0].event_status, 'cancelled')
})
