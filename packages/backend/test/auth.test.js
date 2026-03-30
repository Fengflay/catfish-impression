import test from 'node:test'
import assert from 'node:assert/strict'
import app from '../src/index.js'
import { createJsonRequest, createTestEnv, getCookieHeader } from './helpers/test-env.js'

test('register creates a user, stores session metadata, and keeps /me authenticated after refresh', async () => {
  const env = createTestEnv()

  const registerResponse = await app.fetch(
    createJsonRequest('/api/auth/register', {
      email: 'user@example.com',
      password: 'password123',
      name: '小林',
    }),
    env,
  )

  assert.equal(registerResponse.status, 201)

  const registerBody = await registerResponse.json()
  assert.equal(registerBody.user.email, 'user@example.com')
  assert.equal(registerBody.user.plan, 'free')
  assert.ok(registerBody.user.trial_expires_at)

  assert.equal(env.DB.state.users.length, 1)
  assert.match(env.DB.state.users[0].password_hash, /^[0-9a-f]+:[0-9a-f]+$/)
  assert.equal(env.DB.state.sessions.length, 1)

  const sessionId = env.DB.state.sessions[0].id
  assert.equal(env.DB.state.sessions[0].user_id, env.DB.state.users[0].id)
  assert.equal(env.SESSION.store.has(`session:${sessionId}`), true)

  const meResponse = await app.fetch(
    new Request('http://localhost/api/auth/me', {
      headers: {
        Cookie: getCookieHeader(registerResponse),
      },
    }),
    env,
  )

  assert.equal(meResponse.status, 200)

  const meBody = await meResponse.json()
  assert.equal(meBody.user.email, 'user@example.com')
  assert.equal(meBody.user.name, '小林')
})

test('logout revokes the D1 session record and clears the KV session', async () => {
  const env = createTestEnv()

  const registerResponse = await app.fetch(
    createJsonRequest('/api/auth/register', {
      email: 'logout@example.com',
      password: 'password123',
      name: '登出測試',
    }),
    env,
  )

  const sessionId = env.DB.state.sessions[0].id
  assert.equal(env.SESSION.store.has(`session:${sessionId}`), true)

  const logoutResponse = await app.fetch(
    new Request('http://localhost/api/auth/logout', {
      method: 'POST',
      headers: {
        Cookie: getCookieHeader(registerResponse),
      },
    }),
    env,
  )

  assert.equal(logoutResponse.status, 200)
  assert.match(logoutResponse.headers.get('set-cookie') ?? '', /Max-Age=0/)
  assert.equal(env.SESSION.store.has(`session:${sessionId}`), false)
  assert.ok(env.DB.state.sessions[0].revoked_at)
})
