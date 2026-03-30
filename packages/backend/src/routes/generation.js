import { Hono } from 'hono'
import { authMiddleware } from '../middleware/auth.js'
import {
  FREE_TRIAL_LIMIT,
  buildCarouselPackage,
  buildQuotaSummary,
  getFreeTrialUsage,
} from '../lib/generation.js'

const generation = new Hono()

function logGenerationEvent(event, payload = {}) {
  console.log(JSON.stringify({
    scope: 'generation',
    event,
    ...payload,
  }))
}

generation.post('/', authMiddleware(), async (c) => {
  const user = c.get('user')
  const body = await c.req.json()
  const sourceText = String(body.sourceText ?? '').trim()
  const idempotencyKey = String(body.idempotencyKey ?? '').trim()
  const topic = String(body.topic ?? '').trim()
  const tone = String(body.tone ?? 'professional').trim() || 'professional'
  const platform = String(body.platform ?? 'instagram').trim() || 'instagram'
  const brandName = String(body.brandName ?? '').trim()

  if (!sourceText || !idempotencyKey) {
    return c.json({ error: 'sourceText 與 idempotencyKey 為必填' }, 400)
  }

  const existingPackage = await c.env.DB.prepare(
    'SELECT id, package_json, created_at FROM generation_packages WHERE user_id = ? AND idempotency_key = ?'
  ).bind(user.id, idempotencyKey).first()

  const freeTrialUsed = await getFreeTrialUsage(c.env.DB, user.id)
  const currentQuota = buildQuotaSummary(user, freeTrialUsed)

  if (existingPackage) {
    return c.json({
      idempotent: true,
      package: JSON.parse(existingPackage.package_json),
      quota: currentQuota,
    })
  }

  if (user.plan === 'free' && freeTrialUsed >= FREE_TRIAL_LIMIT) {
    logGenerationEvent('quota_exhausted', {
      userId: user.id,
      idempotencyKey,
      freeTrialUsed,
    })
    return c.json({
      error: '免費試用額度已用盡',
      code: 'FREE_TRIAL_EXHAUSTED',
      quota: currentQuota,
      paywall: {
        required: true,
      },
    }, 403)
  }

  const packageId = crypto.randomUUID()
  const generatedPackage = buildCarouselPackage({
    id: packageId,
    topic,
    sourceText,
    tone,
    platform,
    brandName,
    watermark: user.plan === 'free',
  })

  await c.env.DB.prepare(
    `INSERT INTO generation_packages
       (id, user_id, idempotency_key, topic, source_text, tone, platform, package_json, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'completed')`
  ).bind(
    packageId,
    user.id,
    idempotencyKey,
    topic || generatedPackage.title,
    sourceText,
    tone,
    platform,
    JSON.stringify(generatedPackage),
  ).run()

  await c.env.DB.prepare(
    'INSERT INTO quota_usage_records (id, user_id, generation_package_id, quota_type, units) VALUES (?, ?, ?, ?, 1)'
  ).bind(
    crypto.randomUUID(),
    user.id,
    packageId,
    user.plan === 'free' ? 'free_trial' : 'paid_plan',
  ).run()

  const nextQuota = buildQuotaSummary(
    user,
    user.plan === 'free' ? freeTrialUsed + 1 : freeTrialUsed,
  )

  logGenerationEvent('package_generated', {
    userId: user.id,
    packageId,
    idempotencyKey,
    quotaType: user.plan === 'free' ? 'free_trial' : 'paid_plan',
  })

  return c.json({
    idempotent: false,
    package: generatedPackage,
    quota: nextQuota,
  }, 201)
})

export default generation
