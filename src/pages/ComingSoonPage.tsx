import { LayoutDashboard } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { Link } from 'react-router-dom'

export function ComingSoonPage({
  title,
  description,
  icon: Icon,
  points,
}: {
  title: string
  description: string
  icon: LucideIcon
  points: string[]
}) {
  return (
    <section className="animate-rise mx-auto max-w-lg py-10 text-center sm:py-16">
      <span className="mx-auto grid size-12 place-items-center rounded-2xl border border-line bg-surface text-accent shadow-card">
        <Icon className="size-5" strokeWidth={1.8} aria-hidden="true" />
      </span>
      <p className="mt-4 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted">
        Next up in this build
      </p>
      <h1 className="mt-2 text-[26px] font-semibold tracking-[-0.03em] sm:text-[30px]">{title}</h1>
      <p className="mx-auto mt-2.5 max-w-md text-[13.5px] leading-relaxed text-ink-soft">
        {description}
      </p>

      <ul className="mx-auto mt-6 max-w-sm space-y-2 rounded-card border border-line bg-surface p-4 text-left shadow-card">
        {points.map((point) => (
          <li key={point} className="flex items-start gap-2.5 text-[12.5px] leading-relaxed text-ink-soft">
            <span className="mt-[7px] size-1.5 shrink-0 rounded-full bg-accent" aria-hidden="true" />
            {point}
          </li>
        ))}
      </ul>

      <Link
        to="/"
        className="mt-6 inline-flex items-center gap-2 rounded-xl border border-line bg-surface px-4 py-2 text-[13px] font-medium text-ink shadow-card transition-colors duration-200 hover:bg-soft"
      >
        <LayoutDashboard className="size-3.5" strokeWidth={1.9} aria-hidden="true" />
        Back to dashboard
      </Link>
    </section>
  )
}
