// 認證路由

import { Hono } from 'hono'
import { hashPassword, verifyPassword } from '../lib/crypto.js'
import {
  createSession,
  createSessionRecord,
  deleteSession,
  revokeSessionRecord,
  setSessionCookie,
  clearSessionCookie,
  getSessionExpiresAt,
} from '../lib/session.js'
import { authMiddleware } from '../middleware/auth.js'

const auth = new Hono()

// POST /api/auth/register
auth.post('/register', async (c) => {
  const { email, password, name } = await c.req.json()

  if (!email || !password) {
    return c.json({ error: 'email 和 password 為必填' }, 400)
  }
  if (password.length < 8) {
    return c.json({ error: '密碼至少 8 個字元' }, 400)
  }

  // 檢查 email 是否已存在
  const existing = await c.env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(email).first()
  if (existing) {
    return c.json({ error: '此 email 已被註冊' }, 409)
  }

  const id = crypto.randomUUID()
  const passwordHash = await hashPassword(password)
  const trialExpiresAt = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString()

  await c.env.DB.prepare(
    'INSERT INTO users (id, email, name, password_hash, plan, trial_expires_at) VALUES (?, ?, ?, ?, ?, ?)'
  ).bind(id, email, name || email.split('@')[0], passwordHash, 'free', trialExpiresAt).run()

  const token = await createSession(c.env.SESSION, id)
  await createSessionRecord(c.env.DB, token, id, getSessionExpiresAt())
  setSessionCookie(c, token)

  return c.json({
    user: { id, email, name: name || email.split('@')[0], plan: 'free', trial_expires_at: trialExpiresAt },
  }, 201)
})

// POST /api/auth/login
auth.post('/login', async (c) => {
  const { email, password } = await c.req.json()

  if (!email || !password) {
    return c.json({ error: 'email 和 password 為必填' }, 400)
  }

  const user = await c.env.DB.prepare(
    'SELECT id, email, name, password_hash, plan, trial_expires_at FROM users WHERE email = ?'
  ).bind(email).first()

  if (!user || !await verifyPassword(password, user.password_hash)) {
    return c.json({ error: 'email 或密碼錯誤' }, 401)
  }

  const token = await createSession(c.env.SESSION, user.id)
  await createSessionRecord(c.env.DB, token, user.id, getSessionExpiresAt())
  setSessionCookie(c, token)

  return c.json({
    user: { id: user.id, email: user.email, name: user.name, plan: user.plan, trial_expires_at: user.trial_expires_at },
  })
})

// POST /api/auth/logout
auth.post('/logout', authMiddleware(), async (c) => {
  const token = c.get('sessionToken')
  await deleteSession(c.env.SESSION, token)
  await revokeSessionRecord(c.env.DB, token)
  clearSessionCookie(c)
  return c.json({ ok: true })
})

// GET /api/auth/me
auth.get('/me', authMiddleware(), async (c) => {
  const user = c.get('user')
  return c.json({ user })
})

export default auth
