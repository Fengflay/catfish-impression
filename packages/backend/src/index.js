import { Hono } from 'hono'
import auth from './routes/auth.js'
import generation from './routes/generation.js'
import payment from './routes/payment.js'
import { buildQuotaSummary, getFreeTrialUsage } from './lib/generation.js'
import { authMiddleware, paywallMiddleware } from './middleware/auth.js'

const app = new Hono()

function getAllowedOrigins(env) {
  const origins = new Set(['http://localhost:3000'])

  if (env.APP_BASE_URL) {
    origins.add(env.APP_BASE_URL)
  }

  return origins
}

app.use('/*', async (c, next) => {
  const requestOrigin = c.req.header('Origin')
  const allowedOrigins = getAllowedOrigins(c.env)
  const allowOrigin = requestOrigin && allowedOrigins.has(requestOrigin)
    ? requestOrigin
    : null

  if (c.req.method === 'OPTIONS') {
    if (allowOrigin) {
      c.header('Access-Control-Allow-Origin', allowOrigin)
      c.header('Access-Control-Allow-Credentials', 'true')
      c.header('Access-Control-Allow-Headers', c.req.header('Access-Control-Request-Headers') || 'Content-Type')
      c.header('Access-Control-Allow-Methods', 'GET,HEAD,POST,PUT,PATCH,DELETE,OPTIONS')
      c.header('Vary', 'Origin')
    }

    return c.body(null, 204)
  }

  await next()

  if (allowOrigin) {
    c.header('Access-Control-Allow-Origin', allowOrigin)
    c.header('Access-Control-Allow-Credentials', 'true')
    c.header('Vary', 'Origin')
  }
})

app.get('/api/health', (c) => {
  return c.json({ status: 'ok', timestamp: new Date().toISOString() })
})

app.get('/api/db-check', async (c) => {
  try {
    const result = await c.env.DB.prepare('SELECT 1 as ok').first()
    return c.json({ status: 'ok', db: result })
  } catch (err) {
    return c.json({ status: 'error', message: err.message }, 500)
  }
})

app.route('/api/auth', auth)
app.route('/api/generation-packages', generation)
app.route('/api/payment', payment)

// GET /api/subscription/status — 查詢當前訂閱狀態
app.get('/api/subscription/status', authMiddleware(), async (c) => {
  const user = c.get('user')
  const tradeNo = c.req.query('tradeNo')

  const subscription = tradeNo
    ? await c.env.DB.prepare(
      `SELECT id, plan, status, ecpay_merchant_trade_no, started_at, expires_at
       FROM subscriptions
       WHERE user_id = ? AND ecpay_merchant_trade_no = ?
       LIMIT 1`
    ).bind(user.id, tradeNo).first()
    : await c.env.DB.prepare(
      `SELECT id, plan, status, ecpay_merchant_trade_no, started_at, expires_at
       FROM subscriptions
       WHERE user_id = ?
       ORDER BY created_at DESC
       LIMIT 1`
    ).bind(user.id).first()

  const paymentQuery = subscription
    ? await c.env.DB.prepare(
      `SELECT id, provider, provider_trade_no, amount_twd, currency, status, paid_at, created_at
       FROM payments
       WHERE subscription_id = ?
       LIMIT 1`
    ).bind(subscription.id).all()
    : { results: [] }
  const payment = paymentQuery.results?.[0] ?? null

  const paymentEventsQuery = subscription?.ecpay_merchant_trade_no
    ? await c.env.DB.prepare(
      `SELECT event_source, event_status, merchant_trade_no, provider_trade_no, created_at
       FROM payment_events
       WHERE merchant_trade_no = ?
       ORDER BY created_at DESC
       LIMIT 10`
    ).bind(subscription.ecpay_merchant_trade_no).all()
    : { results: [] }

  return c.json({
    user_plan: user.plan,
    subscription: subscription || null,
    payment,
    paymentEvents: paymentEventsQuery.results ?? [],
  })
})

// GET /api/user/dashboard — 用戶 Dashboard 資訊（含訂閱 + 試用剩餘天數）
app.get('/api/user/dashboard', authMiddleware(), async (c) => {
  const user = c.get('user')

  const subscription = await c.env.DB.prepare(
    `SELECT id, plan, status, started_at, expires_at
     FROM subscriptions
     WHERE user_id = ? AND status = 'active'
     ORDER BY created_at DESC
     LIMIT 1`
  ).bind(user.id).first()

  const now = new Date()
  const trialEnd = user.trial_expires_at ? new Date(user.trial_expires_at) : null
  const trialExpired = trialEnd ? trialEnd <= now : true
  const trialDaysLeft = trialEnd && !trialExpired
    ? Math.ceil((trialEnd - now) / (1000 * 60 * 60 * 24))
    : 0
  const freeTrialUsed = await getFreeTrialUsage(c.env.DB, user.id)
  const paymentHistoryQuery = await c.env.DB.prepare(
    `SELECT id, provider, provider_trade_no, amount_twd, currency, status, paid_at, created_at
     FROM payments
     WHERE user_id = ?
     ORDER BY created_at DESC
     LIMIT 10`
  ).bind(user.id).all()

  return c.json({
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      plan: user.plan,
      trial_expires_at: user.trial_expires_at,
      created_at: user.created_at,
    },
    trial: {
      expired: trialExpired,
      days_left: trialDaysLeft,
    },
    quota: buildQuotaSummary(user, freeTrialUsed),
    subscription: subscription || null,
    paymentHistory: paymentHistoryQuery.results ?? [],
  })
})

// 付費功能示例端點（受 paywall 保護）
app.get('/api/features/premium', authMiddleware(), paywallMiddleware(), async (c) => {
  return c.json({ message: '歡迎使用付費功能' })
})

export default app
