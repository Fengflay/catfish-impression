import { useState, useEffect } from 'react'
import { useAuth } from '../hooks/useAuth'
import { useNavigate } from 'react-router'
import Paywall from '../components/Paywall'
import GenerationPackagePreview from '../components/GenerationPackagePreview'

const paymentStatusText = {
  pending: '待付款確認',
  paid: '付款完成',
  failed: '付款失敗',
  cancelled: '已取消',
}

function formatCurrency(amount) {
  return new Intl.NumberFormat('zh-TW', {
    style: 'currency',
    currency: 'TWD',
    maximumFractionDigits: 0,
  }).format(amount)
}

function formatDate(value) {
  if (!value) {
    return '--'
  }

  return new Date(value).toLocaleDateString('zh-TW')
}

export default function DashboardPage() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [upgrading, setUpgrading] = useState(false)
  const [dashboardData, setDashboardData] = useState(null)
  const [generating, setGenerating] = useState(false)
  const [generationError, setGenerationError] = useState('')
  const [latestPackage, setLatestPackage] = useState(null)
  const [showPaywall, setShowPaywall] = useState(false)
  const [form, setForm] = useState({
    topic: '',
    sourceText: '',
    tone: 'professional',
    platform: 'instagram',
  })

  const isPaid = user?.plan === 'paid'

  useEffect(() => {
    fetch('/api/user/dashboard', { credentials: 'include' })
      .then(res => res.ok ? res.json() : null)
      .then((data) => {
        setDashboardData(data)
        if (!isPaid && data?.quota?.remainingFreeGenerations === 0) {
          setShowPaywall(true)
        }
      })
      .catch(() => {})
  }, [isPaid, user?.plan])

  async function handleLogout() {
    await logout()
    navigate('/login')
  }

  async function handleUpgrade() {
    setUpgrading(true)
    try {
      const res = await fetch('/api/payment/create-order', {
        method: 'POST',
        credentials: 'include',
      })
      if (!res.ok) {
        const data = await res.json()
        alert(data.error || '建立訂單失敗')
        return
      }
      const html = await res.text()
      document.open()
      document.write(html)
      document.close()
    } catch {
      alert('付款請求失敗，請稍後再試')
    } finally {
      setUpgrading(false)
    }
  }

  function updateForm(field, value) {
    setForm((current) => ({ ...current, [field]: value }))
  }

  async function handleGenerate(event) {
    event.preventDefault()
    setGenerating(true)
    setGenerationError('')

    try {
      const response = await fetch('/api/generation-packages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({
          ...form,
          idempotencyKey: crypto.randomUUID(),
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        setDashboardData((current) => current ? { ...current, quota: data.quota ?? current.quota } : current)
        if (data.code === 'FREE_TRIAL_EXHAUSTED') {
          setShowPaywall(true)
        }
        throw new Error(data.error || '主題包生成失敗')
      }

      setLatestPackage(data.package)
      setDashboardData((current) => current ? { ...current, quota: data.quota } : current)
      setShowPaywall(false)
    } catch (error) {
      setGenerationError(error.message)
    } finally {
      setGenerating(false)
    }
  }

  const trialDaysLeft = dashboardData?.trial?.days_left ?? 0
  const quota = dashboardData?.quota
  const remainingFreeGenerations = quota?.remainingFreeGenerations ?? null
  const paymentHistory = dashboardData?.paymentHistory ?? []

  return (
    <div className="min-h-screen bg-gray-50">
      {showPaywall && <Paywall />}

      <nav className="bg-white shadow-sm">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between">
          <h1 className="text-lg font-bold text-gray-900">貓魚印象</h1>
          <div className="flex items-center gap-4">
            <span className="text-sm text-gray-600">{user?.email}</span>
            <button
              onClick={handleLogout}
              className="text-sm text-gray-500 hover:text-gray-700"
            >
              登出
            </button>
          </div>
        </div>
      </nav>

      <main className="max-w-5xl mx-auto px-4 py-8">
        <div className="grid gap-6">
          <section className="bg-white rounded-3xl shadow-sm p-6 ring-1 ring-gray-200">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
              <div className="space-y-3">
                <p className="text-sm font-semibold tracking-[0.18em] text-amber-600 uppercase">
                  繁中社群輪播包
                </p>
                <h2 className="text-3xl font-semibold text-gray-900">
                  你好，{user?.name || user?.email}
                </h2>
                <p className="max-w-2xl text-sm leading-6 text-gray-600">
                  這裡不是通用 AI 聊天框，而是把你的內容整理成可直接延伸到 IG、FB、Threads、LINE OA 的繁中社群圖卡工作流。
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-2xl bg-gray-50 p-4 ring-1 ring-gray-200">
                  <p className="text-xs text-gray-500">目前方案</p>
                  <p className={`mt-2 text-lg font-semibold ${isPaid ? 'text-green-600' : 'text-gray-900'}`}>
                    {isPaid ? '付費會員' : '免費方案'}
                  </p>
                </div>
                <div className="rounded-2xl bg-gray-50 p-4 ring-1 ring-gray-200">
                  <p className="text-xs text-gray-500">剩餘免費主題包</p>
                  <p className="mt-2 text-lg font-semibold text-gray-900">
                    {remainingFreeGenerations ?? '--'}
                  </p>
                </div>
                <div className="rounded-2xl bg-gray-50 p-4 ring-1 ring-gray-200">
                  <p className="text-xs text-gray-500">試用天數</p>
                  <p className="mt-2 text-lg font-semibold text-gray-900">
                    {isPaid ? '已升級' : `${trialDaysLeft} 天`}
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              {!isPaid && (
                <>
                  <button
                    onClick={handleUpgrade}
                    disabled={upgrading}
                    className="px-4 py-2 bg-gray-900 text-white text-sm font-medium rounded-full hover:bg-gray-800 transition disabled:opacity-50"
                  >
                    {upgrading ? '處理中...' : '升級會員'}
                  </button>
                  <button
                    onClick={() => navigate('/pricing')}
                    className="px-4 py-2 border border-gray-300 text-gray-700 text-sm font-medium rounded-full hover:bg-gray-50 transition"
                  >
                    查看方案
                  </button>
                </>
              )}

              {isPaid && dashboardData?.subscription?.expires_at && (
                <span className="inline-flex items-center rounded-full bg-green-50 px-4 py-2 text-sm font-medium text-green-700 ring-1 ring-green-200">
                  會員到期日：{new Date(dashboardData.subscription.expires_at).toLocaleDateString('zh-TW')}
                </span>
              )}
            </div>
          </section>

          <section className="bg-white rounded-3xl shadow-sm p-6 ring-1 ring-gray-200">
            <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
              <div>
                <p className="text-xs font-semibold tracking-[0.18em] text-gray-500 uppercase">
                  會員中心
                </p>
                <h3 className="text-2xl font-semibold text-gray-900">方案狀態與付款紀錄</h3>
              </div>
              <p className="text-sm text-gray-500">
                伺服器狀態為準，付款成功後這裡會自動更新。
              </p>
            </div>

            <div className="mt-6 grid gap-4 lg:grid-cols-[0.9fr_1.1fr]">
              <div className="rounded-3xl bg-gray-50 p-5 ring-1 ring-gray-200">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs text-gray-500">目前方案</p>
                    <p className={`mt-2 text-xl font-semibold ${isPaid ? 'text-green-600' : 'text-gray-900'}`}>
                      {isPaid ? '付費會員' : '免費方案'}
                    </p>
                  </div>
                  {!isPaid && (
                    <button
                      onClick={() => navigate('/pricing')}
                      className="rounded-full border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 transition hover:bg-white"
                    >
                      查看升級方案
                    </button>
                  )}
                </div>

                <dl className="mt-5 grid gap-3 text-sm text-gray-600">
                  <div className="flex items-center justify-between gap-4 rounded-2xl bg-white px-4 py-3 ring-1 ring-gray-200">
                    <dt>會員到期日</dt>
                    <dd className="font-medium text-gray-900">
                      {formatDate(dashboardData?.subscription?.expires_at)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4 rounded-2xl bg-white px-4 py-3 ring-1 ring-gray-200">
                    <dt>剩餘免費額度</dt>
                    <dd className="font-medium text-gray-900">
                      {remainingFreeGenerations ?? '--'}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4 rounded-2xl bg-white px-4 py-3 ring-1 ring-gray-200">
                    <dt>試用剩餘天數</dt>
                    <dd className="font-medium text-gray-900">
                      {isPaid ? '已升級' : `${trialDaysLeft} 天`}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="rounded-3xl bg-gray-50 p-5 ring-1 ring-gray-200">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-gray-900">付款紀錄</p>
                    <p className="mt-1 text-sm text-gray-500">最近 10 筆綠界付款狀態</p>
                  </div>
                </div>

                {paymentHistory.length === 0 ? (
                  <div className="mt-4 rounded-2xl border border-dashed border-gray-300 bg-white px-4 py-6 text-sm text-gray-500">
                    目前還沒有付款紀錄。用完免費額度後，可從升級流程完成付款並在此查看狀態。
                  </div>
                ) : (
                  <div className="mt-4 space-y-3">
                    {paymentHistory.map((payment) => (
                      <div
                        key={payment.id}
                        className="rounded-2xl bg-white px-4 py-4 ring-1 ring-gray-200"
                      >
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                          <div>
                            <p className="text-sm font-semibold text-gray-900">
                              {formatCurrency(payment.amount_twd)}
                            </p>
                            <p className="mt-1 text-xs text-gray-500">
                              訂單編號：{payment.provider_trade_no || '待綠界回填'}
                            </p>
                          </div>
                          <span className="inline-flex w-fit items-center rounded-full bg-gray-100 px-3 py-1 text-xs font-medium text-gray-700">
                            {paymentStatusText[payment.status] || payment.status}
                          </span>
                        </div>

                        <div className="mt-3 grid gap-2 text-xs text-gray-500 sm:grid-cols-2">
                          <p>建立日期：{formatDate(payment.created_at)}</p>
                          <p>付款日期：{formatDate(payment.paid_at)}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>

          <section className="bg-white rounded-3xl shadow-sm p-6 ring-1 ring-gray-200">
            <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
              <div>
                <p className="text-xs font-semibold tracking-[0.18em] text-gray-500 uppercase">
                  生成主流程
                </p>
                <h3 className="text-2xl font-semibold text-gray-900">把內容變成可發的繁中輪播包</h3>
              </div>
              {!isPaid && (
                <p className="text-sm text-gray-500">
                  免費用戶還可生成 {remainingFreeGenerations ?? 0} 次
                </p>
              )}
            </div>

            <form onSubmit={handleGenerate} className="mt-6 grid gap-4">
              <div className="grid gap-4 md:grid-cols-2">
                <label className="grid gap-2">
                  <span className="text-sm font-medium text-gray-700">主題標題</span>
                  <input
                    value={form.topic}
                    onChange={(event) => updateForm('topic', event.target.value)}
                    placeholder="例如：直播重點拆成 5 張輪播圖卡"
                    className="rounded-2xl border border-gray-200 px-4 py-3 text-sm text-gray-900 outline-none focus:border-gray-900"
                  />
                </label>

                <div className="grid gap-4 md:grid-cols-2">
                  <label className="grid gap-2">
                    <span className="text-sm font-medium text-gray-700">語氣</span>
                    <select
                      value={form.tone}
                      onChange={(event) => updateForm('tone', event.target.value)}
                      className="rounded-2xl border border-gray-200 px-4 py-3 text-sm text-gray-900 outline-none focus:border-gray-900"
                    >
                      <option value="professional">專業</option>
                      <option value="friendly">親切</option>
                      <option value="energetic">有行動感</option>
                    </select>
                  </label>

                  <label className="grid gap-2">
                    <span className="text-sm font-medium text-gray-700">主要平台</span>
                    <select
                      value={form.platform}
                      onChange={(event) => updateForm('platform', event.target.value)}
                      className="rounded-2xl border border-gray-200 px-4 py-3 text-sm text-gray-900 outline-none focus:border-gray-900"
                    >
                      <option value="instagram">Instagram</option>
                      <option value="facebook">Facebook</option>
                      <option value="threads">Threads</option>
                      <option value="line_oa">LINE OA</option>
                    </select>
                  </label>
                </div>
              </div>

              <label className="grid gap-2">
                <span className="text-sm font-medium text-gray-700">原始內容</span>
                <textarea
                  value={form.sourceText}
                  onChange={(event) => updateForm('sourceText', event.target.value)}
                  rows={7}
                  placeholder="貼上文章、直播摘要、課程筆記或你要整理成社群輪播的內容。"
                  className="rounded-3xl border border-gray-200 px-4 py-4 text-sm leading-6 text-gray-900 outline-none focus:border-gray-900"
                />
              </label>

              {generationError && (
                <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700 ring-1 ring-red-200">
                  {generationError}
                </p>
              )}

              <div className="flex flex-wrap gap-3">
                <button
                  type="submit"
                  disabled={generating || !form.sourceText.trim()}
                  className="px-5 py-3 rounded-full bg-orange-500 text-white text-sm font-medium hover:bg-orange-600 transition disabled:opacity-50"
                >
                  {generating ? '生成中...' : '生成主題包'}
                </button>
                <button
                  type="button"
                  onClick={() => setForm({ topic: '', sourceText: '', tone: 'professional', platform: 'instagram' })}
                  className="px-5 py-3 rounded-full border border-gray-300 text-sm font-medium text-gray-700 hover:bg-gray-50 transition"
                >
                  清空
                </button>
              </div>
            </form>
          </section>

          <GenerationPackagePreview packageData={latestPackage} />
        </div>
      </main>
    </div>
  )
}
