import { cn } from '../../lib/cn'
import { formatMoney } from '../../lib/money/format'

export interface BarPoint {
  label: string
  in: number
  out: number
  highlight?: boolean
}

/** Grouped in/out bars — one pair per bucket (day, week or month). */
export function InOutBars({ points, height = 148 }: { points: BarPoint[]; height?: number }) {
  const max = Math.max(1, ...points.flatMap((point) => [point.in, point.out]))

  return (
    <div>
      <div className="flex items-end gap-1.5" style={{ height }}>
        {points.map((point, index) => (
          <div
            key={`${point.label}-${index}`}
            className="flex h-full flex-1 items-end justify-center gap-[3px]"
          >
            <div
              title={`In ${formatMoney(point.in)}`}
              className={cn(
                'w-full max-w-[16px] rounded-t-[4px] transition-all duration-300',
                point.in > 0 ? 'bg-success/75' : 'bg-soft',
              )}
              style={{ height: `${Math.max((point.in / max) * 100, 2)}%` }}
            />
            <div
              title={`Out ${formatMoney(point.out)}`}
              className={cn(
                'w-full max-w-[16px] rounded-t-[4px] transition-all duration-300',
                point.out > 0 ? 'bg-danger/55' : 'bg-soft',
              )}
              style={{ height: `${Math.max((point.out / max) * 100, 2)}%` }}
            />
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-1.5">
        {points.map((point, index) => (
          <span
            key={`${point.label}-label-${index}`}
            className={cn(
              'flex-1 truncate text-center text-[9.5px]',
              point.highlight ? 'font-semibold text-ink' : 'text-muted',
            )}
          >
            {point.label}
          </span>
        ))}
      </div>
    </div>
  )
}

export function InOutLegend() {
  return (
    <div className="flex items-center gap-3 text-[10.5px] text-muted">
      <span className="inline-flex items-center gap-1.5">
        <span className="size-2 rounded-sm bg-success/75" aria-hidden="true" />
        In
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="size-2 rounded-sm bg-danger/55" aria-hidden="true" />
        Out
      </span>
    </div>
  )
}

export interface DonutSlice {
  label: string
  value: number
  color: string
}

/** A conic-gradient ring — no chart library, plays nicely with the tokens. */
export function Donut({
  slices,
  centerValue,
  centerLabel,
  size = 128,
}: {
  slices: DonutSlice[]
  centerValue: string
  centerLabel: string
  size?: number
}) {
  const total = slices.reduce((sum, slice) => sum + slice.value, 0)
  const { segments } = slices
    .filter((slice) => slice.value > 0)
    .reduce<{ cursor: number; segments: string[] }>(
      (acc, slice) => {
        const start = (acc.cursor / total) * 100
        const nextCursor = acc.cursor + slice.value
        const end = (nextCursor / total) * 100
        return {
          cursor: nextCursor,
          segments: [...acc.segments, `${slice.color} ${start}% ${end}%`],
        }
      },
      { cursor: 0, segments: [] },
    )
  const stops = segments.join(', ')

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <div
        className="absolute inset-0 rounded-full"
        style={{ background: total > 0 ? `conic-gradient(${stops})` : 'var(--soft)' }}
        role="img"
        aria-label={`${centerLabel}: ${centerValue}`}
      />
      <div className="absolute inset-[17%] grid place-items-center rounded-full bg-surface text-center">
        <div>
          <p className="text-[14px] font-semibold leading-none tracking-[-0.02em] tabular-nums">
            {centerValue}
          </p>
          <p className="mt-1 text-[9.5px] text-muted">{centerLabel}</p>
        </div>
      </div>
    </div>
  )
}
