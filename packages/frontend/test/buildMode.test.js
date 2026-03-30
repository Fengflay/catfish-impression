import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { spawnSync } from 'node:child_process'

test('frontend production build ignores external NODE_ENV=development and emits production runtime', () => {
  const repoRoot = resolve(import.meta.dirname, '../../..')
  const outDir = mkdtempSync(join(tmpdir(), 'catfish-frontend-build-'))

  try {
    const result = spawnSync(
      'npm',
      [
        'run',
        'build',
        '-w',
        '@catfish/frontend',
        '--',
        '--debug',
        '--outDir',
        outDir,
        '--emptyOutDir',
      ],
      {
        cwd: repoRoot,
        env: {
          ...process.env,
          NODE_ENV: 'development',
        },
        encoding: 'utf8',
      },
    )

    assert.equal(result.status, 0, `build failed:\n${result.stdout}\n${result.stderr}`)

    const debugOutput = `${result.stdout}\n${result.stderr}`
    assert.match(debugOutput, /isProduction:\s+true/)
    assert.match(debugOutput, /DEV:\s+false/)
    assert.match(debugOutput, /PROD:\s+true/)

    const assetsDir = join(outDir, 'assets')
    const jsBundles = readdirSync(assetsDir).filter((file) => file.endsWith('.js'))

    assert.ok(jsBundles.length > 0, 'expected built JS bundle')

    for (const bundle of jsBundles) {
      const code = readFileSync(join(assetsDir, bundle), 'utf8')

      assert.doesNotMatch(code, /jsxDEV/)
      assert.doesNotMatch(code, /react-stack-top-frame/)
    }
  } finally {
    rmSync(outDir, { recursive: true, force: true })
  }
})
