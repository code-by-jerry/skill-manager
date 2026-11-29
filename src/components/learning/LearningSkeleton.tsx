import { Skeleton } from '../ui/skeleton'

export function LearningSkeleton() {
  return (
    <div className="animate-fade" aria-busy="true" aria-label="Loading your learning board">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Skeleton className="h-2.5 w-20" />
          <Skeleton className="mt-3 h-8 w-52" />
          <Skeleton className="mt-3 h-3 w-72 max-w-full" />
        </div>
        <Skeleton className="h-[38px] w-28 rounded-xl" />
      </div>

      <div className="mt-6 space-y-2.5">
        <div className="flex gap-2">
          <Skeleton className="h-9 flex-1 rounded-xl" />
          <Skeleton className="h-9 w-28 rounded-xl" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-9 w-24 rounded-xl" />
          <Skeleton className="h-9 w-24 rounded-xl" />
          <Skeleton className="h-9 w-28 rounded-xl" />
        </div>
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-3">
        {[0, 1, 2].map((column) => (
          <div key={column} className="rounded-card border border-line bg-soft/25 p-2.5">
            <Skeleton className="h-4 w-24" />
            <div className="mt-3 space-y-2.5">
              {[0, 1].map((card) => (
                <Skeleton key={card} className="h-[118px] rounded-xl" />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
