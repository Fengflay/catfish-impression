import test from 'node:test'
import assert from 'node:assert/strict'

import app from '../src/index.js'
import { createJsonRequest, createTestEnv } from './helpers/test-env.js'

test('staging auth responses set a Secure session cookie for public HTTPS flows', async () => {
  const env = createTestEnv()
  env.ENVIRONMENT = 'staging'
  env.APP_BASE_URL = 'https://catfish-api-stage.wtty225.workers.dev'

  const response = await app.fetch(
    createJsonRequest('/api/auth/register', {
      email: 'stage-cookie@example.com',
      password: 'password123',
      name: 'Stage Cookie',
    }),
    env,
  )

  assert.equal(response.status, 201)

  const cookie = response.headers.get('set-cookie') ?? ''
  assert.match(cookie, /HttpOnly/)
  assert.match(cookie, /SameSite=Lax/)
  assert.match(cookie, /Secure/)
})

test('staging APP_BASE_URL is allowed as a credentialed CORS origin', async () => {
  const env = createTestEnv()
  env.APP_BASE_URL = 'https://catfish-api-stage.wtty225.workers.dev'

  const response = await app.fetch(
    new Request('http://localhost/api/health', {
      headers: {
        Origin: env.APP_BASE_URL,
      },
    }),
    env,
  )

  assert.equal(response.status, 200)
  assert.equal(response.headers.get('access-control-allow-origin'), env.APP_BASE_URL)
  assert.equal(response.headers.get('access-control-allow-credentials'), 'true')
})
