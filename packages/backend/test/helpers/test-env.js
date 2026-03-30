class FakeStatement {
  constructor(db, sql) {
    this.db = db
    this.sql = sql.replace(/\s+/g, ' ').trim()
    this.params = []
  }

  bind(...params) {
    this.params = params
    return this
  }

  async first() {
    const state = this.db.state

    if (this.sql === 'SELECT id FROM users WHERE email = ?') {
      const [email] = this.params
      const user = state.users.find((entry) => entry.email === email)
      return user ? { id: user.id } : null
    }

    if (this.sql === 'SELECT id, email, name, password_hash, plan, trial_expires_at FROM users WHERE email = ?') {
      const [email] = this.params
      const user = state.users.find((entry) => entry.email === email)
      if (!user) {
        return null
      }

      return {
        id: user.id,
        email: user.email,
        name: user.name,
        password_hash: user.password_hash,
        plan: user.plan,
        trial_expires_at: user.trial_expires_at,
      }
    }

    if (this.sql === 'SELECT id, email, name, plan, trial_expires_at, created_at FROM users WHERE id = ?') {
      const [id] = this.params
      const user = state.users.find((entry) => entry.id === id)
      if (!user) {
        return null
      }

      return {
        id: user.id,
        email: user.email,
        name: user.name,
        plan: user.plan,
        trial_expires_at: user.trial_expires_at,
        created_at: user.created_at,
      }
    }

    if (this.sql === "SELECT COUNT(*) AS used FROM quota_usage_records WHERE user_id = ? AND quota_type = 'free_trial'") {
      const [userId] = this.params
      const used = state.quotaUsageRecords
        .filter((entry) => entry.user_id === userId && entry.quota_type === 'free_trial')
        .reduce((total, entry) => total + entry.units, 0)

      return { used }
    }

    if (this.sql === 'SELECT id, package_json, created_at FROM generation_packages WHERE user_id = ? AND idempotency_key = ?') {
      const [userId, idempotencyKey] = this.params
      const entry = state.generationPackages.find(
        (item) => item.user_id === userId && item.idempotency_key === idempotencyKey,
      )

      return entry
        ? {
            id: entry.id,
            package_json: entry.package_json,
            created_at: entry.created_at,
          }
        : null
    }

    if (this.sql === "SELECT id, plan, status, started_at, expires_at FROM subscriptions WHERE user_id = ? AND status = 'active' ORDER BY created_at DESC LIMIT 1") {
      const [userId] = this.params
      const subscription = [...state.subscriptions]
        .filter((entry) => entry.user_id === userId && entry.status === 'active')
        .sort((a, b) => (a.created_at < b.created_at ? 1 : -1))[0]

      return subscription
        ? {
            id: subscription.id,
            plan: subscription.plan,
            status: subscription.status,
            started_at: subscription.started_at,
            expires_at: subscription.expires_at,
          }
        : null
    }

    if (this.sql === 'SELECT id, plan, status, ecpay_merchant_trade_no, started_at, expires_at FROM subscriptions WHERE user_id = ? AND ecpay_merchant_trade_no = ? LIMIT 1') {
      const [userId, merchantTradeNo] = this.params
      const subscription = state.subscriptions.find(
        (entry) => entry.user_id === userId && entry.ecpay_merchant_trade_no === merchantTradeNo,
      )

      return subscription
        ? {
            id: subscription.id,
            plan: subscription.plan,
            status: subscription.status,
            ecpay_merchant_trade_no: subscription.ecpay_merchant_trade_no,
            started_at: subscription.started_at,
            expires_at: subscription.expires_at,
          }
        : null
    }

    if (this.sql === 'SELECT id, plan, status, ecpay_merchant_trade_no, started_at, expires_at FROM subscriptions WHERE user_id = ? ORDER BY created_at DESC LIMIT 1') {
      const [userId] = this.params
      const subscription = [...state.subscriptions]
        .filter((entry) => entry.user_id === userId)
        .sort((a, b) => (a.created_at < b.created_at ? 1 : -1))[0]

      return subscription
        ? {
            id: subscription.id,
            plan: subscription.plan,
            status: subscription.status,
          ecpay_merchant_trade_no: subscription.ecpay_merchant_trade_no,
          started_at: subscription.started_at,
          expires_at: subscription.expires_at,
        }
        : null
    }

    if (this.sql === 'SELECT id, user_id, status FROM subscriptions WHERE ecpay_merchant_trade_no = ?') {
      const [merchantTradeNo] = this.params
      const subscription = state.subscriptions.find(
        (entry) => entry.ecpay_merchant_trade_no === merchantTradeNo,
      )

      return subscription
        ? {
            id: subscription.id,
            user_id: subscription.user_id,
            status: subscription.status,
          }
        : null
    }

    if (this.sql === 'SELECT id, user_id FROM subscriptions WHERE ecpay_merchant_trade_no = ?') {
      const [merchantTradeNo] = this.params
      const subscription = state.subscriptions.find(
        (entry) => entry.ecpay_merchant_trade_no === merchantTradeNo,
      )

      return subscription
        ? {
            id: subscription.id,
            user_id: subscription.user_id,
          }
        : null
    }

    if (this.sql === 'SELECT id, status FROM payments WHERE subscription_id = ? LIMIT 1') {
      const [subscriptionId] = this.params
      const payment = state.payments.find((entry) => entry.subscription_id === subscriptionId)

      return payment
        ? {
            id: payment.id,
            status: payment.status,
          }
        : null
    }

    if (this.sql === 'SELECT id, user_id, revoked_at FROM sessions WHERE id = ?') {
      const [id] = this.params
      const session = state.sessions.find((entry) => entry.id === id)
      return session
        ? { id: session.id, user_id: session.user_id, revoked_at: session.revoked_at }
        : null
    }

    throw new Error(`Unsupported first() SQL in test DB: ${this.sql}`)
  }

  async all() {
    const state = this.db.state

    if (this.sql === 'SELECT id, provider, provider_trade_no, amount_twd, currency, status, paid_at, created_at FROM payments WHERE user_id = ? ORDER BY created_at DESC LIMIT 10') {
      const [userId] = this.params
      const results = [...state.payments]
        .filter((entry) => entry.user_id === userId)
        .sort((a, b) => (a.created_at < b.created_at ? 1 : -1))
        .slice(0, 10)
        .map((entry) => ({
          id: entry.id,
          provider: entry.provider,
          provider_trade_no: entry.provider_trade_no,
          amount_twd: entry.amount_twd,
          currency: entry.currency,
          status: entry.status,
          paid_at: entry.paid_at,
          created_at: entry.created_at,
        }))

      return { results }
    }

    if (this.sql === 'SELECT id, provider, provider_trade_no, amount_twd, currency, status, paid_at, created_at FROM payments WHERE subscription_id = ? LIMIT 1') {
      const [subscriptionId] = this.params
      const payment = state.payments.find((entry) => entry.subscription_id === subscriptionId)

      return {
        results: payment
          ? [{
              id: payment.id,
              provider: payment.provider,
              provider_trade_no: payment.provider_trade_no,
              amount_twd: payment.amount_twd,
              currency: payment.currency,
              status: payment.status,
              paid_at: payment.paid_at,
              created_at: payment.created_at,
            }]
          : [],
      }
    }

    if (this.sql === 'SELECT event_source, event_status, merchant_trade_no, provider_trade_no, created_at FROM payment_events WHERE merchant_trade_no = ? ORDER BY created_at DESC LIMIT 10') {
      const [merchantTradeNo] = this.params
      const results = [...state.paymentEvents]
        .filter((entry) => entry.merchant_trade_no === merchantTradeNo)
        .sort((a, b) => (a.created_at < b.created_at ? 1 : -1))
        .slice(0, 10)
        .map((entry) => ({
          event_source: entry.event_source,
          event_status: entry.event_status,
          merchant_trade_no: entry.merchant_trade_no,
          provider_trade_no: entry.provider_trade_no,
          created_at: entry.created_at,
        }))

      return { results }
    }

    throw new Error(`Unsupported all() SQL in test DB: ${this.sql}`)
  }

  async run() {
    const state = this.db.state

    if (this.sql === 'INSERT INTO users (id, email, name, password_hash, plan, trial_expires_at) VALUES (?, ?, ?, ?, ?, ?)') {
      const [id, email, name, passwordHash, plan, trialExpiresAt] = this.params
      state.users.push({
        id,
        email,
        name,
        password_hash: passwordHash,
        plan,
        trial_expires_at: trialExpiresAt,
        created_at: new Date().toISOString(),
      })
      return { success: true }
    }

    if (this.sql === 'INSERT INTO sessions (id, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)') {
      const [id, userId, createdAt, expiresAt] = this.params
      state.sessions.push({
        id,
        user_id: userId,
        created_at: createdAt,
        expires_at: expiresAt,
        revoked_at: null,
      })
      return { success: true }
    }

    if (this.sql === "INSERT INTO generation_packages (id, user_id, idempotency_key, topic, source_text, tone, platform, package_json, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'completed')") {
      const [id, userId, idempotencyKey, topic, sourceText, tone, platform, packageJson] = this.params
      state.generationPackages.push({
        id,
        user_id: userId,
        idempotency_key: idempotencyKey,
        topic,
        source_text: sourceText,
        tone,
        platform,
        package_json: packageJson,
        status: 'completed',
        created_at: new Date().toISOString(),
      })
      return { success: true }
    }

    if (this.sql === 'INSERT INTO quota_usage_records (id, user_id, generation_package_id, quota_type, units) VALUES (?, ?, ?, ?, 1)') {
      const [id, userId, generationPackageId, quotaType] = this.params
      state.quotaUsageRecords.push({
        id,
        user_id: userId,
        generation_package_id: generationPackageId,
        quota_type: quotaType,
        units: 1,
        created_at: new Date().toISOString(),
      })
      return { success: true }
    }

    if (this.sql === "INSERT INTO subscriptions (id, user_id, plan, status, ecpay_merchant_trade_no) VALUES (?, ?, 'paid', 'pending', ?)") {
      const [id, userId, merchantTradeNo] = this.params
      state.subscriptions.push({
        id,
        user_id: userId,
        plan: 'paid',
        status: 'pending',
        ecpay_merchant_trade_no: merchantTradeNo,
        ecpay_trade_no: null,
        payment_type: null,
        failure_reason: null,
        started_at: new Date().toISOString(),
        expires_at: null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      return { success: true }
    }

    if (this.sql === "INSERT INTO payments (id, user_id, subscription_id, provider, provider_trade_no, amount_twd, currency, status) VALUES (?, ?, ?, 'ecpay', ?, 199, 'TWD', 'pending')") {
      const [id, userId, subscriptionId, providerTradeNo] = this.params
      state.payments.push({
        id,
        user_id: userId,
        subscription_id: subscriptionId,
        provider: 'ecpay',
        provider_trade_no: providerTradeNo,
        amount_twd: 199,
        currency: 'TWD',
        status: 'pending',
        paid_at: null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      return { success: true }
    }

    if (this.sql === "UPDATE sessions SET revoked_at = ?, updated_at = datetime('now') WHERE id = ?") {
      const [revokedAt, id] = this.params
      const session = state.sessions.find((entry) => entry.id === id)
      if (session) {
        session.revoked_at = revokedAt
      }
      return { success: true }
    }

    if (this.sql === "UPDATE subscriptions SET status = 'active', expires_at = ?, ecpay_trade_no = ?, payment_type = ?, updated_at = datetime('now') WHERE id = ?") {
      const [expiresAt, ecpayTradeNo, paymentType, id] = this.params
      const subscription = state.subscriptions.find((entry) => entry.id === id)
      if (subscription) {
        subscription.status = 'active'
        subscription.expires_at = expiresAt
        subscription.ecpay_trade_no = ecpayTradeNo
        subscription.payment_type = paymentType
        subscription.updated_at = new Date().toISOString()
      }
      return { success: true }
    }

    if (this.sql === "UPDATE subscriptions SET status = 'failed', failure_reason = ?, ecpay_trade_no = ?, payment_type = ?, updated_at = datetime('now') WHERE id = ?") {
      const [failureReason, ecpayTradeNo, paymentType, id] = this.params
      const subscription = state.subscriptions.find((entry) => entry.id === id)
      if (subscription) {
        subscription.status = 'failed'
        subscription.failure_reason = failureReason
        subscription.ecpay_trade_no = ecpayTradeNo
        subscription.payment_type = paymentType
        subscription.updated_at = new Date().toISOString()
      }
      return { success: true }
    }

    if (this.sql === "UPDATE subscriptions SET status = 'cancelled', failure_reason = 'cancelled_by_user', updated_at = datetime('now') WHERE ecpay_merchant_trade_no = ? AND status = 'pending'") {
      const [merchantTradeNo] = this.params
      const subscription = state.subscriptions.find(
        (entry) => entry.ecpay_merchant_trade_no === merchantTradeNo && entry.status === 'pending',
      )
      if (subscription) {
        subscription.status = 'cancelled'
        subscription.failure_reason = 'cancelled_by_user'
        subscription.updated_at = new Date().toISOString()
      }
      return { success: true }
    }

    if (this.sql === "UPDATE users SET plan = 'paid', updated_at = datetime('now') WHERE id = ?") {
      const [userId] = this.params
      const user = state.users.find((entry) => entry.id === userId)
      if (user) {
        user.plan = 'paid'
        user.updated_at = new Date().toISOString()
      }
      return { success: true }
    }

    if (this.sql === "UPDATE payments SET status = 'paid', provider_trade_no = ?, paid_at = ?, updated_at = datetime('now') WHERE subscription_id = ?") {
      const [providerTradeNo, paidAt, subscriptionId] = this.params
      const payment = state.payments.find((entry) => entry.subscription_id === subscriptionId)
      if (payment) {
        payment.status = 'paid'
        payment.provider_trade_no = providerTradeNo
        payment.paid_at = paidAt
        payment.updated_at = new Date().toISOString()
      }
      return { success: true }
    }

    if (this.sql === "UPDATE payments SET status = 'failed', provider_trade_no = ?, updated_at = datetime('now') WHERE subscription_id = ?") {
      const [providerTradeNo, subscriptionId] = this.params
      const payment = state.payments.find((entry) => entry.subscription_id === subscriptionId)
      if (payment) {
        payment.status = 'failed'
        payment.provider_trade_no = providerTradeNo
        payment.updated_at = new Date().toISOString()
      }
      return { success: true }
    }

    if (this.sql === "UPDATE payments SET status = 'cancelled', updated_at = datetime('now') WHERE subscription_id = ? AND status = 'pending'") {
      const [subscriptionId] = this.params
      const payment = state.payments.find((entry) => entry.subscription_id === subscriptionId && entry.status === 'pending')
      if (payment) {
        payment.status = 'cancelled'
        payment.updated_at = new Date().toISOString()
      }
      return { success: true }
    }

    if (this.sql === 'INSERT INTO payment_events (id, provider, event_source, event_status, merchant_trade_no, provider_trade_no, subscription_id, payment_id, user_id, payload_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)') {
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
      ] = this.params

      state.paymentEvents.push({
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
        created_at: new Date().toISOString(),
      })
      return { success: true }
    }

    throw new Error(`Unsupported run() SQL in test DB: ${this.sql}`)
  }
}

class FakeDB {
  constructor() {
    this.state = {
      users: [],
      sessions: [],
      subscriptions: [],
      payments: [],
      paymentEvents: [],
      generationPackages: [],
      quotaUsageRecords: [],
    }
  }

  prepare(sql) {
    return new FakeStatement(this, sql)
  }

  async batch(statements) {
    const results = []
    for (const statement of statements) {
      results.push(await statement.run())
    }
    return results
  }
}

class FakeKV {
  constructor() {
    this.store = new Map()
  }

  async put(key, value) {
    this.store.set(key, value)
  }

  async get(key, type) {
    if (!this.store.has(key)) {
      return null
    }

    const value = this.store.get(key)
    if (type === 'json') {
      return JSON.parse(value)
    }

    return value
  }

  async delete(key) {
    this.store.delete(key)
  }
}

export function createTestEnv() {
  return {
    DB: new FakeDB(),
    SESSION: new FakeKV(),
    ENVIRONMENT: 'test',
  }
}

export function createJsonRequest(path, body, init = {}) {
  return new Request(`http://localhost${path}`, {
    method: init.method ?? 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(init.headers ?? {}),
    },
    body: JSON.stringify(body),
  })
}

export function getCookieHeader(response) {
  const cookie = response.headers.get('set-cookie')
  if (!cookie) {
    return ''
  }

  return cookie.split(';', 1)[0]
}
