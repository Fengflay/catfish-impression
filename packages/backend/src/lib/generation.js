export const FREE_TRIAL_LIMIT = 2

const PLATFORM_LABELS = {
  instagram: 'Instagram',
  facebook: 'Facebook',
  threads: 'Threads',
  line_oa: 'LINE OA',
}

const TONE_LABELS = {
  professional: '專業',
  friendly: '親切',
  energetic: '有行動感',
}

function sanitizeText(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim()
}

function splitIntoSegments(sourceText) {
  const cleaned = String(sourceText ?? '')
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .flatMap((line) => line.split(/[。！？!?]/))
    .map((segment) => sanitizeText(segment))
    .filter(Boolean)

  if (cleaned.length > 0) {
    return cleaned
  }

  return ['先整理內容主軸', '再拆出可吸收的重點', '最後加上明確 CTA']
}

function createHeadline(topic, fallback) {
  const normalized = sanitizeText(topic)
  if (normalized) {
    return normalized.slice(0, 24)
  }
  return fallback
}

export function buildCarouselPackage({
  id,
  topic,
  sourceText,
  tone = 'professional',
  platform = 'instagram',
  brandName = '',
  watermark = false,
}) {
  const segments = splitIntoSegments(sourceText)
  const platformLabel = PLATFORM_LABELS[platform] ?? 'Instagram'
  const toneLabel = TONE_LABELS[tone] ?? '專業'
  const title = createHeadline(topic, segments[0])
  const bodySegments = segments.slice(0, 4)

  const cards = [
    {
      id: `${id}-cover`,
      type: 'cover',
      headline: brandName ? `${brandName} 社群重點包` : title,
      supportingText: `為 ${platformLabel} 準備的繁中 ${toneLabel} 輪播封面`,
    },
    ...bodySegments.map((segment, index) => ({
      id: `${id}-body-${index + 1}`,
      type: 'body',
      headline: `重點 ${index + 1}`,
      supportingText: segment,
    })),
    {
      id: `${id}-cta`,
      type: 'cta',
      headline: '下一步 CTA',
      supportingText: `把以上重點整理成 ${platformLabel} 貼文，並加入品牌觀點與實際案例。`,
    },
  ]

  return {
    id,
    title,
    platform,
    tone,
    channels: ['IG', 'FB', 'Threads', 'LINE OA'],
    watermark,
    cards,
    ctaSuggestions: [
      '私訊我索取完整範本',
      '留言關鍵字，拿到可直接套用的版本',
      '把這組輪播改成你的品牌語氣後立即發佈',
    ],
  }
}

export async function getFreeTrialUsage(db, userId) {
  const result = await db.prepare(
    "SELECT COUNT(*) AS used FROM quota_usage_records WHERE user_id = ? AND quota_type = 'free_trial'"
  ).bind(userId).first()

  return Number(result?.used ?? 0)
}

export function buildQuotaSummary(user, freeTrialUsed) {
  const remaining = user.plan === 'free'
    ? Math.max(0, FREE_TRIAL_LIMIT - freeTrialUsed)
    : null

  return {
    plan: user.plan,
    freeTrialLimit: FREE_TRIAL_LIMIT,
    freeTrialUsed,
    remainingFreeGenerations: remaining,
  }
}
