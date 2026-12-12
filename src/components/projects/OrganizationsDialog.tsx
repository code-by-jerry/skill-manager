import { Building2, Plus, ShieldCheck, Trash2, Users, X } from 'lucide-react'
import { useMemo, useRef, useState, type FormEvent } from 'react'
import type { Organization } from '../../data/projects/types'
import { useDialogFocus } from '../../lib/useDialogFocus'
import { canManageOrganization, getOrganizationAdmins, normalizeEmail } from '../../lib/projects/shared'
import { useAuth } from '../../store/auth-context'
import { useProjects } from '../../store/projects-context'
import { useToast } from '../../store/toast-context'
import { Badge } from '../ui/badge'
import { ConfirmDialog } from '../ui/confirm-dialog'
import { ModalPortal } from '../ui/modal-portal'

const fieldClass =
  'mt-1 w-full rounded-xl border border-line bg-canvas/60 px-3 py-2 text-[16px] text-ink transition-colors duration-200 focus:border-accent focus:bg-surface sm:text-[12.5px]'

export function OrganizationsDialog({ onClose }: { onClose: () => void }) {
  const { user, isFullUser, isSuperAdmin } = useAuth()
  const {
    organizations,
    knownUsers,
    addOrganization,
    updateOrganizationMembers,
    updateOrganizationAdmins,
    deleteOrganization,
  } = useProjects()
  const { notify } = useToast()
  const [selectedId, setSelectedId] = useState<string>(() => organizations[0]?.id ?? '')
  const [creating, setCreating] = useState(() => isFullUser && organizations.length === 0)
  const [newName, setNewName] = useState('')
  const [newDesc, setNewDesc] = useState('')
  const [memberEmail, setMemberEmail] = useState('')
  const [memberName, setMemberName] = useState('')
  const [memberCap, setMemberCap] = useState('40')
  const [adminEmailInput, setAdminEmailInput] = useState('')
  const [ownerFilter, setOwnerFilter] = useState<'mine' | 'all' | string>(() =>
    isSuperAdmin ? 'mine' : 'all',
  )
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [confirmDeleteOrg, setConfirmDeleteOrg] = useState<Organization | null>(null)
  const dialogRef = useRef<HTMLDivElement>(null)

  useDialogFocus(dialogRef, !confirmDeleteOrg, onClose)

  const userEmail = user?.email ? normalizeEmail(user.email) : ''

  const orgOwners = useMemo(() => {
    const set = new Set<string>()
    for (const org of organizations) {
      const owner = normalizeEmail(org.ownerEmail)
      if (owner) set.add(owner)
    }
    return [...set].sort((a, b) => (a === userEmail ? -1 : b === userEmail ? 1 : a.localeCompare(b)))
  }, [organizations, userEmail])

  const filteredOrganizations = useMemo(() => {
    if (!isSuperAdmin || ownerFilter === 'all') return organizations
    if (ownerFilter === 'mine') {
      return organizations.filter(
        (org) =>
          normalizeEmail(org.ownerEmail) === userEmail ||
          org.memberEmails.some((e) => normalizeEmail(e) === userEmail),
      )
    }
    return organizations.filter((org) => normalizeEmail(org.ownerEmail) === ownerFilter)
  }, [organizations, isSuperAdmin, ownerFilter, userEmail])

  const selectedOrg = useMemo(
    () =>
      filteredOrganizations.find((org) => org.id === selectedId) ??
      filteredOrganizations[0] ??
      null,
    [filteredOrganizations, selectedId],
  )
  const canManageSelected = canManageOrganization(
    selectedOrg ?? undefined,
    userEmail,
    isSuperAdmin,
  )
  const canDeleteSelected = Boolean(
    selectedOrg && (isSuperAdmin || normalizeEmail(selectedOrg.ownerEmail) === userEmail),
  )
  const selectedOrgAdmins = useMemo(
    () => getOrganizationAdmins(selectedOrg ?? undefined),
    [selectedOrg],
  )

  const suggestedMembers = useMemo(() => {
    const existing = new Set(selectedOrg?.memberEmails ?? [])
    const needle = normalizeEmail(memberEmail)
    return knownUsers
      .filter((u) => !existing.has(u.email))
      .filter(
        (u) =>
          !needle ||
          u.email.includes(needle) ||
          (u.name?.toLowerCase().includes(needle) ?? false),
      )
      .slice(0, 6)
  }, [knownUsers, selectedOrg, memberEmail])

  const handleCreateOrg = async (event: FormEvent) => {
    event.preventDefault()
    if (!newName.trim() || busy) return
    setBusy(true)
    setError('')
    const created = await addOrganization({ name: newName, description: newDesc })
    setBusy(false)
    if (created) {
      notify(`Created organization "${created.name}".`)
      setSelectedId(created.id)
      setCreating(false)
      setNewName('')
      setNewDesc('')
    }
  }

  const addMemberToOrg = async (emailRaw: string, nameRaw?: string, capNum = 40) => {
    if (!selectedOrg || busy) return
    const email = normalizeEmail(emailRaw)
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Enter a valid Google email address.')
      return
    }
    if (selectedOrg.memberEmails.includes(email)) {
      setError('That person is already in this organization.')
      return
    }

    setBusy(true)
    setError('')
    const ok = await updateOrganizationMembers(selectedOrg.id, [
      ...selectedOrg.members,
      {
        email,
        ...(nameRaw?.trim() ? { name: nameRaw.trim() } : {}),
        defaultCapacityHours: Number.isFinite(capNum) && capNum > 0 ? Math.min(100, Math.round(capNum)) : 40,
      },
    ])
    setBusy(false)
    if (ok) {
      notify(`Added ${email} to ${selectedOrg.name}.`)
      setMemberEmail('')
      setMemberName('')
      setMemberCap('40')
    }
  }

  const handleAddMemberSubmit = (event: FormEvent) => {
    event.preventDefault()
    void addMemberToOrg(memberEmail, memberName, Number(memberCap) || 40)
  }

  const handleRemoveMember = async (email: string) => {
    if (!selectedOrg || busy) return
    setBusy(true)
    const ok = await updateOrganizationMembers(
      selectedOrg.id,
      selectedOrg.members.filter((m) => normalizeEmail(m.email) !== normalizeEmail(email)),
    )
    setBusy(false)
    if (ok) notify(`Removed ${email} from ${selectedOrg.name}.`)
  }

  return (
    <ModalPortal>
      <div
        className="fixed inset-0 z-50 grid place-items-center p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="organizations-dialog-title"
      >
        <button
          type="button"
          tabIndex={-1}
          aria-label="Close organizations dialog"
          onClick={onClose}
          className="animate-fade absolute inset-0 cursor-default bg-ink/20 backdrop-blur-[2px]"
        />

        <div
          ref={dialogRef}
          tabIndex={-1}
          className="animate-rise relative max-h-[90dvh] w-full max-w-[560px] overflow-y-auto rounded-card border border-line bg-surface p-5 shadow-lift"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="inline-flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-muted">
                <Building2 className="size-3" strokeWidth={2} aria-hidden="true" />
                Organizations
              </p>
              <h2
                id="organizations-dialog-title"
                className="mt-1 text-[17px] font-semibold tracking-[-0.02em]"
              >
                Organize teams &amp; projects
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

          {isSuperAdmin && orgOwners.length > 1 ? (
            <div className="mt-4 flex items-center gap-2">
              <label htmlFor="org-owner-filter" className="text-[11.5px] font-medium text-ink-soft">
                User
              </label>
              <select
                id="org-owner-filter"
                value={ownerFilter}
                onChange={(e) => {
                  setOwnerFilter(e.target.value)
                  setCreating(false)
                }}
                className="h-8 rounded-lg border border-line bg-canvas/60 px-2.5 text-[12px] text-ink focus:border-accent focus:bg-surface"
              >
                <option value="mine">Mine ({userEmail})</option>
                <option value="all">All users ({organizations.length})</option>
                {orgOwners
                  .filter((owner) => owner !== userEmail)
                  .map((owner) => (
                    <option key={owner} value={owner}>
                      {owner}
                    </option>
                  ))}
              </select>
            </div>
          ) : null}

          <div className="mt-3 flex flex-wrap items-center gap-2">
            {filteredOrganizations.map((org) => (
              <button
                key={org.id}
                type="button"
                onClick={() => {
                  setCreating(false)
                  setSelectedId(org.id)
                  setError('')
                }}
                className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-[12px] font-medium transition-colors ${
                  !creating && selectedOrg?.id === org.id
                    ? 'border-accent bg-accent-soft text-accent-ink'
                    : 'border-line bg-surface text-ink-soft hover:bg-soft hover:text-ink'
                }`}
              >
                <span>{org.name}</span>
                {normalizeEmail(org.ownerEmail) !== userEmail ? (
                  <span className="text-[10px] opacity-65">({org.ownerEmail.split('@')[0]})</span>
                ) : null}
                <span className="text-[10.5px] opacity-75">{org.members.length}</span>
              </button>
            ))}

            {isFullUser ? (
              <button
                type="button"
                onClick={() => {
                  setCreating(true)
                  setError('')
                }}
                className={`inline-flex h-8 items-center gap-1 rounded-lg border px-3 text-[12px] font-medium transition-colors ${
                  creating
                    ? 'border-accent bg-accent-soft text-accent-ink'
                    : 'border-dashed border-line-strong text-muted hover:bg-soft hover:text-ink'
                }`}
              >
                <Plus className="size-3.5" strokeWidth={2.2} aria-hidden="true" />
                New organization
              </button>
            ) : null}
          </div>

          {creating ? (
            <form onSubmit={handleCreateOrg} className="mt-4 space-y-3 border-t border-line/70 pt-4">
              <div>
                <label htmlFor="org-name" className="block text-[11.5px] font-medium text-ink-soft">
                  Organization name
                </label>
                <input
                  id="org-name"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Code by Jerry"
                  className={fieldClass}
                  autoFocus
                />
              </div>
              <div>
                <label htmlFor="org-desc" className="block text-[11.5px] font-medium text-ink-soft">
                  Description (optional)
                </label>
                <input
                  id="org-desc"
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="Client work, internal tools, etc."
                  className={fieldClass}
                />
              </div>
              <div className="flex justify-end gap-2 pt-1">
                {organizations.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => setCreating(false)}
                    className="h-9 rounded-xl border border-line px-3.5 text-[12.5px] font-medium text-ink-soft hover:bg-soft"
                  >
                    Cancel
                  </button>
                ) : null}
                <button
                  type="submit"
                  disabled={busy || !newName.trim()}
                  className="h-9 rounded-xl bg-accent px-4 text-[12.5px] font-semibold text-white hover:bg-accent-hover disabled:opacity-40 dark:text-canvas"
                >
                  {busy ? 'Creating…' : 'Create organization'}
                </button>
              </div>
            </form>
          ) : selectedOrg ? (
            <div className="mt-4 space-y-4 border-t border-line/70 pt-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-[14.5px] font-semibold text-ink">{selectedOrg.name}</h3>
                    <Badge tone={normalizeEmail(selectedOrg.ownerEmail) === userEmail ? 'accent' : 'neutral'}>
                      Owner: {selectedOrg.ownerEmail}
                    </Badge>
                  </div>
                  {selectedOrg.description ? (
                    <p className="mt-0.5 text-[12px] text-muted">{selectedOrg.description}</p>
                  ) : null}
                </div>
                {canDeleteSelected ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setConfirmDeleteOrg(selectedOrg)}
                    className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-line px-2.5 text-[11.5px] font-medium text-danger transition-colors hover:bg-danger-soft disabled:opacity-40"
                  >
                    <Trash2 className="size-3.5" strokeWidth={1.9} aria-hidden="true" />
                    Delete
                  </button>
                ) : null}
              </div>

              {isSuperAdmin ? (
                <div className="rounded-xl border border-line bg-canvas/50 p-3">
                  <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
                    <ShieldCheck className="size-3.5 text-accent" strokeWidth={2} aria-hidden="true" />
                    Assigned Admins ({selectedOrgAdmins.length})
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {selectedOrgAdmins.map((adminEmail) => {
                      const isOwner = adminEmail === normalizeEmail(selectedOrg.ownerEmail)
                      return (
                        <span
                          key={adminEmail}
                          className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-2 py-1 text-[11px] font-medium text-ink"
                        >
                          {adminEmail}
                          {!isOwner ? (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={async () => {
                                setBusy(true)
                                await updateOrganizationAdmins(
                                  selectedOrg.id,
                                  selectedOrgAdmins.filter((e) => e !== adminEmail),
                                )
                                setBusy(false)
                              }}
                              aria-label={`Remove admin ${adminEmail}`}
                              className="text-muted hover:text-danger"
                            >
                              <X className="size-3" />
                            </button>
                          ) : null}
                        </span>
                      )
                    })}
                  </div>
                  <div className="mt-2 flex gap-2">
                    <input
                      type="email"
                      value={adminEmailInput}
                      onChange={(e) => setAdminEmailInput(e.target.value)}
                      placeholder="Assign admin Gmail…"
                      className="h-8 flex-1 rounded-lg border border-line bg-surface px-2.5 text-[16px] text-ink placeholder:text-ink-mute focus:border-accent sm:text-[12px]"
                    />
                    <button
                      type="button"
                      disabled={busy || !adminEmailInput.trim()}
                      onClick={async () => {
                        const normalized = normalizeEmail(adminEmailInput)
                        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
                          setError('Enter a valid Gmail to assign as org admin.')
                          return
                        }
                        setBusy(true)
                        setError('')
                        const ok = await updateOrganizationAdmins(selectedOrg.id, [
                          ...selectedOrgAdmins,
                          normalized,
                        ])
                        setBusy(false)
                        if (ok) {
                          notify(`Assigned ${normalized} as admin of ${selectedOrg.name}.`)
                          setAdminEmailInput('')
                        }
                      }}
                      className="h-8 rounded-lg bg-accent px-3 text-[11.5px] font-semibold text-white hover:bg-accent-hover disabled:opacity-40 dark:text-canvas"
                    >
                      Assign
                    </button>
                  </div>
                </div>
              ) : null}

              <div>
                <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
                  <Users className="size-3" strokeWidth={2} aria-hidden="true" />
                  Members ({selectedOrg.members.length})
                </p>

                <ul className="mt-2 space-y-1.5">
                  {selectedOrg.members.map((member) => (
                    <li
                      key={member.email}
                      className="flex items-center justify-between gap-2 rounded-xl border border-line bg-canvas/40 px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-[12.5px] font-medium text-ink">
                          {member.name || member.email}
                        </p>
                        <p className="truncate text-[11px] text-muted">
                          {member.email} · {member.defaultCapacityHours}h/wk
                        </p>
                      </div>
                      {normalizeEmail(member.email) === normalizeEmail(selectedOrg.ownerEmail) ? (
                        <Badge tone="accent">Owner</Badge>
                      ) : canManageSelected ? (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleRemoveMember(member.email)}
                          aria-label={`Remove ${member.email}`}
                          className="grid size-7 place-items-center rounded-lg text-muted hover:bg-danger-soft hover:text-danger disabled:opacity-40"
                        >
                          <Trash2 className="size-3.5" strokeWidth={1.9} aria-hidden="true" />
                        </button>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </div>

              {canManageSelected ? (
                <form onSubmit={handleAddMemberSubmit} className="space-y-2.5 border-t border-line/70 pt-3">
                <p className="text-[12px] font-semibold text-ink">Add person to {selectedOrg.name}</p>
                <div>
                  <label htmlFor="org-member-email" className="block text-[11.5px] font-medium text-ink-soft">
                    Google email
                  </label>
                  <input
                    id="org-member-email"
                    type="email"
                    value={memberEmail}
                    onChange={(e) => {
                      setError('')
                      setMemberEmail(e.target.value)
                    }}
                    placeholder="Search or enter Gmail…"
                    className={fieldClass}
                  />
                </div>

                {suggestedMembers.length > 0 ? (
                  <div className="rounded-xl border border-line bg-canvas/40 p-2">
                    <p className="px-1 pb-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">
                      Suggested people (1-tap add)
                    </p>
                    <div className="space-y-1">
                      {suggestedMembers.map((person) => (
                        <button
                          key={person.email}
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void addMemberToOrg(
                              person.email,
                              person.name,
                              person.defaultCapacityHours,
                            )
                          }
                          className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-soft"
                        >
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[12px] font-medium text-ink">
                              {person.name || person.email}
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
                      ))}
                    </div>
                  </div>
                ) : null}

                <div className="grid gap-2.5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="org-member-name" className="block text-[11.5px] font-medium text-ink-soft">
                      Display name (optional)
                    </label>
                    <input
                      id="org-member-name"
                      value={memberName}
                      onChange={(e) => setMemberName(e.target.value)}
                      placeholder="e.g. Divya"
                      className={fieldClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="org-member-cap" className="block text-[11.5px] font-medium text-ink-soft">
                      Weekly capacity (hours)
                    </label>
                    <input
                      id="org-member-cap"
                      type="number"
                      min={1}
                      max={100}
                      value={memberCap}
                      onChange={(e) => setMemberCap(e.target.value)}
                      className={fieldClass}
                    />
                  </div>
                </div>

                {error ? (
                  <p role="alert" className="text-[11.5px] font-medium text-danger">
                    {error}
                  </p>
                ) : null}

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="h-9 rounded-xl border border-line px-3.5 text-[12.5px] font-medium text-ink-soft hover:bg-soft"
                  >
                    Done
                  </button>
                  <button
                    type="submit"
                    disabled={busy || !memberEmail.trim()}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-accent px-4 text-[12.5px] font-semibold text-white hover:bg-accent-hover disabled:opacity-40 dark:text-canvas"
                  >
                    <Plus className="size-3.5" strokeWidth={2.2} aria-hidden="true" />
                    Add to org
                  </button>
                </div>
              </form>
              ) : (
                <div className="flex justify-end border-t border-line/70 pt-3">
                  <button
                    type="button"
                    onClick={onClose}
                    className="h-9 rounded-xl border border-line px-3.5 text-[12.5px] font-medium text-ink-soft hover:bg-soft"
                  >
                    Done
                  </button>
                </div>
              )}
            </div>
          ) : null}
        </div>
      </div>

      {confirmDeleteOrg ? (
        <ConfirmDialog
          title={`Delete "${confirmDeleteOrg.name}"?`}
          description="Projects inside this organization will stay intact under No organization."
          confirmLabel="Delete organization"
          confirmTone="danger"
          onConfirm={() => {
            const targetId = confirmDeleteOrg.id
            setConfirmDeleteOrg(null)
            void deleteOrganization(targetId)
          }}
          onCancel={() => setConfirmDeleteOrg(null)}
        />
      ) : null}
    </ModalPortal>
  )
}
