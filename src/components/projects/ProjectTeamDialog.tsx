import { Check, Copy, Link2, Lock, Plus, Trash2, Users, X } from 'lucide-react'
import { useMemo, useRef, useState, type FormEvent } from 'react'
import type { Project, TeamMember, TeamRole } from '../../data/projects/types'
import { isFullUserEmail } from '../../lib/auth/allowlist'
import {
  getProjectViewerRole,
  MAX_PROJECT_TEAM_SIZE,
  normalizeEmail,
  validateTeamMemberCandidate,
} from '../../lib/projects/shared'
import { useDialogFocus } from '../../lib/useDialogFocus'
import { ModalPortal } from '../ui/modal-portal'
import { useAuth } from '../../store/auth-context'
import { useProjects } from '../../store/projects-context'
import { useToast } from '../../store/toast-context'
import { Badge } from '../ui/badge'
import { ConfirmDialog } from '../ui/confirm-dialog'

const fieldClass =
  'mt-1 w-full rounded-xl border border-line bg-canvas/60 px-3 py-2 text-[12.5px] text-ink transition-colors duration-200 focus:border-accent focus:bg-surface'

function MemberRow({
  member,
  isOwnerRow,
  canEditCapacity,
  canEditRole,
  canRemove,
  saving,
  onSaveCapacity,
  onChangeRole,
  onRemove,
}: {
  member: TeamMember
  isOwnerRow: boolean
  canEditCapacity: boolean
  canEditRole: boolean
  canRemove: boolean
  saving: boolean
  onSaveCapacity: (email: string, hours: number) => Promise<void>
  onChangeRole: (email: string, role: TeamRole) => Promise<void>
  onRemove: (email: string) => Promise<void>
}) {
  const [capacityText, setCapacityText] = useState(String(member.capacityHoursPerWeek || 40))
  const parsed = Math.round(Number(capacityText))
  const capacityValid = Number.isFinite(parsed) && parsed >= 1 && parsed <= 100
  const capacityDirty = capacityValid && parsed !== member.capacityHoursPerWeek

  return (
    <li className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-canvas/40 px-3 py-2.5">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="truncate text-[13px] font-medium text-ink">
            {member.name || member.email}
          </span>
          {isOwnerRow ? (
            <Badge tone="accent">
              <Lock className="size-2.5" strokeWidth={2.2} aria-hidden="true" />
              Owner
            </Badge>
          ) : canEditRole ? (
            <select
              aria-label={`Role for ${member.email}`}
              value={member.role}
              disabled={saving}
              onChange={(event) => void onChangeRole(member.email, event.target.value as TeamRole)}
              className="h-6 rounded-md border border-line bg-surface px-1.5 text-[11px] font-medium text-ink focus:border-accent"
            >
              <option value="member">Member</option>
              <option value="manager">Manager</option>
            </select>
          ) : (
            <Badge tone={member.role === 'manager' ? 'info' : 'neutral'}>
              {member.role === 'manager' ? 'Manager' : 'Member'}
            </Badge>
          )}
        </div>
        <p className="truncate text-[11px] text-muted">{member.email}</p>
      </div>

      <div className="flex items-center gap-2">
        {canEditCapacity ? (
          <div className="flex items-center gap-1.5">
            <label htmlFor={`cap-${member.email}`} className="sr-only">
              Weekly capacity hours for {member.email}
            </label>
            <input
              id={`cap-${member.email}`}
              type="number"
              min={1}
              max={100}
              value={capacityText}
              disabled={saving}
              onChange={(event) => setCapacityText(event.target.value)}
              className="h-8 w-16 rounded-lg border border-line bg-surface px-2 text-right text-[12px] tabular-nums text-ink focus:border-accent"
            />
            <span className="text-[11px] text-muted">h/wk</span>
            {capacityDirty ? (
              <button
                type="button"
                disabled={saving}
                onClick={() => void onSaveCapacity(member.email, parsed)}
                className="inline-flex h-8 items-center rounded-lg bg-accent px-2.5 text-[11px] font-semibold text-white transition-colors hover:bg-accent-hover disabled:opacity-50 dark:text-canvas"
              >
                Save
              </button>
            ) : null}
          </div>
        ) : (
          <span className="text-[11.5px] tabular-nums text-muted">
            {member.capacityHoursPerWeek}h/wk
          </span>
        )}

        {canRemove ? (
          <button
            type="button"
            disabled={saving}
            onClick={() => void onRemove(member.email)}
            aria-label={`Remove ${member.email}`}
            title={`Remove ${member.email}`}
            className="grid size-8 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-danger-soft hover:text-danger disabled:opacity-40"
          >
            <Trash2 className="size-3.5" strokeWidth={1.9} aria-hidden="true" />
          </button>
        ) : null}
      </div>
    </li>
  )
}

