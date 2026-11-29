import { Plus } from 'lucide-react'
import { useState } from 'react'
import type { LearningItem } from '../../data/types'
import { cn } from '../../lib/cn'
import { boardColumns } from '../../lib/learning'
import { useComposer } from '../../store/composer-context'
import { useStudy } from '../../store/study-context'
import { LearningCard } from './LearningCard'

export function LearningBoard({
  items,
  skillNames,
  onEdit,
}: {
  items: LearningItem[]
  skillNames: Map<string, string>
  onEdit: (item: LearningItem) => void
}) {
  const { moveItem } = useStudy()
  const { openComposer } = useComposer()
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const [overStatus, setOverStatus] = useState<string | null>(null)
  const [announcement, setAnnouncement] = useState('')
  const [isTouchDevice] = useState(
    () => typeof window !== 'undefined' && Boolean(window.matchMedia?.('(pointer: coarse)').matches),
  )

  return (
    <>
      <div className="grid gap-3 sm:gap-4 lg:grid-cols-3">
        {boardColumns.map((column) => {
          const columnItems = items.filter((item) => item.status === column.status)
          const isOver = overStatus === column.status

          return (
            <section
              key={column.status}
              aria-label={`${column.label}, ${columnItems.length} ${
                columnItems.length === 1 ? 'item' : 'items'
              }`}
              onDragOver={(event) => {
                if (isTouchDevice) return
                event.preventDefault()
                event.dataTransfer.dropEffect = 'move'
                setOverStatus(column.status)
              }}
              onDragLeave={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget as Node)) {
                  setOverStatus(null)
                }
              }}
              onDrop={(event) => {
                if (isTouchDevice) return
                event.preventDefault()
                const itemId = event.dataTransfer.getData('text/plain')
                const item = items.find((entry) => entry.id === itemId)

                if (item && item.status !== column.status) {
                  moveItem(item.id, column.status)
                  setAnnouncement(`Moved ${item.title} to ${column.label}.`)
                }

                setDraggingId(null)
                setOverStatus(null)
              }}
              className={cn(
                'flex flex-col rounded-card border p-2.5 transition-colors duration-200',
                isOver
                  ? 'border-accent/50 bg-accent-soft/40 ring-1 ring-accent/20'
                  : 'border-line bg-soft/25',
              )}
            >
              <div className="flex items-center gap-2 px-1 pb-1">
                <span className={cn('size-1.5 rounded-full', column.dot)} aria-hidden="true" />
                <h2 className="text-[12px] font-semibold tracking-[-0.01em] text-ink">
                  {column.label}
                </h2>
                <span className="rounded-full bg-surface px-1.5 py-0.5 text-[10.5px] font-medium tabular-nums text-muted">
                  {columnItems.length}
                </span>
                <button
                  type="button"
                  onClick={() => openComposer({ status: column.status })}
                  aria-label={`Add an item to ${column.label}`}
                  className="ml-auto grid size-6 place-items-center rounded-lg text-muted transition-colors hover:bg-surface hover:text-ink"
                >
                  <Plus className="size-3.5" strokeWidth={2.2} aria-hidden="true" />
                </button>
              </div>

              <div className="mt-2 flex min-h-[120px] flex-1 flex-col gap-2.5">
                {columnItems.map((item) => (
                  <LearningCard
                    key={item.id}
                    item={item}
                    skillName={skillNames.get(item.skillId) ?? 'General'}
                    onEdit={onEdit}
                    dragging={draggingId === item.id}
                    onDragStart={isTouchDevice ? undefined : () => setDraggingId(item.id)}
                    onDragEnd={
                      isTouchDevice
                        ? undefined
                        : () => {
                            setDraggingId(null)
                            setOverStatus(null)
                          }
                    }
                  />
                ))}

                {columnItems.length === 0 ? (
                  <div
                    className={cn(
                      'flex flex-1 items-center justify-center rounded-xl border border-dashed px-4 py-6 text-center text-[11.5px] leading-relaxed transition-colors duration-200',
                      isOver
                        ? 'border-accent/50 bg-surface/60 text-ink-soft'
                        : 'border-line-strong/70 text-muted',
                    )}
                  >
                    {isOver ? `Drop it in ${column.label}` : column.empty}
                  </div>
                ) : null}
              </div>
            </section>
          )
        })}
      </div>

      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </>
  )
}
