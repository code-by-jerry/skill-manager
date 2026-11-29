import { AlertTriangle } from 'lucide-react'
import { Card } from '../ui/card'

export function FirebaseConfigError({ missingKeys }: { missingKeys: string[] }) {
  return (
    <div className="grid min-h-dvh place-items-center bg-canvas px-4 py-10">
      <Card className="w-full max-w-md p-6 sm:p-7">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-danger-soft text-danger">
            <AlertTriangle className="size-5" strokeWidth={1.9} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted">
              Configuration required
            </p>
            <h1 className="mt-1 text-[19px] font-semibold tracking-[-0.02em] text-ink">
              Firebase config is incomplete
            </h1>
          </div>
        </div>

        <p className="mt-4 text-[13px] leading-relaxed text-ink-soft">
          Daily Jam could not start Firebase because the following environment{' '}
          {missingKeys.length === 1 ? 'variable is' : 'variables are'} missing:
        </p>

        <ul className="mt-3 space-y-1.5 rounded-xl border border-line bg-canvas/70 p-3">
          {missingKeys.map((key) => (
            <li key={key} className="font-mono text-[12px] font-medium text-danger">
              {key}
            </li>
          ))}
        </ul>

        <p className="mt-4 text-[12px] leading-relaxed text-muted">
          Add {missingKeys.length === 1 ? 'this variable' : 'these variables'} to{' '}
          <code className="rounded bg-soft px-1 py-px text-[11px] text-ink-soft">.env.local</code>{' '}
          (or your hosting environment settings) and restart the dev server. See{' '}
          <code className="rounded bg-soft px-1 py-px text-[11px] text-ink-soft">.env.example</code>{' '}
          for the full list.
        </p>
      </Card>
    </div>
  )
}
