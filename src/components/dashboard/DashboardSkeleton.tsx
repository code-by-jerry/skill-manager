import { Card } from '../ui/card'
import { Skeleton } from '../ui/skeleton'

export function DashboardSkeleton() {
  return (
    <div aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading your dashboard…</span>

      <div className="flex items-start justify-between gap-4">
        <div className="w-full space-y-3">
          <Skeleton className="h-3 w-32" />
          <Skeleton className="h-9 w-[min(340px,80%)] rounded-xl" />
          <Skeleton className="h-3 w-[min(420px,90%)]" />
        </div>
        <Skeleton className="hidden h-8 w-28 shrink-0 rounded-full sm:block" />
      </div>

      <div className="mt-8 space-y-4 sm:mt-10 sm:space-y-5">
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {[0, 1, 2, 3].map((index) => (
            <Card key={index} className="p-4 sm:p-5">
              <div className="flex items-start justify-between">
                <Skeleton className="h-3 w-24" />
                <Skeleton className="size-7 rounded-lg" />
              </div>
              <Skeleton className="mt-4 h-7 w-16" />
              <Skeleton className="mt-2.5 h-2.5 w-28" />
            </Card>
          ))}
        </div>

        <div className="grid gap-4 sm:gap-5 lg:grid-cols-3">
          <Card className="p-5 lg:col-span-2">
            <Skeleton className="h-4 w-32" />
            <div className="mt-7 space-y-4">
              {[0, 1, 2, 3, 4].map((index) => (
                <div key={index} className="flex items-center gap-3">
                  <Skeleton className="size-5 rounded-md" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-3 w-[70%]" />
                    <Skeleton className="h-2.5 w-24" />
                  </div>
                </div>
              ))}
            </div>
          </Card>
          <Card className="p-5">
            <Skeleton className="h-4 w-24" />
            <div className="mt-8 flex h-[136px] items-end gap-2">
              {[46, 72, 38, 84, 58, 22, 18].map((height, index) => (
                <Skeleton key={index} className="w-full rounded-t-md" style={{ height: `${height}%` }} />
              ))}
            </div>
            <div className="mt-3 flex gap-2">
              {[0, 1, 2, 3, 4, 5, 6].map((index) => (
                <Skeleton key={index} className="h-2 flex-1" />
              ))}
            </div>
          </Card>
        </div>

        <Card className="p-5">
          <Skeleton className="h-4 w-36" />
          <div className="mt-6 flex gap-[3px]">
            {Array.from({ length: 12 }).map((_, weekIndex) => (
              <div key={weekIndex} className="flex flex-col gap-[3px]">
                {Array.from({ length: 7 }).map((__, dayIndex) => (
                  <Skeleton key={dayIndex} className="size-[13px] rounded-[3.5px]" />
                ))}
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  )
}
