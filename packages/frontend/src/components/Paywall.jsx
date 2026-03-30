import { useNavigate } from 'react-router'

export default function Paywall() {
  const navigate = useNavigate()

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="bg-white rounded-xl shadow-lg max-w-md mx-4 p-6 text-center">
        <div className="text-4xl mb-4">&#128274;</div>
        <h3 className="text-xl font-bold text-gray-900">免費主題包額度已用盡</h3>
        <p className="mt-2 text-sm text-gray-600">
          你已完成 2 次免費主題包生成。升級後即可繼續產出繁中社群輪播包。
        </p>
        <div className="mt-6 flex flex-col gap-3">
          <button
            onClick={() => navigate('/pricing')}
            className="w-full py-2 px-4 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 transition"
          >
            查看方案
          </button>
          <button
            onClick={() => navigate('/dashboard')}
            className="w-full py-2 px-4 border border-gray-300 text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50 transition"
          >
            返回 Dashboard
          </button>
        </div>
      </div>
    </div>
  )
}
