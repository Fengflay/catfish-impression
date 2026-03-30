// 綠界支付路由

import { Hono } from 'hono'
import { authMiddleware } from '../middleware/auth.js'
import {
  generateCheckMacValue,
  verifyCheckMacValue,
  buildECPayOrderParams,
  buildECPayFormHTML,
  createMerchantTradeNo,
} from '../lib/ecpay.js'

const payment = new Hono()

// 綠界測試環境
const ECPAY_TEST_ACTION_URL = 'https://payment-stage.ecpay.com.tw/Cashier/AioCheckOut/V5'
const PREMIUM_PLAN_NAME = 'Catfish Premium Membership'
const PREMIUM_TRADE_DESC = 'CatfishMembership'
const REQUIRED_ECPAY_CONFIG_KEYS = [
  'ECPAY_MERCHANT_ID',
  'ECPAY_HASH_KEY',
  'ECPAY_HASH_IV',
]

function logPaymentEvent(event, payload = {}) {
  console.log(JSON.stringify({
    scope: 'payment',
    event,
    ...payload,
  }))
}

function buildPaymentResultURL(baseURL, status, merchantTradeNo) {
  const redirectURL = new URL('/payment-result', baseURL)
  redirectURL.searchParams.set('status', status)
  if (merchantTradeNo) {
    redirectURL.searchParams.set('tradeNo', merchantTradeNo)
  }
  return redirectURL.toString()
}

async function parseECPayFormBody(c) {
  const body = await c.req.parseBody()
  return Object.fromEntries(
    Object.entries(body).map(([key, value]) => [key, String(value ?? '')])
  )
}

async function findPaymentBySubscriptionId(db, subscriptionId) {
  return db.prepare(
    'SELECT id, status FROM payments WHERE subscription_id = ? LIMIT 1'
  ).bind(subscriptionId).first()
}

function getMissingECPayConfig(env) {
  return REQUIRED_ECPAY_CONFIG_KEYS.filter((key) => !String(env[key] || '').trim())
}

function getAppBaseURL(c) {
  return c.env.APP_BASE_URL || new URL(c.req.url).origin
}

