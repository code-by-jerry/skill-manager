import { ChevronDown, Link2, SlidersHorizontal, X } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import type {
  ItemStatus,
  LearningItem,
  LearningItemDraft,
  Priority,
  Skill,
} from '../../data/types'
import { cn } from '../../lib/cn'
import { itemTypeMeta, statusMeta } from '../../lib/item-meta'
import { detectSource, type DetectedSource } from '../../lib/source'
import { useDialogFocus } from '../../lib/useDialogFocus'
import { ModalPortal } from '../ui/modal-portal'
import { useComposer } from '../../store/composer-context'
import { useStudy } from '../../store/study-context'
import { Checkbox } from '../ui/checkbox'

const fieldClass =
  'mt-1.5 w-full rounded-xl border border-line bg-canvas/60 px-3 py-2 text-[16px] sm:text-[12.5px] text-ink transition-colors duration-200 focus:border-accent focus:bg-surface'

const priorities: Priority[] = ['low', 'medium', 'high']
const statuses: ItemStatus[] = ['up-next', 'in-progress', 'completed', 'archived']

function Field({
  label,
  htmlFor,
  children,
}: {
  label: string
  htmlFor: string
  children: ReactNode
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="block text-[11.5px] font-medium text-ink-soft">
        {label}
      </label>
      {children}
    </div>
  )
}

function buildInitialDraft(
  editing: LearningItem | null,
  skills: Skill[],
  defaultStatus: ItemStatus,
  prefillTitle: string | null,
  prefillSourceUrl: string | null,
): LearningItemDraft {
  const defaultSkillId = skills[0]?.id ?? ''
  if (editing) {
    return {
      title: editing.title,
      type: editing.type,
      skillId: editing.skillId || defaultSkillId,
      status: editing.status,
      priority: editing.priority,
      estimatedMinutes: editing.estimatedMinutes,
      dueDate: editing.dueDate,
      sourceUrl: editing.sourceUrl ?? '',
      notes: editing.notes ?? '',
      bookmarkNote: editing.bookmarkNote ?? '',
      freeResource: editing.freeResource,
    }
  }

  const url = prefillSourceUrl ?? ''
  const found = detectSource(url)
  return {
    title: prefillTitle ?? '',
    type: found?.type ?? 'course',
    skillId: defaultSkillId,
    status: defaultStatus,
    priority: 'medium',
    estimatedMinutes: 30,
    dueDate: null,
    sourceUrl: url,
    notes: '',
    bookmarkNote: '',
    freeResource: false,
  }
}

