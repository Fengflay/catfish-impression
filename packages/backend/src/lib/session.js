// KV-based session 管理

const SESSION_TTL = 7 * 24 * 60 * 60 // 7 天（秒）

function generateToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  return [...bytes].map(b => b.toString(16).padStart(2, '0')).join('')
}

export async function createSession(kv, userId) {
  const token = generateToken()
  await kv.put(`session:${token}`, JSON.stringify({ userId, createdAt: Date.now() }), {
    expirationTtl: SESSION_TTL,
  })
  return token
}

export function getSessionExpiresAt() {
  return new Date(Date.now() + SESSION_TTL * 1000).toISOString()
}

export async function createSessionRecord(db, token, userId, expiresAt) {
  await db.prepare(
    'INSERT INTO sessions (id, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)'
  ).bind(token, userId, new Date().toISOString(), expiresAt).run()
}

export async function getSession(kv, token) {
  if (!token) return null
  const data = await kv.get(`session:${token}`, 'json')
  return data
}

export async function deleteSession(kv, token) {
  if (!token) return
  await kv.delete(`session:${token}`)
}

export async function revokeSessionRecord(db, token) {
  if (!token) return
  await db.prepare(
    "UPDATE sessions SET revoked_at = ?, updated_at = datetime('now') WHERE id = ?"
  ).bind(new Date().toISOString(), token).run()
}

function shouldUseSecureCookie(c) {
  const baseURL = c.env.APP_BASE_URL || c.req.url
  return new URL(baseURL).protocol === 'https:'
}

export function setSessionCookie(c, token) {
  const secure = shouldUseSecureCookie(c)
  c.header(
    'Set-Cookie',
    `session_token=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_TTL}${secure ? '; Secure' : ''}`
  )
}

export function clearSessionCookie(c) {
  const secure = shouldUseSecureCookie(c)
  c.header('Set-Cookie', `session_token=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure ? '; Secure' : ''}`)
}

export function getTokenFromCookie(c) {
  const cookie = c.req.header('Cookie') || ''
  const match = cookie.match(/session_token=([^;]+)/)
  return match ? match[1] : null
}