async function recordPaymentEvent(
  db,
  {
    eventSource,
    eventStatus,
    merchantTradeNo,
    providerTradeNo = null,
    subscriptionId = null,
    paymentId = null,
    userId = null,
    payload = {},
  }
) {
  await db.prepare(
    `INSERT INTO payment_events
     (id, provider, event_source, event_status, merchant_trade_no, provider_trade_no, subscription_id, payment_id, user_id, payload_json)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(
    crypto.randomUUID(),
    'ecpay',
    eventSource,
    eventStatus,
    merchantTradeNo || null,
    providerTradeNo,
    subscriptionId,
    paymentId,
    userId,
    JSON.stringify(payload)
  ).run()
}

/**
 * POST /api/payment/create-order
 * 建立綠界訂單，回傳自動送出的付款表單 HTML
 */
payment.post('/create-order', authMiddleware(), async (c) => {
  const user = c.get('user')

  // 已付費用戶不需再付
  if (user.plan === 'paid') {
    return c.json({ error: '已經是付費會員' }, 400)
  }

  const { ECPAY_MERCHANT_ID, ECPAY_HASH_KEY, ECPAY_HASH_IV } = c.env
  const missingConfig = getMissingECPayConfig(c.env)
  if (missingConfig.length > 0) {
    logPaymentEvent('create_order_config_missing', {
      userId: user.id,
      missingConfig,
    })
    return c.json({
      error: 'ECPay 支付設定缺失',
      code: 'ECPAY_CONFIG_MISSING',
      missing: missingConfig,
    }, 503)
  }

  // 產生唯一交易編號（綠界限制 20 字元）
  const merchantTradeNo = createMerchantTradeNo()

  // 建立訂單前先記錄到 DB（pending 狀態）
  const subscriptionId = crypto.randomUUID()
  const paymentId = crypto.randomUUID()
  await c.env.DB.prepare(
    `INSERT INTO subscriptions (id, user_id, plan, status, ecpay_merchant_trade_no)
     VALUES (?, ?, 'paid', 'pending', ?)`
  ).bind(subscriptionId, user.id, merchantTradeNo).run()
  await c.env.DB.prepare(
    `INSERT INTO payments (id, user_id, subscription_id, provider, provider_trade_no, amount_twd, currency, status)
     VALUES (?, ?, ?, 'ecpay', ?, 199, 'TWD', 'pending')`
  ).bind(paymentId, user.id, subscriptionId, merchantTradeNo).run()

  // 組裝綠界付款參數
  const baseURL = getAppBaseURL(c)
  const params = buildECPayOrderParams({
    merchantTradeNo,
    totalAmount: 199,
    tradeDesc: PREMIUM_TRADE_DESC,
    itemName: PREMIUM_PLAN_NAME,
    returnURL: `${baseURL}/api/payment/ecpay-callback`,
    orderResultURL: `${baseURL}/api/payment/ecpay-return`,
    clientBackURL: `${baseURL}/api/payment/ecpay-cancel?tradeNo=${merchantTradeNo}`,
    customField1: subscriptionId,
    merchantID: ECPAY_MERCHANT_ID,
  })

  const checkMacValue = await generateCheckMacValue(params, ECPAY_HASH_KEY, ECPAY_HASH_IV)
  const formHTML = buildECPayFormHTML(params, checkMacValue, ECPAY_TEST_ACTION_URL)

  logPaymentEvent('create_order', {
    merchantTradeNo,
    subscriptionId,
    userId: user.id,
    totalAmount: params.TotalAmount,
  })

  return c.html(formHTML)
})

/**
 * POST /api/payment/ecpay-callback
 * 綠界付款結果通知（Server-to-Server）
 * 不需要 auth middleware — 這是綠界主動呼叫的
 */
payment.post('/ecpay-callback', async (c) => {
  const { ECPAY_HASH_KEY, ECPAY_HASH_IV } = c.env

  // 綠界用 application/x-www-form-urlencoded 送資料
  const body = await parseECPayFormBody(c)
  const merchantTradeNo = body.MerchantTradeNo || ''
  const rtnCode = body.RtnCode || ''

  // 驗證 CheckMacValue
  const valid = await verifyCheckMacValue(body, ECPAY_HASH_KEY, ECPAY_HASH_IV)
  if (!valid) {
    await recordPaymentEvent(c.env.DB, {
      eventSource: 'ecpay_callback',
      eventStatus: 'invalid_mac',
      merchantTradeNo,
      providerTradeNo: body.TradeNo || null,
      payload: body,
    })
    logPaymentEvent('callback_invalid_mac', { merchantTradeNo })
    return c.text('1|OK')
  }

  // 找到對應的 subscription
  const subscription = await c.env.DB.prepare(
    'SELECT id, user_id, status FROM subscriptions WHERE ecpay_merchant_trade_no = ?'
  ).bind(merchantTradeNo).first()
  const payment = subscription
    ? await findPaymentBySubscriptionId(c.env.DB, subscription.id)
    : null

  if (!subscription) {
    await recordPaymentEvent(c.env.DB, {
      eventSource: 'ecpay_callback',
      eventStatus: 'order_missing',
      merchantTradeNo,
      providerTradeNo: body.TradeNo || null,
      payload: body,
    })
    logPaymentEvent('callback_order_missing', {
      merchantTradeNo,
      rtnCode,
    })
    return c.text('1|OK')
  }

  if (subscription.status === 'active' && rtnCode === '1') {
    await recordPaymentEvent(c.env.DB, {
      eventSource: 'ecpay_callback',
      eventStatus: 'duplicate',
      merchantTradeNo,
      providerTradeNo: body.TradeNo || null,
      subscriptionId: subscription.id,
      paymentId: payment?.id || null,
      userId: subscription.user_id,
      payload: body,
    })
    logPaymentEvent('callback_duplicate', {
      merchantTradeNo,
      rtnCode,
    })
    return c.text('1|OK')
  }

  if (rtnCode === '1') {
    // 付款成功：更新 subscription 為 active，更新 user plan 為 paid
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
    const paidAt = new Date().toISOString()

    await c.env.DB.batch([
      c.env.DB.prepare(
        `UPDATE subscriptions
         SET status = 'active',
             expires_at = ?,
             ecpay_trade_no = ?,
             payment_type = ?,
             updated_at = datetime('now')
         WHERE id = ?`
      ).bind(expiresAt, body.TradeNo || null, body.PaymentType || null, subscription.id),
      c.env.DB.prepare(
        `UPDATE users SET plan = 'paid', updated_at = datetime('now')
         WHERE id = ?`
      ).bind(subscription.user_id),
      c.env.DB.prepare(
        `UPDATE payments
         SET status = 'paid',
             provider_trade_no = ?,
             paid_at = ?,
             updated_at = datetime('now')
         WHERE subscription_id = ?`
      ).bind(body.TradeNo || merchantTradeNo, paidAt, subscription.id),
    ])
    await recordPaymentEvent(c.env.DB, {
      eventSource: 'ecpay_callback',
      eventStatus: 'paid',
      merchantTradeNo,
      providerTradeNo: body.TradeNo || null,
      subscriptionId: subscription.id,
      paymentId: payment?.id || null,
      userId: subscription.user_id,
      payload: body,
    })

    logPaymentEvent('callback_paid', {
      merchantTradeNo,
      userId: subscription.user_id,
      tradeNo: body.TradeNo || null,
      paymentType: body.PaymentType || null,
      rtnCode,
    })
  } else {
    // 付款失敗：更新 subscription 為 failed
    await c.env.DB.batch([
      c.env.DB.prepare(
        `UPDATE subscriptions
         SET status = 'failed',
             failure_reason = ?,
             ecpay_trade_no = ?,
             payment_type = ?,
             updated_at = datetime('now')
         WHERE id = ?`
      ).bind(body.RtnMsg || 'payment_failed', body.TradeNo || null, body.PaymentType || null, subscription.id),
      c.env.DB.prepare(
        `UPDATE payments
         SET status = 'failed',
             provider_trade_no = ?,
             updated_at = datetime('now')
         WHERE subscription_id = ?`
      ).bind(body.TradeNo || merchantTradeNo, subscription.id),
    ])
    await recordPaymentEvent(c.env.DB, {
      eventSource: 'ecpay_callback',
      eventStatus: 'failed',
      merchantTradeNo,
      providerTradeNo: body.TradeNo || null,
      subscriptionId: subscription.id,
      paymentId: payment?.id || null,
      userId: subscription.user_id,
      payload: body,
    })

    logPaymentEvent('callback_failed', {
      merchantTradeNo,
      userId: subscription.user_id,
      tradeNo: body.TradeNo || null,
      paymentType: body.PaymentType || null,
      rtnCode,
      rtnMsg: body.RtnMsg || null,
    })
  }

  // 綠界要求回傳 "1|OK" 表示已收到
  return c.text('1|OK')
})

payment.post('/ecpay-return', async (c) => {
  const { ECPAY_HASH_KEY, ECPAY_HASH_IV } = c.env
  const body = await parseECPayFormBody(c)
  const merchantTradeNo = body.MerchantTradeNo || ''
  const baseURL = getAppBaseURL(c)
  const subscription = merchantTradeNo
    ? await c.env.DB.prepare(
      'SELECT id, user_id FROM subscriptions WHERE ecpay_merchant_trade_no = ?'
    ).bind(merchantTradeNo).first()
    : null
  const payment = subscription
    ? await findPaymentBySubscriptionId(c.env.DB, subscription.id)
    : null

  const valid = await verifyCheckMacValue(body, ECPAY_HASH_KEY, ECPAY_HASH_IV)
  if (!valid) {
    await recordPaymentEvent(c.env.DB, {
      eventSource: 'ecpay_return',
      eventStatus: 'invalid_mac',
      merchantTradeNo,
      providerTradeNo: body.TradeNo || null,
      subscriptionId: subscription?.id || null,
      paymentId: payment?.id || null,
      userId: subscription?.user_id || null,
      payload: body,
    })
    logPaymentEvent('browser_return_invalid_mac', { merchantTradeNo })
    return c.redirect(buildPaymentResultURL(baseURL, 'error', merchantTradeNo), 302)
  }

  const status = body.RtnCode === '1' ? 'success' : 'failed'
  await recordPaymentEvent(c.env.DB, {
    eventSource: 'ecpay_return',
    eventStatus: status,
    merchantTradeNo,
    providerTradeNo: body.TradeNo || null,
    subscriptionId: subscription?.id || null,
    paymentId: payment?.id || null,
    userId: subscription?.user_id || null,
    payload: body,
  })
  logPaymentEvent('browser_return', {
    merchantTradeNo,
    status,
    rtnCode: body.RtnCode || null,
  })
  return c.redirect(buildPaymentResultURL(baseURL, status, merchantTradeNo), 302)
})

payment.get('/ecpay-cancel', async (c) => {
  const merchantTradeNo = c.req.query('tradeNo') || ''
  const baseURL = getAppBaseURL(c)
  let subscription = null
  let payment = null

  if (merchantTradeNo) {
    subscription = await c.env.DB.prepare(
      'SELECT id, user_id FROM subscriptions WHERE ecpay_merchant_trade_no = ?'
    ).bind(merchantTradeNo).first()
    payment = subscription
      ? await findPaymentBySubscriptionId(c.env.DB, subscription.id)
      : null

    await c.env.DB.prepare(
      `UPDATE subscriptions
       SET status = 'cancelled',
           failure_reason = 'cancelled_by_user',
           updated_at = datetime('now')
       WHERE ecpay_merchant_trade_no = ?
         AND status = 'pending'`
    ).bind(merchantTradeNo).run()

    if (subscription) {
      await c.env.DB.prepare(
        `UPDATE payments
         SET status = 'cancelled',
             updated_at = datetime('now')
         WHERE subscription_id = ?
           AND status = 'pending'`
      ).bind(subscription.id).run()
    }
  }

  await recordPaymentEvent(c.env.DB, {
    eventSource: 'browser_cancel',
    eventStatus: 'cancelled',
    merchantTradeNo,
    subscriptionId: subscription?.id || null,
    paymentId: payment?.id || null,
    userId: subscription?.user_id || null,
    payload: { merchantTradeNo },
  })

  logPaymentEvent('browser_cancel', { merchantTradeNo })
  return c.redirect(buildPaymentResultURL(baseURL, 'cancelled', merchantTradeNo), 302)
})

export default payment
