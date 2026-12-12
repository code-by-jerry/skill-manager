import { Database, Download, FolderSync, HardDriveUpload, Sparkles, Trash2, Upload, X } from 'lucide-react'
import { useRef, useState } from 'react'
import {
  clearAllUserDataFromCloud,
  exportAllDataJson,
  hasAnyCloudData,
  importBrowserDataToCloud,
  importJsonBackupToCloud,
  inspectBrowserLocalStorage,
  loadDemoDataToCloud,
  parseJsonBackup,
  removeDemoDataFromCloud,
  type BrowserImportPreview,
  type JsonBackupPayload,
} from '../../data/backup'
import {
  deleteLegacyProjectsCopies,
  inspectLegacyProjectsMigration,
  migrateLegacyProjectsToShared,
  type ProjectMigrationPreview,
} from '../../data/projects/migration'
import { useDialogFocus } from '../../lib/useDialogFocus'
import { ModalPortal } from '../ui/modal-portal'
import { useComposer } from '../../store/composer-context'
import { Badge } from '../ui/badge'
import { Card, CardHeader } from '../ui/card'
import { Checkbox } from '../ui/checkbox'
import { ConfirmDialog } from '../ui/confirm-dialog'

type ActiveDialog =
  | null
  | { type: 'load-demo'; hasExisting: boolean }
  | { type: 'remove-demo' }
  | { type: 'import-json'; payload: JsonBackupPayload; summary: string }
  | { type: 'clear-all' }
  | { type: 'delete-legacy-projects'; counts: { projects: number; tasks: number } }

function ClearAllDialog({
  busy,
  onConfirm,
  onCancel,
}: {
  busy: boolean
  onConfirm: () => void
  onCancel: () => void
}) {
  const [typed, setTyped] = useState('')
  const confirmed = typed.trim() === 'DELETE'
  const dialogRef = useRef<HTMLDivElement>(null)

  useDialogFocus(dialogRef, true, () => {
    if (!busy) onCancel()
  })

  return (
    <ModalPortal>
      <div
        className="fixed inset-0 z-50 grid place-items-center p-4"
        role="alertdialog"
      aria-modal="true"
      aria-labelledby="clear-all-title"
    >
      <button
        type="button"
        tabIndex={-1}
        aria-label="Cancel"
        onClick={() => {
          if (!busy) onCancel()
        }}
        className="animate-fade absolute inset-0 cursor-default bg-ink/20 backdrop-blur-[2px]"
      />

      <div
        ref={dialogRef}
        tabIndex={-1}
        className="animate-rise relative max-h-[88dvh] w-full max-w-[400px] overflow-y-auto rounded-card border border-line bg-surface p-5 shadow-lift"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="clear-all-title" className="text-[16px] font-semibold tracking-[-0.02em] text-ink">
              Clear all cloud data?
            </h2>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-soft">
              This permanently deletes all your private Study and Money records, plus any shared
              Projects you own (removing any team&apos;s access to them). Your browser localStorage
              is not touched.
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            aria-label="Close"
            className="grid size-8 shrink-0 place-items-center rounded-xl text-muted transition-colors hover:bg-soft hover:text-ink disabled:opacity-40"
          >
            <X className="size-4" strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        <label htmlFor="confirm-delete-input" className="mt-4 block text-[11.5px] font-medium text-ink-soft">
          Type <code className="rounded bg-soft px-1 py-px text-danger">DELETE</code> to confirm
        </label>
        <input
          id="confirm-delete-input"
          autoFocus
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          placeholder="DELETE"
          autoComplete="off"
          className="mt-1.5 w-full rounded-xl border border-line bg-canvas/60 px-3 py-2 text-[13px] text-ink focus:border-danger focus:bg-surface"
        />

        <div className="mt-5 flex items-center gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="h-9 rounded-xl border border-line px-3.5 text-[12.5px] font-medium text-ink-soft transition-colors hover:bg-soft hover:text-ink disabled:opacity-40"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!confirmed || busy}
            onClick={onConfirm}
            className="ml-auto h-9 rounded-xl bg-danger px-4 text-[12.5px] font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {busy ? 'Clearing…' : 'Clear all data'}
          </button>
        </div>
      </div>
    </div>
    </ModalPortal>
  )
}

