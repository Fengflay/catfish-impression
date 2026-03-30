import test from 'node:test'
import assert from 'node:assert/strict'

import app from '../src/index.js'
import { createJsonRequest, createTestEnv, getCookieHeader } from './helpers/test-env.js'

async function registerAndGetCookie(env, email = 'payment-order@example.com') {
  const response = await app.fetch(
    createJsonRequest('/api/auth/register', {
      email,
      password: 'password123',
      name: '付款測試',
    }),
    env,
  )

  assert.equal(response.status, 201)
  return getCookieHeader(response)
}

test('create-order fails fast when ECPay secrets are missing', async () => {
  const env = createTestEnv()
  const cookie = await registerAndGetCookie(env)

  const response = await app.fetch(
    new Request('http://localhost/api/payment/create-order', {
      method: 'POST',
      headers: {
        Cookie: cookie,
      },
    }),
    env,
  )

  assert.equal(response.status, 503)
  assert.match(response.headers.get('content-type') ?? '', /application\/json/)

  const body = await response.json()
  assert.equal(body.code, 'ECPAY_CONFIG_MISSING')
  assert.deepEqual(body.missing, ['ECPAY_MERCHANT_ID', 'ECPAY_HASH_KEY', 'ECPAY_HASH_IV'])
  assert.equal(env.DB.state.subscriptions.length, 0)
  assert.equal(env.DB.state.payments.length, 0)
})

test('create-order returns a valid ECPay form when secrets are configured', async () => {
  const env = createTestEnv()
  env.ECPAY_MERCHANT_ID = '3002607'
  env.ECPAY_HASH_KEY = 'pwFHCqoQZGmho4w6'
  env.ECPAY_HASH_IV = 'EkRm7iFT261dpevs'

  const cookie = await registerAndGetCookie(env, 'payment-order-configured@example.com')

  const response = await app.fetch(
    new Request('http://localhost/api/payment/create-order', {
      method: 'POST',
      headers: {
        Cookie: cookie,
      },
    }),
    env,
  )

  assert.equal(response.status, 200)
  assert.match(response.headers.get('content-type') ?? '', /text\/html/)

  const html = await response.text()
  assert.match(html, /name="MerchantID" value="3002607"/)
  assert.doesNotMatch(html, /value="undefined"/)
  assert.equal(env.DB.state.subscriptions.length, 1)
  assert.equal(env.DB.state.payments.length, 1)
  assert.equal(env.DB.state.subscriptions[0].status, 'pending')
  assert.equal(env.DB.state.payments[0].status, 'pending')
})

test('create-order uses APP_BASE_URL for ECPay callback and return URLs', async () => {
  const env = createTestEnv()
  env.ECPAY_MERCHANT_ID = '3002607'
  env.ECPAY_HASH_KEY = 'pwFHCqoQZGmho4w6'
  env.ECPAY_HASH_IV = 'EkRm7iFT261dpevs'
  env.APP_BASE_URL = 'https://catfish-api-stage.wtty225.workers.dev'

  const cookie = await registerAndGetCookie(env, 'payment-order-app-base-url@example.com')

  const response = await app.fetch(
    new Request('http://localhost/api/payment/create-order', {
      method: 'POST',
      headers: {
        Cookie: cookie,
      },
    }),
    env,
  )

  assert.equal(response.status, 200)

  const html = await response.text()
  assert.match(
    html,
    /name="ReturnURL" value="https:\/\/catfish-api-stage\.wtty225\.workers\.dev\/api\/payment\/ecpay-callback"/,
  )
  assert.match(
    html,
    /name="OrderResultURL" value="https:\/\/catfish-api-stage\.wtty225\.workers\.dev\/api\/payment\/ecpay-return"/,
  )
  assert.match(
    html,
    /name="ClientBackURL" value="https:\/\/catfish-api-stage\.wtty225\.workers\.dev\/api\/payment\/ecpay-cancel\?tradeNo=/,
  )
})
