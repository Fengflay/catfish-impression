import { useState } from 'react'
import { useAuth } from '../hooks/useAuth'
import { useNavigate } from 'react-router'
import { pricingCopy } from '../content/marketingCopy'

export default function PricingPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [upgrading, setUpgrading] = useState(false)

  const isPaid = user?.plan === 'paid'

  async function handleUpgrade() {
    if (!user) {
      navigate('/register')
      return
    }
    setUpgrading(true)
    try {
      const form = document.createElement('form')
      form.method = 'POST'
      form.action = '/api/payment/create-order'
      document.body.append(form)
      form.submit()
    } catch {
      alert('付款請求失敗，請稍後再試')
    } finally {
      setUpgrading(false)
    }
  }

  return (
    <div className="min-h-screen bg-stone-100">
      <nav className="bg-white shadow-sm">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between">
          <h1 className="text-lg font-bold text-gray-900">貓魚印象</h1>
          <button
            onClick={() => navigate(user ? '/dashboard' : '/login')}
            className="text-sm text-gray-500 hover:text-gray-700"
          >
            {user ? '返回工作台' : '會員登入'}
          </button>
        </div>
      </nav>

      <main className="max-w-5xl mx-auto px-4 py-12">
        <div className="rounded-[2rem] bg-linear-to-br from-gray-950 via-slate-900 to-orange-900 px-8 py-10 text-white shadow-xl">
          <p className="text-sm font-semibold tracking-[0.22em] text-orange-200 uppercase">
            {pricingCopy.hero.eyebrow}
          </p>
          <h2 className="mt-4 max-w-3xl text-4xl font-semibold leading-tight">
            {pricingCopy.hero.title}
          </h2>
          <p className="mt-4 max-w-3xl text-sm leading-7 text-slate-200">
            {pricingCopy.hero.description}
          </p>

          <div className="mt-6 flex flex-wrap gap-2 text-xs font-medium">
            {pricingCopy.hero.channels.map((channel) => (
              <span
                key={channel}
                className="rounded-full border border-white/15 bg-white/10 px-3 py-2 text-white/90"
              >
                {channel}
              </span>
            ))}
          </div>

          <div className="mt-8 grid gap-3 lg:grid-cols-3">
            {pricingCopy.hero.proofPoints.map((point) => (
              <div
                key={point}
                className="rounded-2xl border border-white/10 bg-white/8 px-4 py-4 text-sm leading-6 text-slate-100"
              >
                {point}
              </div>
            ))}
          </div>
        </div>

        <div className="mt-10 grid gap-8 md:grid-cols-2">
          <div className="rounded-[2rem] bg-white p-7 shadow-sm ring-1 ring-gray-200">
            <h3 className="text-lg font-semibold text-gray-900">{pricingCopy.freePlan.name}</h3>
            <div className="mt-4">
              <span className="text-3xl font-bold text-gray-900">{pricingCopy.freePlan.price}</span>
              <span className="ml-1 text-gray-500">{pricingCopy.freePlan.cadence}</span>
            </div>
            <p className="mt-4 text-sm leading-6 text-gray-600">{pricingCopy.freePlan.summary}</p>
            <ul className="mt-6 space-y-3 text-sm text-gray-600">
              {pricingCopy.freePlan.features.map((feature, index) => (
                <li key={feature} className="flex items-start gap-2">
                  <span className={`mt-0.5 ${index < 2 ? 'text-green-500' : 'text-gray-300'}`}>
                    {index < 2 ? '\u2713' : '\u2717'}
                  </span>
                  <span className={index < 2 ? '' : 'text-gray-400'}>{feature}</span>
                </li>
              ))}
            </ul>
            <div className="mt-6">
              {user ? (
                <span className="block text-center text-sm text-gray-400">目前方案</span>
              ) : (
                <button
                  onClick={() => navigate('/register')}
                  className="w-full rounded-2xl border border-gray-300 px-4 py-3 text-sm font-medium text-gray-700 transition hover:bg-gray-50"
                >
                  {pricingCopy.freePlan.cta}
                </button>
              )}
            </div>
          </div>

          <div className="relative rounded-[2rem] bg-white p-7 shadow-sm ring-2 ring-orange-500">
            <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-orange-500 px-3 py-1 text-xs font-medium text-white">
              {pricingCopy.paidPlan.badge}
            </span>
            <h3 className="text-lg font-semibold text-gray-900">{pricingCopy.paidPlan.name}</h3>
            <div className="mt-4">
              <span className="text-3xl font-bold text-gray-900">{pricingCopy.paidPlan.price.split('/')[0]}</span>
              <span className="ml-1 text-gray-500">/月</span>
            </div>
            <p className="mt-4 text-sm leading-6 text-gray-600">{pricingCopy.paidPlan.summary}</p>
            <ul className="mt-6 space-y-3 text-sm text-gray-600">
              {pricingCopy.paidPlan.features.map((feature) => (
                <li key={feature} className="flex items-start gap-2">
                  <span className="mt-0.5 text-green-500">&#10003;</span>
                  {feature}
                </li>
              ))}
            </ul>
            <p className="mt-5 rounded-2xl bg-orange-50 px-4 py-3 text-sm leading-6 text-orange-900 ring-1 ring-orange-200">
              {pricingCopy.paidPlan.note}
            </p>
            <div className="mt-6">
              {isPaid ? (
                <span className="block text-center text-sm text-green-600 font-medium">已訂閱</span>
              ) : (
                <button
                  onClick={handleUpgrade}
                  disabled={upgrading}
                  className="w-full rounded-2xl bg-gray-950 px-4 py-3 text-sm font-medium text-white transition hover:bg-gray-800 disabled:opacity-50"
                >
                  {upgrading ? '處理中...' : pricingCopy.paidPlan.cta}
                </button>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
