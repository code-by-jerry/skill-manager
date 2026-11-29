import { Info } from 'lucide-react'
import { Card } from '../ui/card'
import { Skeleton } from '../ui/skeleton'

export function MoneyPageSkeleton() {
  return (
    <div className="animate-fade">
      <Skeleton className="h-3 w-20" />
      <Skeleton className="mt-3 h-8 w-44" />
      <Skeleton className="mt-3 h-3 w-64" />

      <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} className="h-[92px] rounded-card" />
        ))}
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Skeleton className="h-64 rounded-card lg:col-span-2" />
        <Skeleton className="h-64 rounded-card" />
      </div>
      <Skeleton className="mt-4 h-72 rounded-card" />
    </div>
  )
}

export function MoneyError({ onRetry }: { onRetry: () => void }) {
  return (
    <Card className="mx-auto mt-8 max-w-md p-8 text-center sm:mt-16">
      <span className="mx-auto grid size-11 place-items-center rounded-2xl bg-danger-soft text-danger">
        <Info className="size-5" strokeWidth={1.9} aria-hidden="true" />
      </span>
      <h2 className="mt-4 text-[16px] font-semibold tracking-[-0.01em]">Your book didn&apos;t open</h2>
      <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">
        The local store stayed quiet. Your entries are still in the browser — try once more.
      </p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-5 inline-flex h-9 items-center justify-center rounded-xl bg-accent px-4 text-[13px] font-medium text-white transition-colors duration-200 hover:bg-accent-hover dark:text-[#15132e]"
      >
        Try again
      </button>
    </Card>
  )
}
