import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useAuth } from '../hooks/useAuth'
import AuthValuePanel from '../components/AuthValuePanel'
import { registerCopy } from '../content/marketingCopy'

export default function RegisterPage() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      await register(email, password, name)
      navigate('/dashboard')
    } catch (err) {
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-linear-to-br from-stone-100 via-orange-50 to-white px-4 py-10">
      <div className="mx-auto grid min-h-[calc(100vh-5rem)] max-w-6xl items-center gap-8 lg:grid-cols-[1.15fr_0.85fr]">
        <AuthValuePanel hero={registerCopy.hero} />

        <div className="w-full rounded-[2rem] bg-white p-8 shadow-xl ring-1 ring-gray-200 sm:p-10">
          <h2 className="text-2xl font-bold text-gray-900">註冊</h2>
          <p className="mt-2 text-sm leading-6 text-gray-600">
            先試 2 個主題包，確認你的社群題目與 CTA 節奏是否適合這套流程。
          </p>

          {error && (
            <div className="mt-6 rounded-2xl bg-red-50 p-3 text-sm text-red-700">{error}</div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">名稱</label>
              <input
                type="text"
                value={name}
                onChange={e => setName(e.target.value)}
                className="w-full rounded-2xl border border-gray-300 px-3 py-3 outline-none transition focus:border-transparent focus:ring-2 focus:ring-orange-500"
                placeholder="你的名字（選填）"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={e => setEmail(e.target.value)}
                className="w-full rounded-2xl border border-gray-300 px-3 py-3 outline-none transition focus:border-transparent focus:ring-2 focus:ring-orange-500"
                placeholder="you@example.com"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">密碼</label>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={e => setPassword(e.target.value)}
                className="w-full rounded-2xl border border-gray-300 px-3 py-3 outline-none transition focus:border-transparent focus:ring-2 focus:ring-orange-500"
                placeholder="至少 8 個字元"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-2xl bg-gray-950 py-3 font-medium text-white transition hover:bg-gray-800 disabled:opacity-50"
            >
              {submitting ? '註冊中...' : '建立帳號'}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-gray-600">
            已有帳號？{' '}
            <Link to="/login" className="font-medium text-orange-700 hover:underline">
              登入
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