export function ProjectTeamDialog({
  project,
  onClose,
}: {
  project: Project
  onClose: () => void
}) {
  const { user } = useAuth()
  const { organizations, knownUsers, updateProjectTeam } = useProjects()
  const { notify } = useToast()

  const viewerRole = getProjectViewerRole(project, user?.email, user?.uid)
  const viewerIsOwner = viewerRole === 'owner'
  const viewerIsManager = viewerRole === 'owner' || viewerRole === 'manager'

  const [emailInput, setEmailInput] = useState('')
  const [nameInput, setNameInput] = useState('')
  const [capacityInput, setCapacityInput] = useState('40')
  const [requestedRole, setRequestedRole] = useState<TeamRole>('member')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [copiedLink, setCopiedLink] = useState(false)
  const [confirmAddAllOrg, setConfirmAddAllOrg] = useState(false)

  const dialogRef = useRef<HTMLDivElement>(null)
  useDialogFocus(dialogRef, !confirmAddAllOrg, onClose)

  const projectOrg = useMemo(
    () =>
      project.organizationId
        ? organizations.find((org) => org.id === project.organizationId) ?? null
        : null,
    [organizations, project.organizationId],
  )

  const existingEmailSet = useMemo(
    () => new Set(project.team.map((m) => normalizeEmail(m.email))),
    [project.team],
  )

  const missingOrgMembers = useMemo(() => {
    if (!projectOrg) return []
    return projectOrg.members.filter((m) => !existingEmailSet.has(normalizeEmail(m.email)))
  }, [projectOrg, existingEmailSet])

  const suggestedUsers = useMemo(() => {
    const needle = normalizeEmail(emailInput)
    return knownUsers
      .filter((u) => !existingEmailSet.has(u.email))
      .filter(
        (u) =>
          !needle ||
          u.email.includes(needle) ||
          (u.name?.toLowerCase().includes(needle) ?? false),
      )
      .sort((a, b) => {
        const aInOrg = projectOrg ? (a.orgIds.includes(projectOrg.id) ? 0 : 1) : 0
        const bInOrg = projectOrg ? (b.orgIds.includes(projectOrg.id) ? 0 : 1) : 0
        if (aInOrg !== bInOrg) return aInOrg - bInOrg
        return a.email.localeCompare(b.email)
      })
      .slice(0, 6)
  }, [knownUsers, existingEmailSet, emailInput, projectOrg])

  const shareLink = useMemo(() => {
    if (typeof window === 'undefined') return `/projects/board?project=${project.id}`
    return `${window.location.origin}/projects/board?project=${project.id}`
  }, [project.id])

  const normalizedCandidate = normalizeEmail(emailInput)
  const canOfferManagerRole = viewerIsOwner && isFullUserEmail(normalizedCandidate)
  const effectiveRole: TeamRole = canOfferManagerRole ? requestedRole : 'member'
  const atLimit = project.team.length >= MAX_PROJECT_TEAM_SIZE

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareLink)
      setCopiedLink(true)
      notify('Project link copied.')
      window.setTimeout(() => setCopiedLink(false), 2000)
    } catch {
      notify('Copy failed — copy the link from the field manually.', 'error')
    }
  }

  const quickAddPerson = async (candidateEmail: string, candidateName?: string, candidateCap = 40) => {
    if (saving || !viewerIsManager || atLimit) return
    const normalized = normalizeEmail(candidateEmail)
    const validation = validateTeamMemberCandidate({
      rawEmail: normalized,
      existingTeam: project.team,
      requestedRole: 'member',
      viewerIsOwner,
      isTargetFullUser: isFullUserEmail(normalized),
    })
    if (!validation.ok) {
      setError(validation.error)
      return
    }
    setSaving(true)
    const ok = await updateProjectTeam(project.id, [
      ...project.team,
      {
        email: validation.email,
        role: validation.role,
        name: candidateName?.trim() || undefined,
        capacityHoursPerWeek: candidateCap,
      },
    ])
    setSaving(false)
    if (ok) {
      setEmailInput('')
      setError('')
      notify(`Added ${validation.email} to ${project.name}.`)
    }
  }

  const handleConfirmAddAllOrg = async () => {
    setConfirmAddAllOrg(false)
    if (!projectOrg || missingOrgMembers.length === 0 || saving || !viewerIsManager) return
    const slotsLeft = Math.max(0, MAX_PROJECT_TEAM_SIZE - project.team.length)
    const toAdd = missingOrgMembers.slice(0, slotsLeft).map((m) => ({
      email: normalizeEmail(m.email),
      role: 'member' as TeamRole,
      name: m.name?.trim() || undefined,
      capacityHoursPerWeek: m.defaultCapacityHours || 40,
    }))
    if (toAdd.length === 0) {
      notify(`Team limit (${MAX_PROJECT_TEAM_SIZE}) reached.`, 'error')
      return
    }
    setSaving(true)
    const ok = await updateProjectTeam(project.id, [...project.team, ...toAdd])
    setSaving(false)
    if (ok) {
      notify(`Added ${toAdd.length} ${toAdd.length === 1 ? 'member' : 'members'} from ${projectOrg.name}.`)
    }
  }

  const handleAddMember = async (event: FormEvent) => {
    event.preventDefault()
    if (saving || !viewerIsManager) return

    const validation = validateTeamMemberCandidate({
      rawEmail: emailInput,
      existingTeam: project.team,
      requestedRole: effectiveRole,
      viewerIsOwner,
      isTargetFullUser: isFullUserEmail(normalizedCandidate),
    })

    if (!validation.ok) {
      setError(validation.error)
      return
    }

    const parsedCap = Math.round(Number(capacityInput))
    const capacityHoursPerWeek =
      Number.isFinite(parsedCap) && parsedCap >= 1 && parsedCap <= 100 ? parsedCap : 40

    const nextMember: TeamMember = {
      email: validation.email,
      role: validation.role,
      name: nameInput.trim() || undefined,
      capacityHoursPerWeek,
    }

    setSaving(true)
    const ok = await updateProjectTeam(project.id, [...project.team, nextMember])
    setSaving(false)

    if (ok) {
      setEmailInput('')
      setNameInput('')
      setCapacityInput('40')
      setRequestedRole('member')
      setError('')
      notify(`Added ${validation.email} to ${project.name}.`)
    }
  }

  const handleSaveCapacity = async (targetEmail: string, hours: number) => {
    if (saving || !viewerIsManager) return
    setSaving(true)
    const nextTeam = project.team.map((member) =>
      normalizeEmail(member.email) === normalizeEmail(targetEmail)
        ? { ...member, capacityHoursPerWeek: hours }
        : member,
    )
    const ok = await updateProjectTeam(project.id, nextTeam)
    setSaving(false)
    if (ok) notify('Capacity updated.')
  }

  const handleChangeRole = async (targetEmail: string, nextRole: TeamRole) => {
    if (saving || !viewerIsOwner) return
    const targetNormalized = normalizeEmail(targetEmail)
    if (targetNormalized === normalizeEmail(project.ownerEmail)) return
    if (nextRole === 'manager' && !isFullUserEmail(targetNormalized)) {
      notify('Only allow-listed workspace accounts can be Managers.', 'error')
      return
    }

    setSaving(true)
    const nextTeam = project.team.map((member) =>
      normalizeEmail(member.email) === targetNormalized ? { ...member, role: nextRole } : member,
    )
    const ok = await updateProjectTeam(project.id, nextTeam)
    setSaving(false)
    if (ok) notify(`Updated role for ${targetNormalized}.`)
  }

  const handleRemoveMember = async (targetEmail: string) => {
    const targetNormalized = normalizeEmail(targetEmail)
    if (saving || targetNormalized === normalizeEmail(project.ownerEmail)) return

    const target = project.team.find((m) => normalizeEmail(m.email) === targetNormalized)
    if (!target) return
    if (target.role === 'manager' && !viewerIsOwner) {
      notify('Only the project owner can remove a Manager.', 'error')
      return
    }

    setSaving(true)
    const nextTeam = project.team.filter(
      (member) => normalizeEmail(member.email) !== targetNormalized,
    )
    const ok = await updateProjectTeam(project.id, nextTeam)
    setSaving(false)
    if (ok) notify(`Removed ${targetNormalized}.`)
  }

  return (
    <ModalPortal>
      <div
        className="fixed inset-0 z-50 grid place-items-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="project-team-title"
    >
      <button
        type="button"
        tabIndex={-1}
        aria-label="Close team dialog"
        onClick={onClose}
        className="animate-fade absolute inset-0 cursor-default bg-ink/20 backdrop-blur-[2px]"
      />

      <div
        ref={dialogRef}
        tabIndex={-1}
        className="animate-rise relative max-h-[90dvh] w-full max-w-[540px] overflow-y-auto rounded-card border border-line bg-surface p-5 shadow-lift"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="inline-flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-muted">
              <Users className="size-3" strokeWidth={2} aria-hidden="true" />
              Team · {project.team.length}/{MAX_PROJECT_TEAM_SIZE}
            </p>
            <h2 id="project-team-title" className="mt-1 truncate text-[17px] font-semibold tracking-[-0.02em]">
              {project.name}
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

        <div className="mt-4 rounded-xl border border-line bg-canvas/50 p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-ink-soft">
              <Link2 className="size-3.5 text-muted" strokeWidth={1.9} aria-hidden="true" />
              Project link
            </span>
            <button
              type="button"
              onClick={() => void handleCopyLink()}
              className="inline-flex h-7 items-center gap-1 rounded-lg border border-line bg-surface px-2.5 text-[11px] font-medium text-ink-soft transition-colors hover:bg-soft hover:text-ink"
            >
              {copiedLink ? (
                <>
                  <Check className="size-3 text-success" strokeWidth={2.2} aria-hidden="true" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="size-3" strokeWidth={2} aria-hidden="true" />
                  Copy link
                </>
              )}
            </button>
          </div>
          <p className="mt-1.5 truncate rounded-lg bg-surface px-2.5 py-1.5 font-mono text-[11px] text-muted">
            {shareLink}
          </p>
          <p className="mt-1.5 text-[11px] text-muted">
            Ask them to sign in with this exact Google account.
          </p>
        </div>

        <div className="mt-4">
          <h3 className="text-[11.5px] font-semibold uppercase tracking-[0.08em] text-muted">
            People on this project
          </h3>
          <ul className="mt-2 space-y-2">
            {project.team.map((member) => {
              const isOwnerRow =
                normalizeEmail(member.email) === normalizeEmail(project.ownerEmail)
              const canEditCapacity =
                viewerIsOwner || (viewerIsManager && (isOwnerRow ? false : member.role === 'member'))
              const canEditRole =
                viewerIsOwner && !isOwnerRow && isFullUserEmail(member.email)
              const canRemove =
                !isOwnerRow && (viewerIsOwner || (viewerIsManager && member.role === 'member'))

              return (
                <MemberRow
                  key={`${member.email}:${member.capacityHoursPerWeek}:${member.role}`}
                  member={member}
                  isOwnerRow={isOwnerRow}
                  canEditCapacity={canEditCapacity}
                  canEditRole={canEditRole}
                  canRemove={canRemove}
                  saving={saving}
                  onSaveCapacity={handleSaveCapacity}
                  onChangeRole={handleChangeRole}
                  onRemove={handleRemoveMember}
                />
              )
            })}
          </ul>
        </div>

        {viewerIsManager ? (
          <form onSubmit={(event) => void handleAddMember(event)} className="mt-5 border-t border-line/70 pt-4">
            <h3 className="text-[12.5px] font-semibold text-ink">Add person by Gmail</h3>
            <p className="mt-0.5 text-[11px] text-muted">
              No invite email is sent automatically — share the link above after adding.
            </p>

            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="team-email" className="block text-[11.5px] font-medium text-ink-soft">
                  Google email
                </label>
                <input
                  id="team-email"
                  type="email"
                  value={emailInput}
                  disabled={atLimit || saving}
                  onChange={(event) => {
                    setError('')
                    setEmailInput(event.target.value)
                  }}
                  placeholder="Search or enter Gmail…"
                  autoComplete="off"
                  className={fieldClass}
                />
              </div>

              {!atLimit && suggestedUsers.length > 0 ? (
                <div className="rounded-xl border border-line bg-canvas/40 p-2 sm:col-span-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 px-1 pb-1.5">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">
                      Suggested people (1-tap add)
                    </p>
                    {projectOrg && missingOrgMembers.length > 0 ? (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => setConfirmAddAllOrg(true)}
                        className="inline-flex items-center gap-1 rounded-md bg-accent-soft px-2 py-0.5 text-[10.5px] font-semibold text-accent-ink transition-colors hover:opacity-90 disabled:opacity-40"
                      >
                        <Users className="size-3" strokeWidth={2} aria-hidden="true" />
                        Add all from {projectOrg.name} ({missingOrgMembers.length})
                      </button>
                    ) : null}
                  </div>
                  <div className="space-y-1">
                    {suggestedUsers.map((person) => {
                      const inOrg = projectOrg ? person.orgIds.includes(projectOrg.id) : false
                      return (
                        <button
                          key={person.email}
                          type="button"
                          disabled={saving}
                          onClick={() =>
                            void quickAddPerson(
                              person.email,
                              person.name,
                              person.defaultCapacityHours,
                            )
                          }
                          className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-soft disabled:opacity-40"
                        >
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center gap-1.5">
                              <span className="truncate text-[12px] font-medium text-ink">
                                {person.name || person.email}
                              </span>
                              <span className="shrink-0 rounded bg-soft px-1.5 py-0.5 text-[9.5px] font-medium text-muted">
                                {inOrg ? projectOrg?.name : person.roleLabel}
                              </span>
                            </span>
                            <span className="block truncate text-[10.5px] text-muted">
                              {person.email}
                            </span>
                          </span>
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-accent-soft px-2 py-0.5 text-[10.5px] font-medium text-accent-ink">
                            <Plus className="size-3" strokeWidth={2.2} aria-hidden="true" />
                            Add
                          </span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              ) : projectOrg && missingOrgMembers.length > 0 && !atLimit ? (
                <div className="sm:col-span-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => setConfirmAddAllOrg(true)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-canvas/50 px-3 text-[11.5px] font-medium text-accent-ink transition-colors hover:bg-accent-soft disabled:opacity-40"
                  >
                    <Users className="size-3.5" strokeWidth={2} aria-hidden="true" />
                    Add all {missingOrgMembers.length} members from {projectOrg.name}
                  </button>
                </div>
              ) : null}

              <div>
                <label htmlFor="team-name" className="block text-[11.5px] font-medium text-ink-soft">
                  Display name (optional)
                </label>
                <input
                  id="team-name"
                  value={nameInput}
                  disabled={atLimit || saving}
                  onChange={(event) => setNameInput(event.target.value)}
                  placeholder="e.g. Priya"
                  className={fieldClass}
                />
              </div>

              <div>
                <label htmlFor="team-capacity" className="block text-[11.5px] font-medium text-ink-soft">
                  Weekly capacity (hours)
                </label>
                <input
                  id="team-capacity"
                  type="number"
                  min={1}
                  max={100}
                  value={capacityInput}
                  disabled={atLimit || saving}
                  onChange={(event) => setCapacityInput(event.target.value)}
                  className={fieldClass}
                />
              </div>

              {canOfferManagerRole ? (
                <div className="sm:col-span-2">
                  <label htmlFor="team-role" className="block text-[11.5px] font-medium text-ink-soft">
                    Role
                  </label>
                  <select
                    id="team-role"
                    value={requestedRole}
                    disabled={saving}
                    onChange={(event) => setRequestedRole(event.target.value as TeamRole)}
                    className={fieldClass}
                  >
                    <option value="member">Member</option>
                    <option value="manager">Manager (allow-listed full account)</option>
                  </select>
                </div>
              ) : (
                <p className="text-[11px] text-muted sm:col-span-2">
                  {viewerIsOwner
                    ? 'Invited Google accounts join as Members. Only allow-listed workspace accounts can be Managers.'
                    : 'Only the project owner can add or change Managers.'}
                </p>
              )}
            </div>

            {error ? (
              <p role="alert" className="mt-2.5 text-[11.5px] font-medium text-danger">
                {error}
              </p>
            ) : null}

            <div className="mt-3.5 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={onClose}
                className="h-9 rounded-xl border border-line px-3.5 text-[12.5px] font-medium text-ink-soft transition-colors hover:bg-soft hover:text-ink"
              >
                Done
              </button>
              <button
                type="submit"
                disabled={atLimit || saving || !emailInput.trim()}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-accent px-4 text-[12.5px] font-semibold text-white transition-all duration-200 hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40 dark:text-canvas"
              >
                <Plus className="size-3.5" strokeWidth={2.2} aria-hidden="true" />
                {saving ? 'Adding…' : atLimit ? 'Team full (25)' : 'Add to project'}
              </button>
            </div>
          </form>
        ) : (
          <div className="mt-4 flex justify-end border-t border-line/70 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="h-9 rounded-xl border border-line px-3.5 text-[12.5px] font-medium text-ink-soft transition-colors hover:bg-soft hover:text-ink"
            >
              Close
            </button>
          </div>
        )}
      </div>
    </div>

    {confirmAddAllOrg && projectOrg ? (
      <ConfirmDialog
        title={`Add all members from ${projectOrg.name}?`}
        description={`This will add ${missingOrgMembers.length} ${missingOrgMembers.length === 1 ? 'person' : 'people'} from ${projectOrg.name} to ${project.name} as team members.`}
        confirmLabel="Add all members"
        confirmTone="accent"
        onConfirm={() => void handleConfirmAddAllOrg()}
        onCancel={() => setConfirmAddAllOrg(false)}
      />
    ) : null}
    </ModalPortal>
  )
}
