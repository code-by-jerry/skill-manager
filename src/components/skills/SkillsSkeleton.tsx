import { Skeleton } from '../ui/skeleton'

export function SkillsSkeleton() {
  return (
    <div className="animate-fade">
      <Skeleton className="h-3 w-24" />
      <Skeleton className="mt-3 h-8 w-40" />
      <Skeleton className="mt-3 h-3 w-72" />

      <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }).map((_, index) => (
          <div
            key={index}
            className="rounded-card border border-line bg-surface p-5 shadow-card"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex-1">
                <Skeleton className="h-4 w-28" />
                <Skeleton className="mt-2.5 h-4 w-16 rounded-full" />
              </div>
              <Skeleton className="size-14 rounded-full" />
            </div>
            <Skeleton className="mt-4 h-3 w-full" />
            <Skeleton className="mt-1.5 h-3 w-2/3" />
            <div className="mt-4 grid grid-cols-3 gap-2 border-t border-line/70 pt-3">
              {Array.from({ length: 3 }).map((__, cell) => (
                <div key={cell}>
                  <Skeleton className="h-2.5 w-12" />
                  <Skeleton className="mt-1.5 h-3.5 w-8" />
                </div>
              ))}
            </div>
            <Skeleton className="mt-3 h-3 w-24" />
          </div>
        ))}
      </div>
    </div>
  )
}
