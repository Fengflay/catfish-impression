// 認證中間件

import { getSession, getTokenFromCookie } from '../lib/session.js'

export function authMiddleware() {
  return async (c, next) => {
    const token = getTokenFromCookie(c)
    const session = await getSession(c.env.SESSION, token)

    if (!session) {
      return c.json({ error: '未登入' }, 401)
    }

    const user = await c.env.DB.prepare(
      'SELECT id, email, name, plan, trial_expires_at, created_at FROM users WHERE id = ?'
    ).bind(session.userId).first()

    if (!user) {
      return c.json({ error: '用戶不存在' }, 401)
    }

    c.set('user', user)
    c.set('sessionToken', token)
    await next()
  }
}

// 付費牆中間件：檢查 plan 和 trial 狀態，未付費且試用到期返回 403
export function paywallMiddleware() {
  return async (c, next) => {
    const user = c.get('user')
    if (user.plan === 'paid') {
      return next()
    }
    const trialEnd = user.trial_expires_at ? new Date(user.trial_expires_at) : null
    if (trialEnd && trialEnd > new Date()) {
      return next()
    }
    return c.json({ error: '試用已到期，請升級為付費會員', code: 'PAYWALL' }, 403)
  }
}
