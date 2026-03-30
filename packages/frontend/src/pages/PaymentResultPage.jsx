import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { useAuth } from '../hooks/useAuth'

export default function PaymentResultPage() {
  const navigate = useNavigate()
  const { refreshUser } = useAuth()
  const [searchParams] = useSearchParams()
  const [status, setStatus] = useState('checking')

  useEffect(() => {
    const tradeNo = searchParams.get('tradeNo')
    const redirectStatus = searchParams.get('status')

    if (redirectStatus === 'cancelled') {
      setStatus('cancelled')
      return
    }

    if (redirectStatus === 'failed') {
      setStatus('failed')
      return
    }

    if (redirectStatus === 'error') {
      setStatus('error')
      return
    }

    async function checkStatus() {
      try {
        const statusURL = tradeNo
          ? `/api/subscription/status?tradeNo=${encodeURIComponent(tradeNo)}`
          : '/api/subscription/status'
        const res = await fetch(statusURL, { credentials: 'include' })
        if (!res.ok) {
          setStatus('error')
          return
        }
        const data = await res.json()
        if (data.user_plan === 'paid') {
          await refreshUser()
          setStatus('success')
        } else if (data.subscription?.status === 'failed') {
          setStatus('failed')
        } else if (data.subscription?.status === 'cancelled') {
          setStatus('cancelled')
        } else {
          // 回調可能還沒到，等幾秒再查一次
          setTimeout(checkStatus, 3000)
        }
      } catch {
        setStatus('error')
      }
    }
    checkStatus()
  }, [refreshUser, searchParams])

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <div className="bg-white rounded-xl shadow-sm p-8 max-w-md w-full text-center">
        {status === 'checking' && (
          <>
            <div className="text-4xl mb-4">⏳</div>
            <h2 className="text-xl font-semibold text-gray-900 mb-2">確認付款中...</h2>
            <p className="text-sm text-gray-600">正在確認您的付款狀態，請稍候。</p>
          </>
        )}
        {status === 'success' && (
          <>
            <div className="text-4xl mb-4">✅</div>
            <h2 className="text-xl font-semibold text-green-700 mb-2">付款成功！</h2>
            <p className="text-sm text-gray-600 mb-4">您已成功升級為付費會員。</p>
            <button
              onClick={() => navigate('/dashboard')}
              className="px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 transition"
            >
              返回主頁
            </button>
          </>
        )}
        {status === 'failed' && (
          <>
            <div className="text-4xl mb-4">❌</div>
            <h2 className="text-xl font-semibold text-red-700 mb-2">付款失敗</h2>
            <p className="text-sm text-gray-600 mb-4">付款未完成，請稍後再試。</p>
            <button
              onClick={() => navigate('/dashboard')}
              className="px-4 py-2 bg-gray-600 text-white text-sm font-medium rounded-lg hover:bg-gray-700 transition"
            >
              返回主頁
            </button>
          </>
        )}
        {status === 'cancelled' && (
          <>
            <div className="text-4xl mb-4">↩️</div>
            <h2 className="text-xl font-semibold text-gray-900 mb-2">已取消付款</h2>
            <p className="text-sm text-gray-600 mb-4">您已返回方案頁，尚未開通付費會員。</p>
            <button
              onClick={() => navigate('/pricing')}
              className="px-4 py-2 bg-gray-600 text-white text-sm font-medium rounded-lg hover:bg-gray-700 transition"
            >
              返回方案頁
            </button>
          </>
        )}
        {status === 'error' && (
          <>
            <div className="text-4xl mb-4">⚠️</div>
            <h2 className="text-xl font-semibold text-amber-700 mb-2">查詢異常</h2>
            <p className="text-sm text-gray-600 mb-4">無法確認付款狀態，請返回主頁查看。</p>
            <button
              onClick={() => navigate('/dashboard')}
              className="px-4 py-2 bg-gray-600 text-white text-sm font-medium rounded-lg hover:bg-gray-700 transition"
            >
              返回主頁
            </button>
          </>
        )}
      </div>
    </div>
  )
}