function BrowserImportDialog({
  preview,
  busy,
  progress,
  onClose,
  onImport,
}: {
  preview: BrowserImportPreview
  busy: boolean
  progress: { done: number; total: number } | null
  onClose: () => void
  onImport: (selected: { study: boolean; money: boolean; projects: boolean }) => void
}) {
  const [selected, setSelected] = useState({
    study: preview.study.valid && !preview.study.looksLikeUntouchedDemo,
    money: preview.money.valid && !preview.money.looksLikeUntouchedDemo,
    projects: preview.projects.valid && !preview.projects.looksLikeUntouchedDemo,
  })
  const dialogRef = useRef<HTMLDivElement>(null)

  useDialogFocus(dialogRef, true, () => {
    if (!busy) onClose()
  })

  const anySelected = selected.study || selected.money || selected.projects
  const rows: Array<{
    key: 'study' | 'money' | 'projects'
    title: string
    storageKey: string
    info: BrowserImportPreview['study' | 'money' | 'projects']
  }> = [
    { key: 'projects', title: 'Projects', storageKey: 'loop-projects-v1', info: preview.projects },
    { key: 'money', title: 'Money', storageKey: 'loop-money-v1', info: preview.money },
    { key: 'study', title: 'Study', storageKey: 'loop-study-v1', info: preview.study },
  ]

  return (
    <ModalPortal>
      <div
        className="fixed inset-0 z-50 grid place-items-center p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="browser-import-title"
    >
      <button
        type="button"
        tabIndex={-1}
        aria-label="Close"
        onClick={() => {
          if (!busy) onClose()
        }}
        className="animate-fade absolute inset-0 cursor-default bg-ink/20 backdrop-blur-[2px]"
      />

      <div
        ref={dialogRef}
        tabIndex={-1}
        className="animate-rise relative max-h-[88dvh] w-full max-w-[460px] overflow-y-auto rounded-card border border-line bg-surface p-5 shadow-lift"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-muted">
              Browser migration
            </p>
            <h2 id="browser-import-title" className="mt-1 text-[17px] font-semibold tracking-[-0.02em]">
              Import data from this browser
            </h2>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            aria-label="Close"
            className="grid size-8 shrink-0 place-items-center rounded-xl text-muted transition-colors hover:bg-soft hover:text-ink disabled:opacity-40"
          >
            <X className="size-4" strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        <p className="mt-2 text-[12px] leading-relaxed text-ink-soft">
          Select which modules to copy to Firestore. Existing document IDs are reused so importing
          twice creates no duplicates, and your browser storage is left intact.
        </p>

        {preview.migration.localImportDone ? (
          <p className="mt-2.5 rounded-xl border border-line bg-canvas/70 px-3 py-2 text-[11px] text-muted">
            Previously imported
            {preview.migration.at
              ? ` on ${new Date(preview.migration.at).toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                })}`
              : ''}
            . Importing again updates matching IDs cleanly.
          </p>
        ) : null}

        <ul className="mt-3.5 space-y-2">
          {rows.map((row) => (
            <li
              key={row.key}
              className="flex items-start gap-3 rounded-xl border border-line bg-canvas/40 px-3 py-2.5"
            >
              <div className="pt-0.5">
                <Checkbox
                  checked={selected[row.key]}
                  onChange={() => {
                    if (!row.info.valid || busy) return
                    setSelected((curr) => ({ ...curr, [row.key]: !curr[row.key] }))
                  }}
                  label={`Import ${row.title}`}
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[12.5px] font-medium text-ink">{row.title}</span>
                  <code className="rounded bg-soft px-1 py-px text-[10px] text-muted">
                    {row.storageKey}
                  </code>
                  {row.info.looksLikeUntouchedDemo ? (
                    <Badge tone="warning">Looks like untouched demo data</Badge>
                  ) : null}
                  {row.info.present && !row.info.valid ? (
                    <Badge tone="danger">Invalid</Badge>
                  ) : null}
                </div>
                <p className="mt-0.5 text-[11px] text-muted">
                  {row.info.error ? row.info.error : row.info.countsLabel}
                </p>
              </div>
            </li>
          ))}
        </ul>

        {progress ? (
          <p className="mt-3 text-[11.5px] font-medium tabular-nums text-accent-ink" role="status">
            Writing {progress.done} of {progress.total} documents…
          </p>
        ) : null}

        <div className="mt-5 flex items-center gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="h-9 rounded-xl border border-line px-3.5 text-[12.5px] font-medium text-ink-soft transition-colors hover:bg-soft hover:text-ink disabled:opacity-40"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!anySelected || busy}
            onClick={() => onImport(selected)}
            className="ml-auto h-9 rounded-xl bg-accent px-4 text-[12.5px] font-semibold text-white transition-all hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40 dark:text-[#15132e]"
          >
            {busy ? 'Importing…' : 'Import selected'}
          </button>
        </div>
      </div>
    </div>
    </ModalPortal>
  )
}

