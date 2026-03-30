export default function AuthValuePanel({ hero }) {
  return (
    <section className="rounded-[2rem] bg-linear-to-br from-gray-950 via-slate-900 to-orange-900 p-8 text-white shadow-2xl">
      <p className="text-sm font-semibold tracking-[0.22em] text-orange-200 uppercase">
        {hero.eyebrow}
      </p>
      <h1 className="mt-4 text-3xl font-semibold leading-tight sm:text-4xl">
        {hero.title}
      </h1>
      <p className="mt-4 max-w-xl text-sm leading-7 text-slate-200">
        {hero.description}
      </p>

      <div className="mt-6 flex flex-wrap gap-2 text-xs font-medium">
        {hero.channels.map((channel) => (
          <span
            key={channel}
            className="rounded-full border border-white/15 bg-white/10 px-3 py-2 text-white/90"
          >
            {channel}
          </span>
        ))}
      </div>

      <div className="mt-8 grid gap-3">
        {hero.points.map((point) => (
          <div
            key={point}
            className="rounded-2xl border border-white/10 bg-white/8 px-4 py-4 text-sm leading-6 text-slate-100"
          >
            {point}
          </div>
        ))}
      </div>
    </section>
  )
}
