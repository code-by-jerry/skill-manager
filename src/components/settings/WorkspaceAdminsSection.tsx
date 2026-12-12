import { Plus, ShieldCheck, Trash2 } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { adminsApi, type WorkspaceAdmin } from '../../data/admins/repository'
import { SUPER_ADMIN_EMAIL } from '../../lib/auth/allowlist'
import { useAuth } from '../../store/auth-context'
import { useToast } from '../../store/toast-context'
import { Badge } from '../ui/badge'
import { Card, CardHeader } from '../ui/card'
import { ConfirmDialog } from '../ui/confirm-dialog'

const fieldClass =
  'w-full rounded-xl border border-line bg-canvas/60 px-3 py-2 text-[16px] text-ink transition-colors duration-200 focus:border-accent focus:bg-surface sm:text-[12.5px]'

export function WorkspaceAdminsSection() {
  const { isSuperAdmin } = useAuth()
  const { notify } = useToast()
  const [admins, setAdmins] = useState<WorkspaceAdmin[]>([])
  const [emailInput, setEmailInput] = useState('')
  const [nameInput, setNameInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null)

  useEffect(() => {
    if (isSuperAdmin) {
      void adminsApi.ensureDefaultAdmins()
    }
    const unsubscribe = adminsApi.subscribe(
      (loaded) => setAdmins(loaded),
      () => {},
    )
    return () => unsubscribe()
  }, [isSuperAdmin])

  const handleAdd = async (event: FormEvent) => {
    event.preventDefault()
    if (!isSuperAdmin || busy) return
    setError('')
    setBusy(true)
    try {
      await adminsApi.add(emailInput, nameInput)
      notify(`${emailInput.trim().toLowerCase()} added as Admin.`)
      setEmailInput('')
      setNameInput('')
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not add admin.'
      setError(msg)
    } finally {
      setBusy(false)
    }
  }

  const handleRemove = async (email: string) => {
    setConfirmRemove(null)
    setBusy(true)
    try {
      await adminsApi.remove(email)
      notify(`Removed ${email} from Admins.`)
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not remove admin.', 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="mt-4">
      <CardHeader
        title="Workspace access"
        description={
          isSuperAdmin
            ? 'Super Admin can add or remove Admins dynamically across Projects, Money, and Study.'
            : 'Admins have full access across all workspaces. Only the Super Admin can add or remove Admins.'
        }
        action={
          <Badge tone={isSuperAdmin ? 'accent' : 'info'}>
            <ShieldCheck className="size-3" strokeWidth={2} aria-hidden="true" />
            {isSuperAdmin ? 'Super Admin' : 'Admin'}
          </Badge>
        }
      />

      <div className="space-y-3 px-5 pb-5 pt-3">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-canvas/50 px-3 py-2.5">
          <div className="min-w-0">
            <p className="truncate text-[12.5px] font-medium text-ink">{SUPER_ADMIN_EMAIL}</p>
            <p className="text-[11px] text-muted">Root Super Admin · Full control</p>
          </div>
          <Badge tone="accent">Super Admin</Badge>
        </div>

        {admins.map((admin) => (
          <div
            key={admin.email}
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-canvas/40 px-3 py-2.5"
          >
            <div className="min-w-0 flex-1">
              <p className="truncate text-[12.5px] font-medium text-ink">
                {admin.name ? `${admin.name} (${admin.email})` : admin.email}
              </p>
              <p className="text-[11px] text-muted">Admin · All workspaces</p>
            </div>
            <div className="flex items-center gap-2">
              <Badge tone="info">Admin</Badge>
              {isSuperAdmin ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirmRemove(admin.email)}
                  aria-label={`Remove admin ${admin.email}`}
                  className="grid size-8 place-items-center rounded-lg text-muted transition-colors hover:bg-danger-soft hover:text-danger disabled:opacity-40"
                >
                  <Trash2 className="size-3.5" strokeWidth={1.9} aria-hidden="true" />
                </button>
              ) : null}
            </div>
          </div>
        ))}

        {isSuperAdmin ? (
          <form onSubmit={handleAdd} className="space-y-2.5 border-t border-line/70 pt-3">
            <div className="grid gap-2 sm:grid-cols-2">
              <input
                type="email"
                value={emailInput}
                onChange={(event) => {
                  setError('')
                  setEmailInput(event.target.value)
                }}
                placeholder="New admin Google email"
                aria-label="New admin Google email"
                disabled={busy}
                className={fieldClass}
              />
              <input
                type="text"
                value={nameInput}
                onChange={(event) => setNameInput(event.target.value)}
                placeholder="Name (optional)"
                aria-label="Admin name"
                disabled={busy}
                className={fieldClass}
              />
            </div>

            {error ? (
              <p role="alert" className="text-[11.5px] font-medium text-danger">
                {error}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={busy || !emailInput.trim()}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-accent px-3.5 text-[12.5px] font-semibold text-white transition-colors hover:bg-accent-hover disabled:opacity-40 dark:text-canvas"
            >
              <Plus className="size-3.5" strokeWidth={2.2} aria-hidden="true" />
              {busy ? 'Adding…' : 'Add admin'}
            </button>
          </form>
        ) : null}
      </div>

      {confirmRemove ? (
        <ConfirmDialog
          title={`Remove admin "${confirmRemove}"?`}
          description="They will lose Admin access to Money, Study, and full-account tools unless listed in environment allowlist."
          confirmLabel="Remove admin"
          confirmTone="danger"
          onConfirm={() => void handleRemove(confirmRemove)}
          onCancel={() => setConfirmRemove(null)}
        />
      ) : null}
    </Card>
  )
}