export function DataToolsSection() {
  const { notify } = useComposer()
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const [dialog, setDialog] = useState<ActiveDialog>(null)
  const [browserPreview, setBrowserPreview] = useState<BrowserImportPreview | null>(null)
  const [projectsMigration, setProjectsMigration] = useState<ProjectMigrationPreview | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const runTask = async (fn: () => Promise<void>) => {
    setBusy(true)
    setProgress(null)
    try {
      await fn()
    } catch {
      notify('Data operation failed. Please try again.', 'error')
    } finally {
      setBusy(false)
      setProgress(null)
    }
  }

  const handleOpenLoadDemo = () => {
    void runTask(async () => {
      const hasExisting = await hasAnyCloudData()
      setDialog({ type: 'load-demo', hasExisting })
    })
  }

  const handleConfirmLoadDemo = (force: boolean) => {
    setDialog(null)
    void runTask(async () => {
      const result = await loadDemoDataToCloud({
        force,
        onProgress: (done, total) => setProgress({ done, total }),
      })
      if (result.status === 'needs-confirm') {
        setDialog({ type: 'load-demo', hasExisting: true })
        return
      }
      notify(`Loaded ${result.count} demo records.`)
    })
  }

  const handleConfirmRemoveDemo = () => {
    setDialog(null)
    void runTask(async () => {
      const removed = await removeDemoDataFromCloud((done, total) => setProgress({ done, total }))
      notify(removed > 0 ? `Removed ${removed} demo records.` : 'No demo data found.')
    })
  }

  const handleInspectBrowser = () => {
    void runTask(async () => {
      const preview = await inspectBrowserLocalStorage()
      setBrowserPreview(preview)
    })
  }

  const handleImportBrowser = (selected: { study: boolean; money: boolean; projects: boolean }) => {
    if (!browserPreview) return
    void runTask(async () => {
      const result = await importBrowserDataToCloud(browserPreview, selected, (done, total) =>
        setProgress({ done, total }),
      )
      setBrowserPreview(null)
      notify(`Imported ${result.count} records from this browser.`)
    })
  }

  const handleExportJson = () => {
    void runTask(async () => {
      const count = await exportAllDataJson()
      notify(`Exported ${count} records to JSON.`)
    })
  }

  const handlePickJsonFile = async (file: File | undefined) => {
    if (!file) return
    const text = await file.text()
    const parsed = parseJsonBackup(text)
    if (!parsed.valid || !parsed.payload || !parsed.summary) {
      notify(parsed.error ?? 'Invalid JSON backup.', 'error')
      return
    }
    setDialog({ type: 'import-json', payload: parsed.payload, summary: parsed.summary })
  }

  const handleConfirmImportJson = (payload: JsonBackupPayload) => {
    setDialog(null)
    void runTask(async () => {
      const count = await importJsonBackupToCloud(payload, (done, total) =>
        setProgress({ done, total }),
      )
      notify(`Restored ${count} records from JSON backup.`)
    })
  }

  const handleConfirmClearAll = () => {
    void runTask(async () => {
      const count = await clearAllUserDataFromCloud((done, total) => setProgress({ done, total }))
      setDialog(null)
      notify(count > 0 ? `Cleared ${count} cloud records.` : 'Your cloud account is already empty.')
    })
  }

  const handleInspectProjectsMigration = () => {
    void runTask(async () => {
      const preview = await inspectLegacyProjectsMigration()
      setProjectsMigration(preview)
    })
  }

  const handleRunProjectsMigration = () => {
    void runTask(async () => {
      const result = await migrateLegacyProjectsToShared((done, total) =>
        setProgress({ done, total }),
      )
      const updatedPreview = await inspectLegacyProjectsMigration()
      setProjectsMigration(updatedPreview)
      notify(
        result.projectsCreated > 0 || result.tasksCreated > 0
          ? `Moved ${result.projectsCreated} projects and ${result.tasksCreated} tasks to shared Projects.`
          : 'All projects are already present in shared Projects.',
      )
    })
  }

  const handleConfirmDeleteLegacyProjects = () => {
    setDialog(null)
    void runTask(async () => {
      const deleted = await deleteLegacyProjectsCopies((done, total) =>
        setProgress({ done, total }),
      )
      const updatedPreview = await inspectLegacyProjectsMigration()
      setProjectsMigration(updatedPreview)
      notify(`Deleted ${deleted} old project and task copies.`)
    })
  }

  return (
    <Card className="mt-4">
      <CardHeader
        title="Data"
        description="Manage demo records, migrate older browser data, or back up your account."
      />

      <div className="space-y-4 px-5 pb-5 pt-4">
        {progress ? (
          <div
            role="status"
            className="rounded-xl border border-line bg-canvas/70 px-3.5 py-2 text-[12px] font-medium tabular-nums text-accent-ink"
          >
            Syncing {progress.done} of {progress.total} documents…
          </div>
        ) : null}

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-line bg-canvas/40 p-3.5">
            <div className="flex items-center gap-2 text-[12.5px] font-medium text-ink">
              <Sparkles className="size-3.5 text-muted" strokeWidth={1.9} aria-hidden="true" />
              Sample data
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-muted">
              Populate Projects, Money and Study with demo records, or remove only those marked as
              demo.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={handleOpenLoadDemo}
                className="inline-flex h-8 items-center rounded-lg border border-line bg-surface px-3 text-[11.5px] font-medium text-ink transition-colors hover:bg-soft disabled:opacity-40"
              >
                Load demo data
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => setDialog({ type: 'remove-demo' })}
                className="inline-flex h-8 items-center rounded-lg border border-line px-3 text-[11.5px] font-medium text-ink-soft transition-colors hover:bg-soft hover:text-ink disabled:opacity-40"
              >
                Remove demo data
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-line bg-canvas/40 p-3.5">
            <div className="flex items-center gap-2 text-[12.5px] font-medium text-ink">
              <HardDriveUpload className="size-3.5 text-muted" strokeWidth={1.9} aria-hidden="true" />
              Browser migration
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-muted">
              Inspect older data stored in this browser and copy selected modules into Firestore.
            </p>
            <div className="mt-3">
              <button
                type="button"
                disabled={busy}
                onClick={handleInspectBrowser}
                className="inline-flex h-8 items-center rounded-lg border border-line bg-surface px-3 text-[11.5px] font-medium text-ink transition-colors hover:bg-soft disabled:opacity-40"
              >
                Import data from this browser
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-line bg-canvas/40 p-3.5">
            <div className="flex items-center gap-2 text-[12.5px] font-medium text-ink">
              <Database className="size-3.5 text-muted" strokeWidth={1.9} aria-hidden="true" />
              JSON backup
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-muted">
              Download all cloud collections as a single JSON file, or restore from a saved backup.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={handleExportJson}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-[11.5px] font-medium text-ink transition-colors hover:bg-soft disabled:opacity-40"
              >
                <Download className="size-3" strokeWidth={2} aria-hidden="true" />
                Export all data (JSON)
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line px-3 text-[11.5px] font-medium text-ink-soft transition-colors hover:bg-soft hover:text-ink disabled:opacity-40"
              >
                <Upload className="size-3" strokeWidth={2} aria-hidden="true" />
                Import from JSON backup
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0]
                  event.target.value = ''
                  void handlePickJsonFile(file)
                }}
              />
            </div>
          </div>

          <div className="rounded-xl border border-line bg-canvas/40 p-3.5 sm:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[12.5px] font-medium text-ink">
                <FolderSync className="size-3.5 text-muted" strokeWidth={1.9} aria-hidden="true" />
                Move my projects to shared projects
              </div>
              {projectsMigration ? (
                <Badge tone={projectsMigration.verifiedMatches ? 'success' : 'neutral'}>
                  {projectsMigration.legacyProjectCount === 0
                    ? 'No old copies'
                    : projectsMigration.verifiedMatches
                      ? 'Verified match'
                      : `${projectsMigration.pendingProjectsCount} pending`}
                </Badge>
              ) : null}
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-muted">
              Copy older personal projects from <code className="rounded bg-soft px-1 py-px">users/{'{uid}'}</code> into the shared top-level <code className="rounded bg-soft px-1 py-px">projects</code> collection with sequential task codes. Old documents stay untouched until you confirm cleanup.
            </p>

            {projectsMigration ? (
              <div className="mt-3 rounded-xl border border-line bg-surface px-3.5 py-2.5 text-[11.5px] text-ink-soft">
                <p>
                  Old copies: <strong className="text-ink">{projectsMigration.legacyProjectCount}</strong> projects ·{' '}
                  <strong className="text-ink">{projectsMigration.legacyTaskCount}</strong> tasks
                </p>
                <p className="mt-0.5">
                  Shared projects owned by you: <strong className="text-ink">{projectsMigration.sharedOwnedProjectCount}</strong> projects ·{' '}
                  <strong className="text-ink">{projectsMigration.sharedOwnedTaskCount}</strong> tasks
                </p>
                {projectsMigration.legacyProjectCount > 0 && !projectsMigration.verifiedMatches ? (
                  <p className="mt-1 text-[11px] text-warning">
                    {projectsMigration.pendingProjectsCount} projects and {projectsMigration.pendingTasksCount} tasks still need copying before old copies can be deleted.
                  </p>
                ) : null}
                {projectsMigration.verifiedMatches ? (
                  <p className="mt-1 text-[11px] text-success">
                    Verified: every old project and task ID exists in shared Projects.
                  </p>
                ) : null}
              </div>
            ) : null}

            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={handleInspectProjectsMigration}
                className="inline-flex h-8 items-center rounded-lg border border-line bg-surface px-3 text-[11.5px] font-medium text-ink transition-colors hover:bg-soft disabled:opacity-40"
              >
                {projectsMigration ? 'Re-check counts' : 'Move my projects to shared projects'}
              </button>
              {projectsMigration &&
              (projectsMigration.pendingProjectsCount > 0 ||
                projectsMigration.pendingTasksCount > 0) ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleRunProjectsMigration}
                  className="inline-flex h-8 items-center rounded-lg bg-accent px-3 text-[11.5px] font-semibold text-white transition-colors hover:bg-accent-hover disabled:opacity-40 dark:text-canvas"
                >
                  Start move ({projectsMigration.pendingProjectsCount} projects, {projectsMigration.pendingTasksCount} tasks)
                </button>
              ) : null}
              {projectsMigration &&
              projectsMigration.migrationDone &&
              projectsMigration.verifiedMatches &&
              projectsMigration.legacyProjectCount + projectsMigration.legacyTaskCount > 0 ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    setDialog({
                      type: 'delete-legacy-projects',
                      counts: {
                        projects: projectsMigration.legacyProjectCount,
                        tasks: projectsMigration.legacyTaskCount,
                      },
                    })
                  }
                  className="inline-flex h-8 items-center rounded-lg border border-danger/30 px-3 text-[11.5px] font-medium text-danger transition-colors hover:bg-danger-soft disabled:opacity-40"
                >
                  Delete old copies
                </button>
              ) : null}
            </div>
          </div>

          <div className="rounded-xl border border-danger/20 bg-danger-soft/30 p-3.5 sm:col-span-2">
            <div className="flex items-center gap-2 text-[12.5px] font-medium text-danger">
              <Trash2 className="size-3.5" strokeWidth={1.9} aria-hidden="true" />
              Danger zone
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-muted">
              Delete every cloud document for Projects, Money and Study under your account.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled
                aria-disabled="true"
                className="inline-flex h-8 cursor-not-allowed items-center rounded-lg border border-danger/30 bg-surface px-3 text-[11.5px] font-medium text-danger opacity-45"
              >
                Clear all my data
              </button>
              <span className="text-[11px] text-muted">
                Temporarily disabled for safety.
              </span>
            </div>
          </div>
        </div>
      </div>

      {dialog?.type === 'load-demo' ? (
        <ConfirmDialog
          title={dialog.hasExisting ? 'Your account already has data' : 'Load demo data?'}
          description={
            dialog.hasExisting
              ? 'Loading demo data will mix sample items, transactions and projects with your existing records. You can remove demo-tagged records later, or cancel now.'
              : 'This writes sample Projects, Money and Study records to your cloud account so you can explore the app.'
          }
          confirmLabel={dialog.hasExisting ? 'Load anyway' : 'Load demo data'}
          confirmTone={dialog.hasExisting ? 'danger' : 'accent'}
          cancelLabel="Cancel"
          onConfirm={() => handleConfirmLoadDemo(dialog.hasExisting)}
          onCancel={() => setDialog(null)}
        />
      ) : null}

      {dialog?.type === 'remove-demo' ? (
        <ConfirmDialog
          title="Remove demo data?"
          description="Only records tagged as demo data will be deleted. Anything you created yourself stays untouched."
          confirmLabel="Remove demo data"
          confirmTone="danger"
          cancelLabel="Keep it"
          onConfirm={handleConfirmRemoveDemo}
          onCancel={() => setDialog(null)}
        />
      ) : null}

      {dialog?.type === 'import-json' ? (
        <ConfirmDialog
          title="Replace cloud data with backup?"
          description={`This replaces your current cloud records (${dialog.summary}) using the original document IDs from the backup.`}
          confirmLabel="Restore backup"
          confirmTone="danger"
          cancelLabel="Cancel"
          onConfirm={() => handleConfirmImportJson(dialog.payload)}
          onCancel={() => setDialog(null)}
        />
      ) : null}

      {dialog?.type === 'clear-all' ? (
        <ClearAllDialog
          busy={busy}
          onConfirm={handleConfirmClearAll}
          onCancel={() => setDialog(null)}
        />
      ) : null}

      {dialog?.type === 'delete-legacy-projects' ? (
        <ConfirmDialog
          title="Delete old project copies?"
          description={`Verified that all ${dialog.counts.projects} projects and ${dialog.counts.tasks} tasks are safely copied to shared Projects. This permanently removes only the old copies under users/{uid}.`}
          confirmLabel="Delete old copies"
          confirmTone="danger"
          cancelLabel="Keep both"
          onConfirm={handleConfirmDeleteLegacyProjects}
          onCancel={() => setDialog(null)}
        />
      ) : null}

      {browserPreview ? (
        <BrowserImportDialog
          preview={browserPreview}
          busy={busy}
          progress={progress}
          onClose={() => setBrowserPreview(null)}
          onImport={handleImportBrowser}
        />
      ) : null}
    </Card>
  )
}
