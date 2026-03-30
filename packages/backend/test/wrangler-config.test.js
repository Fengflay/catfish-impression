import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const workspaceRoot = fileURLToPath(new URL('../../../', import.meta.url))
const wranglerConfigPath = fileURLToPath(new URL('../wrangler.jsonc', import.meta.url))

async function runDevCommand(command, readyPatterns) {
  const child = spawn('npm', command, {
    cwd: workspaceRoot,
    env: process.env,
    stdio: ['ignore', 'pipe', 'pipe'],
    detached: true,
  })

  let stdout = ''
  let stderr = ''
  let timeoutId

  const closePromise = once(child, 'close').then(([code]) => ({
    type: 'close',
    code,
  }))

  const readinessPromise = new Promise((resolve, reject) => {
    const onOutput = (chunk, target) => {
      const text = chunk.toString()
      if (target === 'stdout') {
        stdout += text
      } else {
        stderr += text
      }

      if (stderr.includes('is in the future and unsupported')) {
        reject(new Error(`wrangler rejected compatibility_date\nstdout:\n${stdout}\nstderr:\n${stderr}`))
      }

      if (readyPatterns.every((pattern) => pattern.test(stdout))) {
        resolve({ type: 'ready', stdout, stderr })
      }
    }

    child.stdout.on('data', (chunk) => onOutput(chunk, 'stdout'))
    child.stderr.on('data', (chunk) => onOutput(chunk, 'stderr'))

    timeoutId = setTimeout(() => {
      reject(new Error(`backend dev script did not become ready in time\nstdout:\n${stdout}\nstderr:\n${stderr}`))
    }, 15000)
  })

  try {
    const result = await Promise.race([readinessPromise, closePromise])

    if (result.type === 'close') {
      assert.fail(`backend dev script exited before readiness (code ${result.code})\nstdout:\n${stdout}\nstderr:\n${stderr}`)
    }

    return result
  } finally {
    clearTimeout(timeoutId)
    try {
      process.kill(-child.pid, 'SIGTERM')
    } catch {}

    await Promise.race([
      closePromise.catch(() => null),
      new Promise((resolve) => setTimeout(resolve, 1000)),
    ])

    try {
      process.kill(-child.pid, 'SIGKILL')
    } catch {}
  }
}

test('backend dev script starts without needing a compatibility_date override', { concurrency: false }, async () => {
  const result = await runDevCommand(['run', 'dev', '-w', '@catfish/backend'], [
    /Ready on http:\/\/localhost:8787/,
  ])

  assert.match(result.stdout, /Ready on http:\/\/localhost:8787/)
  assert.doesNotMatch(result.stderr, /is in the future and unsupported/)
})

test('root dev script starts both backend and frontend for local verification', { concurrency: false }, async () => {
  const result = await runDevCommand(['run', 'dev'], [
    /Ready on http:\/\/localhost:8787/,
    /Local:\s+http:\/\/localhost:3000\//,
  ])

  assert.match(result.stdout, /Ready on http:\/\/localhost:8787/)
  assert.match(result.stdout, /Local:\s+http:\/\/localhost:3000\//)
})

test('wrangler config uses real bindings and defines a dedicated staging environment', { concurrency: false }, async () => {
  const configText = await readFile(wranglerConfigPath, 'utf8')

  assert.doesNotMatch(configText, /TODO_REPLACE_WITH_REAL_ID/)
  assert.match(configText, /"vars"\s*:\s*\{\s*"ENVIRONMENT"\s*:\s*"production"/)
  assert.match(configText, /"APP_BASE_URL"\s*:\s*"https:\/\/catfish-api\.wtty225\.workers\.dev"/)
  assert.match(configText, /"assets"\s*:\s*\{[\s\S]*"directory"\s*:\s*"\.\.\/frontend\/dist"/)
  assert.match(configText, /"not_found_handling"\s*:\s*"single-page-application"/)
  assert.match(configText, /"run_worker_first"\s*:\s*\[\s*"\/api\/\*"\s*\]/)
  assert.match(configText, /"env"\s*:\s*\{[\s\S]*"staging"/)
  assert.match(configText, /"name"\s*:\s*"catfish-api-stage"/)
  assert.match(configText, /"ENVIRONMENT"\s*:\s*"staging"/)
  assert.match(configText, /"APP_BASE_URL"\s*:\s*"https:\/\/catfish-api-stage\.wtty225\.workers\.dev"/)
})
