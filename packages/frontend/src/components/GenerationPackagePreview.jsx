export default function GenerationPackagePreview({ packageData }) {
  if (!packageData) {
    return null
  }

  return (
    <section className="bg-white rounded-3xl shadow-sm ring-1 ring-gray-200 p-6 space-y-6">
      <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-[0.18em] text-amber-600 uppercase">
            最新主題包
          </p>
          <h3 className="text-2xl font-semibold text-gray-900">{packageData.title}</h3>
          <p className="text-sm text-gray-500">
            {packageData.channels.join(' / ')} 可直接延伸發佈
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs font-medium text-gray-600">
          <span className="rounded-full bg-gray-100 px-3 py-1">{packageData.platform}</span>
          <span className="rounded-full bg-gray-100 px-3 py-1">{packageData.tone}</span>
          {packageData.watermark && (
            <span className="rounded-full bg-amber-100 px-3 py-1 text-amber-700">免費版含浮水印</span>
          )}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {packageData.cards.map((card) => (
          <article
            key={card.id}
            className={`rounded-2xl p-5 ${
              card.type === 'cover'
                ? 'bg-linear-to-br from-orange-100 via-amber-50 to-white ring-1 ring-orange-200'
                : card.type === 'cta'
                  ? 'bg-gray-900 text-white'
                  : 'bg-gray-50 ring-1 ring-gray-200'
            }`}
          >
            <p className="text-xs font-semibold tracking-[0.18em] uppercase opacity-70">
              {card.type === 'cover' ? '封面' : card.type === 'cta' ? 'CTA' : '內頁'}
            </p>
            <h4 className="mt-3 text-lg font-semibold">{card.headline}</h4>
            <p className="mt-2 text-sm leading-6 opacity-80">{card.supportingText}</p>
          </article>
        ))}
      </div>

      <div className="rounded-2xl bg-gray-50 p-5 ring-1 ring-gray-200">
        <p className="text-sm font-semibold text-gray-900">CTA 建議</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {packageData.ctaSuggestions.map((suggestion) => (
            <span
              key={suggestion}
              className="rounded-full bg-white px-3 py-2 text-sm text-gray-700 ring-1 ring-gray-200"
            >
              {suggestion}
            </span>
          ))}
        </div>
      </div>
    </section>
  )
}