function ItemComposerPanel({
  editing,
  skills,
}: {
  editing: LearningItem | null
  skills: Skill[]
}) {
  const { defaultStatus, prefillTitle, prefillSourceUrl, closeComposer, notify } = useComposer()
  const { saveItem } = useStudy()

  const [draft, setDraft] = useState<LearningItemDraft>(() =>
    buildInitialDraft(editing, skills, defaultStatus, prefillTitle, prefillSourceUrl),
  )
  const [expanded, setExpanded] = useState(() => Boolean(editing) || Boolean(prefillSourceUrl))
  const [detected, setDetected] = useState<DetectedSource | null>(() =>
    detectSource(editing?.sourceUrl ?? prefillSourceUrl ?? ''),
  )
  const [error, setError] = useState('')
  const titleRef = useRef<HTMLInputElement>(null)
  const formRef = useRef<HTMLFormElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)

  useDialogFocus(panelRef, true, closeComposer)

  useEffect(() => {
    const focusTimer = window.setTimeout(() => titleRef.current?.focus(), 80)
    return () => window.clearTimeout(focusTimer)
  }, [])

  const patch = (values: Partial<LearningItemDraft>) =>
    setDraft((current) => ({ ...current, ...values }))

  const skillName = skills.find((skill) => skill.id === draft.skillId)?.name ?? 'No skill'
  const summary = `${itemTypeMeta[draft.type].label} · ${skillName} · ${draft.priority} priority${
    draft.freeResource ? ' · free' : ''
  }`

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()

    if (!draft.title.trim()) {
      setError('A title is all it needs. Even three words are enough.')
      titleRef.current?.focus()
      return
    }

    saveItem(
      { ...draft, estimatedMinutes: Math.max(5, Math.round(draft.estimatedMinutes)) },
      editing?.id,
    )
    notify(editing ? 'Changes saved.' : `Added to ${statusMeta[draft.status].label.toLowerCase()}.`)
    closeComposer()
  }

  return (
    <ModalPortal>
      <div
        className="fixed inset-0 z-50 flex items-end justify-center sm:items-stretch sm:justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="composer-title"
    >
      <button
        type="button"
        aria-label="Close without saving"
        tabIndex={-1}
        onClick={closeComposer}
        className="animate-fade absolute inset-0 cursor-default bg-ink/20 backdrop-blur-[2px]"
      />

      <div
        ref={panelRef}
        tabIndex={-1}
        onKeyDown={(event) => {
          if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
            event.preventDefault()
            formRef.current?.requestSubmit()
          }
        }}
        className="animate-sheet-up sm:animate-slide-in relative flex max-h-[92dvh] w-full flex-col rounded-t-[22px] border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] shadow-lift sm:h-full sm:max-h-none sm:max-w-[440px] sm:rounded-none sm:border-l sm:border-t-0 sm:pb-0"
      >
        <div
          aria-hidden="true"
          className="mx-auto mt-2.5 h-1 w-9 shrink-0 rounded-full bg-line-strong sm:hidden"
        />
        <header className="flex items-start justify-between gap-4 border-b border-line/70 px-5 py-4">
          <div className="min-w-0">
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-muted">
              {editing ? 'Edit item' : 'New item'}
            </p>
            <h2 id="composer-title" className="mt-1 text-[17px] font-semibold tracking-[-0.02em]">
              {editing ? 'Tweak the details' : 'What are you learning?'}
            </h2>
          </div>
          <button
            type="button"
            onClick={closeComposer}
            aria-label="Close"
            className="grid size-8 shrink-0 place-items-center rounded-xl text-muted transition-colors hover:bg-soft hover:text-ink"
          >
            <X className="size-4" strokeWidth={2} aria-hidden="true" />
          </button>
        </header>

        <form ref={formRef} onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 overflow-y-auto px-5 py-4">
            <Field label="Title" htmlFor="item-title">
              <input
                id="item-title"
                ref={titleRef}
                value={draft.title}
                onChange={(event) => {
                  setError('')
                  patch({ title: event.target.value })
                }}
                placeholder="e.g. CS50P — Regular expressions"
                autoComplete="off"
                className="mt-1.5 w-full rounded-xl border border-line bg-canvas/60 px-3 py-2.5 text-[16px] sm:text-[14px] font-medium text-ink transition-colors duration-200 placeholder:font-normal placeholder:text-muted/70 focus:border-accent focus:bg-surface"
              />
            </Field>
            <p className="mt-2 text-[11.5px] leading-relaxed text-muted">
              {editing
                ? 'Everything here is editable — nothing is locked in.'
                : 'Title is enough. The rest can wait until you care about it.'}
            </p>

            <button
              type="button"
              onClick={() => setExpanded((current) => !current)}
              aria-expanded={expanded}
              aria-controls="composer-details"
              className="mt-4 flex w-full items-center justify-between gap-3 rounded-xl border border-line bg-canvas/40 px-3 py-2.5 text-left transition-colors duration-200 hover:bg-soft/60"
            >
              <span className="inline-flex min-w-0 items-center gap-2 text-[12px] font-medium text-ink-soft">
                <SlidersHorizontal className="size-3.5 shrink-0" strokeWidth={1.9} aria-hidden="true" />
                <span className="truncate">{expanded ? 'Details' : summary}</span>
              </span>
              <ChevronDown
                className={cn(
                  'size-3.5 shrink-0 text-muted transition-transform duration-200',
                  expanded && 'rotate-180',
                )}
                strokeWidth={2}
                aria-hidden="true"
              />
            </button>

            {expanded ? (
              <div id="composer-details" className="animate-fade mt-3.5 space-y-3.5">
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Type" htmlFor="item-type">
                    <select
                      id="item-type"
                      value={draft.type}
                      onChange={(event) => patch({ type: event.target.value as LearningItemDraft['type'] })}
                      className={fieldClass}
                    >
                      {Object.entries(itemTypeMeta).map(([value, meta]) => (
                        <option key={value} value={value}>
                          {meta.label}
                        </option>
                      ))}
                    </select>
                  </Field>

                  <Field label="Skill" htmlFor="item-skill">
                    <select
                      id="item-skill"
                      value={draft.skillId}
                      onChange={(event) => patch({ skillId: event.target.value })}
                      className={fieldClass}
                    >
                      {skills.map((skill) => (
                        <option key={skill.id} value={skill.id}>
                          {skill.name}
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <Field label="Column" htmlFor="item-status">
                    <select
                      id="item-status"
                      value={draft.status}
                      onChange={(event) => patch({ status: event.target.value as ItemStatus })}
                      className={fieldClass}
                    >
                      {statuses.map((status) => (
                        <option key={status} value={status}>
                          {statusMeta[status].label}
                        </option>
                      ))}
                    </select>
                  </Field>

                  <Field label="Estimate (minutes)" htmlFor="item-estimate">
                    <input
                      id="item-estimate"
                      type="number"
                      min={5}
                      max={600}
                      step={5}
                      value={draft.estimatedMinutes}
                      onChange={(event) =>
                        patch({
                          estimatedMinutes: Math.min(
                            600,
                            Math.max(5, Number(event.target.value) || 5),
                          ),
                        })
                      }
                      className={fieldClass}
                    />
                  </Field>
                </div>

                <div>
                  <span className="block text-[11.5px] font-medium text-ink-soft">Priority</span>
                  <div className="mt-1.5 grid grid-cols-3 gap-1 rounded-xl border border-line bg-canvas/50 p-1">
                    {priorities.map((priority) => (
                      <button
                        key={priority}
                        type="button"
                        aria-pressed={draft.priority === priority}
                        onClick={() => patch({ priority })}
                        className={cn(
                          'h-7 rounded-lg text-[11.5px] font-medium capitalize transition-colors duration-200',
                          draft.priority === priority
                            ? 'bg-surface text-ink shadow-card'
                            : 'text-muted hover:text-ink',
                        )}
                      >
                        {priority}
                      </button>
                    ))}
                  </div>
                </div>

                <Field label="Due date" htmlFor="item-due">
                  <input
                    id="item-due"
                    type="date"
                    value={draft.dueDate ?? ''}
                    onChange={(event) => patch({ dueDate: event.target.value || null })}
                    className={fieldClass}
                  />
                </Field>

                <Field label="Source link" htmlFor="item-source">
                  <input
                    id="item-source"
                    type="url"
                    value={draft.sourceUrl}
                    onChange={(event) => {
                      const value = event.target.value
                      const found = detectSource(value)
                      setDetected(found)
                      patch(found?.type ? { sourceUrl: value, type: found.type } : { sourceUrl: value })
                    }}
                    placeholder="Paste a link — the type picks itself"
                    className={fieldClass}
                  />
                </Field>

                {detected ? (
                  <p className="flex items-start gap-1.5 text-[10.5px] leading-relaxed text-muted">
                    <Link2
                      className="mt-px size-3 shrink-0"
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                    <span>
                      Detected {detected.label}
                      {detected.type
                        ? ` — type set to ${itemTypeMeta[detected.type].label}. Change it above if that's wrong.`
                        : '. Pick the type that fits.'}
                    </span>
                  </p>
                ) : null}

                <div className="flex items-start gap-2.5 rounded-xl border border-line bg-canvas/40 px-3 py-2.5">
                  <Checkbox
                    checked={draft.freeResource}
                    onChange={() => patch({ freeResource: !draft.freeResource })}
                    label="Free resource"
                  />
                  <div className="min-w-0">
                    <p className="text-[12px] font-medium text-ink">Free resource</p>
                    <p className="mt-0.5 text-[10.5px] leading-relaxed text-muted">
                      No paywall or subscription — open it any time.
                    </p>
                  </div>
                </div>

                <Field label="Bookmark note (optional)" htmlFor="item-bookmark-note">
                  <input
                    id="item-bookmark-note"
                    value={draft.bookmarkNote ?? ''}
                    onChange={(event) => patch({ bookmarkNote: event.target.value })}
                    placeholder="Why you saved this — shown on your Bookmarks page"
                    className={fieldClass}
                  />
                </Field>

                <Field label="Notes" htmlFor="item-notes">
                  <textarea
                    id="item-notes"
                    rows={3}
                    value={draft.notes}
                    onChange={(event) => patch({ notes: event.target.value })}
                    placeholder="Anything worth remembering for later."
                    className={cn(fieldClass, 'resize-none leading-relaxed')}
                  />
                </Field>
              </div>
            ) : null}
          </div>

          <footer className="border-t border-line/70 bg-surface px-5 py-3.5">
            {error ? (
              <p role="alert" className="mb-2 text-[11.5px] font-medium text-danger">
                {error}
              </p>
            ) : null}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={closeComposer}
                className="h-9 rounded-xl border border-line px-3.5 text-[12.5px] font-medium text-ink-soft transition-colors hover:bg-soft hover:text-ink"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!draft.title.trim()}
                className="ml-auto h-9 rounded-xl bg-accent px-4 text-[12.5px] font-semibold text-white transition-all duration-200 hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40 dark:text-canvas"
              >
                {editing ? 'Save changes' : 'Add item'}
              </button>
            </div>
            <p className="mt-2 hidden items-center gap-1.5 text-[10.5px] text-muted sm:flex">
              <kbd className="rounded border border-line bg-soft px-1 py-px font-sans text-[10px]">
                N
              </kbd>
              opens this anywhere
              <span aria-hidden="true">·</span>
              <kbd className="rounded border border-line bg-soft px-1 py-px font-sans text-[10px]">
                ⌘↵
              </kbd>
              saves
            </p>
          </footer>
        </form>
      </div>
    </div>
    </ModalPortal>
  )
}

export function ItemComposer() {
  const { isOpen, editingId, defaultStatus, prefillTitle, prefillSourceUrl } = useComposer()
  const { items, dashboard } = useStudy()
  if (!isOpen) return null

  const editing = editingId ? items.find((item) => item.id === editingId) ?? null : null
  const skills = dashboard?.skills ?? []
  const panelKey = `${editing?.id ?? 'new'}:${defaultStatus}:${prefillTitle ?? ''}:${prefillSourceUrl ?? ''}`

  return <ItemComposerPanel key={panelKey} editing={editing} skills={skills} />
}
