import { Sparkles, X } from 'lucide-react'
import { useMemo, useRef, useState, type FormEvent } from 'react'
import type { Project, ProjectDraft, ProjectStatus } from '../../data/projects/types'
import { aiEnabled, rewriteText } from '../../lib/ai/client'
import { addDays, toISODate } from '../../lib/date'
import {
  isHexColor,
  projectStatusMeta,
  resolveProjectHex,
} from '../../lib/projects/meta'
import { canManageOrganization } from '../../lib/projects/shared'
import { useDialogFocus } from '../../lib/useDialogFocus'
import { useAuth } from '../../store/auth-context'
import { useClock } from '../../store/clock-context'
import { useProjects } from '../../store/projects-context'
import { useToast } from '../../store/toast-context'
import { ModalPortal } from '../ui/modal-portal'

const fieldClass =
  'mt-1.5 w-full rounded-xl border border-line bg-canvas/60 px-3 py-2 text-[16px] sm:text-[12.5px] text-ink transition-colors duration-200 focus:border-accent focus:bg-surface'

const projectStatuses: ProjectStatus[] = ['active', 'paused', 'done']

export function AddProjectDialog({
  project,
  onClose,
  onSave,
}: {
  project?: Project | null
  onClose: () => void
  onSave: (draft: ProjectDraft) => void
}) {
  const { todayDate } = useClock()
  const { user, isSuperAdmin } = useAuth()
  const { organizations, selectedOrgId } = useProjects()
  const manageableOrgs = useMemo(
    () => organizations.filter((org) => canManageOrganization(org, user?.email, isSuperAdmin)),
    [organizations, user?.email, isSuperAdmin],
  )
  const { notify } = useToast()
  const [name, setName] = useState(project?.name ?? '')
  const [description, setDescription] = useState(project?.description === 'No description yet.' ? '' : (project?.description ?? ''))
  const [organizationId, setOrganizationId] = useState(
    project?.organizationId ?? (selectedOrgId !== 'all' && selectedOrgId !== 'none' ? selectedOrgId : ''),
  )
  const [color, setColor] = useState<string>(() => resolveProjectHex(project?.color))
  const [hexInput, setHexInput] = useState<string>(() => resolveProjectHex(project?.color))
  const [status, setStatus] = useState<ProjectStatus>(project?.status ?? 'active')
  const [dueDate, setDueDate] = useState(
    project ? (project.dueDate ?? '') : toISODate(addDays(todayDate, 30)),
  )
  const [rewriting, setRewriting] = useState(false)
  const [error, setError] = useState('')
  const dialogRef = useRef<HTMLDivElement>(null)
  const formRef = useRef<HTMLFormElement>(null)

  useDialogFocus(dialogRef, true, onClose)

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()

    if (!name.trim()) {
      setError('Give the project a name — even a working title.')
      return
    }

    onSave({
      name: name.trim(),
      description: description.trim(),
      color,
      status,
      dueDate: dueDate || null,
      organizationId: organizationId || undefined,
    })
  }

  return (
    <ModalPortal>
      <div
        className="fixed inset-0 z-50 grid place-items-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-project-title"
    >
      <button
        type="button"
        tabIndex={-1}
        aria-label="Close without saving"
        onClick={onClose}
        className="animate-fade absolute inset-0 cursor-default bg-ink/20 backdrop-blur-[2px]"
      />

      <div
        ref={dialogRef}
        tabIndex={-1}
        onKeyDown={(event) => {
          if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
            event.preventDefault()
            formRef.current?.requestSubmit()
          }
        }}
        className="animate-rise relative max-h-[90dvh] w-full max-w-[440px] overflow-y-auto rounded-card border border-line bg-surface p-5 shadow-lift"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-muted">
              {project ? 'Edit project' : 'New project'}
            </p>
            <h2 id="add-project-title" className="mt-1 text-[17px] font-semibold tracking-[-0.02em]">
              {project ? 'Adjust the details' : 'What are you working on?'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="grid size-8 shrink-0 place-items-center rounded-xl text-muted transition-colors hover:bg-soft hover:text-ink"
          >
            <X className="size-4" strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        <form ref={formRef} onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          <div>
            <label htmlFor="project-name" className="block text-[11.5px] font-medium text-ink-soft">
              Name
            </label>
            <input
              id="project-name"
              autoFocus
              value={name}
              onChange={(event) => {
                setError('')
                setName(event.target.value)
              }}
              placeholder="e.g. Portfolio redesign"
              autoComplete="off"
              className="mt-1.5 w-full rounded-xl border border-line bg-canvas/60 px-3 py-2.5 text-[14px] font-medium text-ink transition-colors duration-200 placeholder:font-normal placeholder:text-muted/70 focus:border-accent focus:bg-surface"
            />
          </div>

          <div>
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="project-description" className="block text-[11.5px] font-medium text-ink-soft">
                One line about it
              </label>
              {aiEnabled && description.trim() ? (
                <button
                  type="button"
                  disabled={rewriting}
                  onClick={() => {
                    setRewriting(true)
                    void rewriteText(description, 'project description').then((res) => {
                      setRewriting(false)
                      if (res.ok) {
                        setDescription(res.data)
                      } else {
                        notify(res.error, 'error')
                      }
                    })
                  }}
                  className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-accent-ink transition-colors hover:bg-accent-soft disabled:opacity-50"
                >
                  <Sparkles className="size-3" strokeWidth={2} aria-hidden="true" />
                  {rewriting ? 'Rewriting…' : 'Rewrite'}
                </button>
              ) : null}
            </div>
            <input
              id="project-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="What does finished look like?"
              className={fieldClass}
            />
          </div>

          {manageableOrgs.length > 0 ? (
            <div>
              <label htmlFor="project-org" className="block text-[11.5px] font-medium text-ink-soft">
                Organization
              </label>
              <select
                id="project-org"
                value={organizationId}
                onChange={(event) => setOrganizationId(event.target.value)}
                className={fieldClass}
              >
                <option value="">No organization</option>
                {manageableOrgs.map((org) => (
                  <option key={org.id} value={org.id}>
                    {org.name}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="project-status" className="block text-[11.5px] font-medium text-ink-soft">
                Status
              </label>
              <select
                id="project-status"
                value={status}
                onChange={(event) => setStatus(event.target.value as ProjectStatus)}
                className={fieldClass}
              >
                {projectStatuses.map((item) => (
                  <option key={item} value={item}>
                    {projectStatusMeta[item].label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="project-due" className="block text-[11.5px] font-medium text-ink-soft">
                Target date
              </label>
              <input
                id="project-due"
                type="date"
                value={dueDate}
                onChange={(event) => setDueDate(event.target.value)}
                className={fieldClass}
              />
            </div>
          </div>

          <div>
            <label htmlFor="project-color" className="block text-[11.5px] font-medium text-ink-soft">
              Colour
            </label>
            <div className="mt-1.5 flex items-center gap-2.5">
              <label
                htmlFor="project-color"
                className="relative flex h-10 cursor-pointer items-center gap-2.5 rounded-xl border border-line bg-canvas/60 px-3 transition-colors hover:border-line-strong hover:bg-soft/60"
              >
                <span
                  className="size-5 shrink-0 rounded-full border border-line shadow-xs"
                  style={{ backgroundColor: color }}
                  aria-hidden="true"
                />
                <span className="text-[12.5px] font-medium text-ink">Pick colour</span>
                <input
                  id="project-color"
                  type="color"
                  value={color}
                  onChange={(event) => {
                    const next = event.target.value.toLowerCase()
                    setColor(next)
                    setHexInput(next)
                  }}
                  className="sr-only"
                />
              </label>

              <input
                type="text"
                aria-label="Colour hex code"
                value={hexInput}
                maxLength={7}
                onChange={(event) => {
                  const raw = event.target.value
                  setHexInput(raw)
                  const normalized = raw.startsWith('#') ? raw : `#${raw}`
                  if (isHexColor(normalized)) {
                    setColor(normalized.toLowerCase())
                  }
                }}
                onBlur={() => setHexInput(color)}
                placeholder="#5b57d1"
                className="h-10 w-28 rounded-xl border border-line bg-canvas/60 px-3 font-mono text-[16px] uppercase text-ink transition-colors focus:border-accent focus:bg-surface sm:text-[12.5px]"
              />
            </div>
          </div>

          {error ? (
            <p role="alert" className="text-[11.5px] font-medium text-danger">
              {error}
            </p>
          ) : null}

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="h-9 rounded-xl border border-line px-3.5 text-[12.5px] font-medium text-ink-soft transition-colors hover:bg-soft hover:text-ink"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!name.trim()}
              className="ml-auto h-9 rounded-xl bg-accent px-4 text-[12.5px] font-semibold text-white transition-all duration-200 hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40 dark:text-canvas"
            >
              {project ? 'Save changes' : 'Create project'}
            </button>
          </div>
        </form>
      </div>
    </div>
    </ModalPortal>
  )
}
