import { ChevronDown, Plus, Search, Sparkles, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import type {
  MoneyDirection,
  MoneyEntry,
  MoneyEntryDraft,
  MoneyKind,
  MoneyMethod,
  SpendCategory,
  UpiApp,
} from '../../data/money/types'
import { aiEnabled, parseQuickMoney } from '../../lib/ai/client'
import { cn } from '../../lib/cn'
import { orderedKinds } from '../../lib/money/aggregate'
import { formatMoney } from '../../lib/money/format'
import { searchIndianBanks, type IndianBank } from '../../lib/money/indian-banks'
import {
  categoryMeta,
  expenseCategories,
  kindMeta,
  methodMeta,
  methods,
  needsPerson,
  upiAppMeta,
  upiApps,
} from '../../lib/money/meta'
import { isOwnedProject } from '../../lib/projects/shared'
import { useDialogFocus } from '../../lib/useDialogFocus'
import { ModalPortal } from '../ui/modal-portal'
import { useAuth } from '../../store/auth-context'
import { useClock } from '../../store/clock-context'
import { useComposer } from '../../store/composer-context'
import { useMoney } from '../../store/money-context'
import { useProjects } from '../../store/projects-context'

const fieldClass =
  'mt-1.5 w-full rounded-xl border border-line bg-canvas/60 px-3 py-2 text-[16px] sm:text-[12.5px] text-ink transition-colors duration-200 focus:border-accent focus:bg-surface'

function Field({ label, htmlFor, children }: { label: string; htmlFor: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="block text-[11.5px] font-medium text-ink-soft">
        {label}
      </label>
      {children}
    </div>
  )
}

const emptyDraft = (
  date: string,
  direction: MoneyDirection,
  kind?: MoneyKind,
  defaultAccountId?: string,
  defaultUpiApp?: UpiApp | '',
): MoneyEntryDraft => ({
  date,
  time: '',
  direction,
  kind: kind ?? (direction === 'in' ? 'salary' : 'expense'),
  category: 'food',
  method: 'upi',
  upiApp: defaultUpiApp ?? '',
  accountId: defaultAccountId ?? '',
  amount: 0,
  note: '',
  person: '',
  projectId: '',
  loanId: '',
})

function buildInitialDraft(
  editing: MoneyEntry | null,
  today: string,
  date: string | null,
  direction: MoneyDirection | null,
  kind: MoneyKind | null,
  defaultAccountId?: string,
  defaultUpiApp?: UpiApp | '',
): MoneyEntryDraft {
  if (editing) {
    return {
      date: editing.date,
      time: editing.time ?? '',
      direction: editing.direction,
      kind: editing.kind,
      category: editing.category ?? 'food',
      method: editing.method,
      upiApp: editing.upiApp ?? '',
      accountId: editing.accountId ?? '',
      amount: editing.amount,
      note: editing.note ?? '',
      person: editing.person ?? '',
      projectId: editing.projectId ?? '',
      loanId: editing.loanId ?? '',
    }
  }

  return emptyDraft(
    date ?? today,
    direction ?? 'out',
    kind ?? undefined,
    defaultAccountId,
    defaultUpiApp,
  )
}

function MoneyComposerPanel({ editing }: { editing: MoneyEntry | null }) {
  const { user } = useAuth()
  const { composer, accounts, closeComposer, addEntry, updateEntry, addAccount } = useMoney()
  const { projects } = useProjects()
  const { notify } = useComposer()
  const { today } = useClock()

  const activeAccounts = useMemo(() => accounts.filter((a) => !a.archived), [accounts])
  const nonCashAccounts = useMemo(
    () => activeAccounts.filter((a) => a.type !== 'cash'),
    [activeAccounts],
  )
  const cashAccounts = useMemo(
    () => activeAccounts.filter((a) => a.type === 'cash'),
    [activeAccounts],
  )
  const defaultAccount = useMemo(
    () => nonCashAccounts.find((a) => a.isDefault) ?? nonCashAccounts[0] ?? null,
    [nonCashAccounts],
  )

  const selectableProjects = useMemo(
    () =>
      projects.filter(
        (project) =>
          isOwnedProject(project, user?.uid) &&
          (!project.archived || project.id === editing?.projectId),
      ),
    [projects, editing?.projectId, user?.uid],
  )

  const [draft, setDraft] = useState<MoneyEntryDraft>(() =>
    buildInitialDraft(
      editing,
      today,
      composer.date,
      composer.direction,
      composer.kind,
      defaultAccount?.id,
      defaultAccount?.linkedUpiApp ?? '',
    ),
  )
  const [error, setError] = useState('')
  const [aiInput, setAiInput] = useState('')
  const [aiBusy, setAiBusy] = useState(false)
  const [expanded, setExpanded] = useState(() => Boolean(editing) || !composer.date)
  const amountRef = useRef<HTMLInputElement>(null)
  const formRef = useRef<HTMLFormElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)

  useDialogFocus(panelRef, true, closeComposer)

  useEffect(() => {
    const focusTimer = window.setTimeout(() => amountRef.current?.focus(), 80)
    return () => window.clearTimeout(focusTimer)
  }, [])

  const [bankQuery, setBankQuery] = useState('')
  const [bankSearchOpen, setBankSearchOpen] = useState(false)

  const matchingIndianBanks = useMemo(() => searchIndianBanks(bankQuery, 6), [bankQuery])

  const handleQuickAddBank = (bank: IndianBank) => {
    const existing = activeAccounts.find(
      (a) =>
        a.name.toLowerCase() === bank.shortName.toLowerCase() ||
        a.bankName?.toLowerCase() === bank.name.toLowerCase() ||
        a.bankName?.toLowerCase() === bank.shortName.toLowerCase(),
    )
    if (existing) {
      patch({ accountId: existing.id })
      setBankQuery('')
      setBankSearchOpen(false)
      return
    }
    const created = addAccount({
      name: bank.shortName,
      bankName: bank.name,
      type: 'bank',
      openingBalance: 0,
      linkedUpiApp: draft.method === 'upi' ? draft.upiApp || '' : '',
      isDefault: activeAccounts.length === 0,
    })
    if (created) {
      patch({ accountId: created.id })
      notify(`Added ${bank.shortName} and selected it.`)
      setBankQuery('')
      setBankSearchOpen(false)
    }
  }

  const patch = (values: Partial<MoneyEntryDraft>) =>
    setDraft((current) => ({ ...current, ...values }))

  const setDirection = (direction: MoneyDirection) => {
    if (draft.direction === direction) return
    patch({ direction, kind: direction === 'in' ? 'salary' : 'expense' })
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()

    if (!Number.isFinite(draft.amount) || draft.amount <= 0) {
      setError('Add an amount — even ₹1 counts.')
      amountRef.current?.focus()
      return
    }

    const kind =
      kindMeta[draft.kind].direction === draft.direction
        ? draft.kind
        : draft.direction === 'in'
          ? 'salary'
          : 'expense'
    const validAccountId =
      draft.method === 'cash'
        ? cashAccounts.some((a) => a.id === draft.accountId)
          ? draft.accountId
          : ''
        : draft.accountId
    const next = { ...draft, kind, accountId: validAccountId }

    if (editing) {
      updateEntry(editing.id, next)
      notify('Entry updated.')
    } else {
      addEntry(next)
      notify(
        next.direction === 'in'
          ? `${formatMoney(next.amount)} recorded as money in.`
          : `${formatMoney(next.amount)} recorded as money out.`,
      )
    }

    closeComposer()
  }

  const kinds = orderedKinds(draft.direction)
  const summary = `${kindMeta[draft.kind].label} · ${methodMeta[draft.method].label}${
    draft.kind === 'expense' ? ` · ${categoryMeta[draft.category].label}` : ''
  }`

  return (
    <ModalPortal>
      <div
        className="fixed inset-0 z-50 flex items-end justify-center sm:items-stretch sm:justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="money-composer-title"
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
              {editing ? 'Edit entry' : 'New entry'}
            </p>
            <h2 id="money-composer-title" className="mt-1 text-[17px] font-semibold tracking-[-0.02em]">
              {editing ? 'Fix the details' : 'What moved?'}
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
            {!editing && aiEnabled ? (
              <div className="mb-3.5 rounded-xl border border-line bg-canvas/50 p-2.5">
                <div className="flex items-center gap-1.5">
                  <Sparkles className="size-3.5 shrink-0 text-accent" strokeWidth={2} aria-hidden="true" />
                  <input
                    type="text"
                    value={aiInput}
                    onChange={(event) => setAiInput(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' && aiInput.trim() && !aiBusy) {
                        event.preventDefault()
                        setAiBusy(true)
                        void parseQuickMoney(
                          aiInput,
                          today,
                          selectableProjects.map((p) => ({ id: p.id, name: p.name })),
                        ).then((res) => {
                          setAiBusy(false)
                          if (!res.ok) {
                            notify(res.error, 'error')
                            return
                          }
                          patch(res.data)
                          setExpanded(true)
                          setAiInput('')
                        })
                      }
                    }}
                    placeholder="Quick fill: e.g. 180 coffee via upi"
                    aria-label="Quick fill money entry with AI"
                    className="min-w-0 flex-1 bg-transparent text-[16px] text-ink placeholder:text-muted/75 focus:outline-none sm:text-[12px]"
                  />
                  <button
                    type="button"
                    disabled={!aiInput.trim() || aiBusy}
                    onClick={() => {
                      setAiBusy(true)
                      void parseQuickMoney(
                        aiInput,
                        today,
                        selectableProjects.map((p) => ({ id: p.id, name: p.name })),
                      ).then((res) => {
                        setAiBusy(false)
                        if (!res.ok) {
                          notify(res.error, 'error')
                          return
                        }
                        patch(res.data)
                        setExpanded(true)
                        setAiInput('')
                      })
                    }}
                    className="inline-flex h-7 shrink-0 items-center rounded-lg bg-accent-soft px-2 text-[11px] font-medium text-accent-ink transition-colors hover:opacity-90 disabled:opacity-40"
                  >
                    {aiBusy ? 'Filling…' : 'Fill'}
                  </button>
                </div>
              </div>
            ) : null}

            <div className="grid grid-cols-2 gap-1 rounded-xl border border-line bg-canvas/50 p-1">
              {(['in', 'out'] as MoneyDirection[]).map((direction) => (
                <button
                  key={direction}
                  type="button"
                  aria-pressed={draft.direction === direction}
                  onClick={() => setDirection(direction)}
                  className={cn(
                    'h-8 rounded-lg text-[12px] font-medium transition-colors duration-200',
                    draft.direction === direction
                      ? direction === 'in'
                        ? 'bg-success-soft text-success shadow-card'
                        : 'bg-danger-soft text-danger shadow-card'
                      : 'text-muted hover:text-ink',
                  )}
                >
                  {direction === 'in' ? 'Money in' : 'Money out'}
                </button>
              ))}
            </div>

            <label htmlFor="money-amount" className="mt-4 block text-[11.5px] font-medium text-ink-soft">
              Amount
            </label>
            <div className="mt-1.5 flex items-center gap-2 rounded-xl border border-line bg-canvas/60 px-3 focus-within:border-accent focus-within:bg-surface">
              <span className="text-[22px] font-medium text-muted" aria-hidden="true">
                ₹
              </span>
              <input
                id="money-amount"
                ref={amountRef}
                type="number"
                inputMode="decimal"
                min={1}
                step={1}
                value={draft.amount || ''}
                onChange={(event) => {
                  setError('')
                  patch({ amount: Number(event.target.value) })
                }}
                placeholder="0"
                className="h-14 w-full bg-transparent text-[28px] font-semibold tracking-[-0.03em] text-ink outline-none placeholder:text-muted/50"
              />
            </div>

            <div className="mt-3.5">
              <Field label="Type" htmlFor="money-kind">
                <select
                  id="money-kind"
                  value={draft.kind}
                  onChange={(event) => {
                    const nextKind = event.target.value as MoneyKind
                    if (nextKind === 'salary' && !editing) {
                      const bankAcc =
                        activeAccounts.find((a) => a.type === 'bank' && a.isDefault) ??
                        activeAccounts.find((a) => a.type === 'bank')
                      patch({
                        kind: nextKind,
                        method: 'bank',
                        upiApp: '',
                        ...(bankAcc ? { accountId: bankAcc.id } : {}),
                      })
                      return
                    }
                    patch({ kind: nextKind })
                  }}
                  className={fieldClass}
                >
                  {kinds.map((kind) => (
                    <option key={kind} value={kind}>
                      {kindMeta[kind].label}
                    </option>
                  ))}
                </select>
              </Field>
            </div>

            {draft.kind === 'expense' ? (
              <div className="mt-3.5">
                <Field label="Category" htmlFor="money-category">
                  <select
                    id="money-category"
                    value={draft.category}
                    onChange={(event) => patch({ category: event.target.value as SpendCategory })}
                    className={fieldClass}
                  >
                    {expenseCategories.map((category) => (
                      <option key={category} value={category}>
                        {categoryMeta[category].label}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
            ) : null}

            <div className="mt-3.5">
              <span className="block text-[11.5px] font-medium text-ink-soft">Paid with</span>
              <div className="mt-1.5 grid grid-cols-4 gap-1 rounded-xl border border-line bg-canvas/50 p-1">
                {methods.map((method) => {
                  const Icon = methodMeta[method].icon
                  return (
                    <button
                      key={method}
                      type="button"
                      aria-pressed={draft.method === method}
                      onClick={() => {
                        const nextMethod = method as MoneyMethod
                        if (nextMethod === 'cash') {
                          const cashAcc =
                            cashAccounts.find((a) => a.isDefault) ?? cashAccounts[0]
                          setBankSearchOpen(false)
                          patch({
                            method: nextMethod,
                            upiApp: '',
                            accountId: cashAcc ? cashAcc.id : '',
                          })
                          return
                        }

                        const currentIsCash = cashAccounts.some((a) => a.id === draft.accountId)
                        if (nextMethod === 'bank') {
                          const bankAcc =
                            nonCashAccounts.find((a) => a.type === 'bank' && a.isDefault) ??
                            nonCashAccounts.find((a) => a.type === 'bank') ??
                            defaultAccount
                          patch({
                            method: nextMethod,
                            upiApp: '',
                            accountId:
                              !draft.accountId || currentIsCash
                                ? (bankAcc?.id ?? '')
                                : draft.accountId,
                          })
                          return
                        }

                        patch({
                          method: nextMethod,
                          ...(currentIsCash || !draft.accountId
                            ? { accountId: defaultAccount?.id ?? '' }
                            : {}),
                        })
                      }}
                      className={cn(
                        'flex h-8 items-center justify-center gap-1 rounded-lg text-[11px] font-medium transition-colors duration-200',
                        draft.method === method
                          ? 'bg-surface text-ink shadow-card'
                          : 'text-muted hover:text-ink',
                      )}
                    >
                      <Icon className="size-3.5" strokeWidth={1.9} aria-hidden="true" />
                      {methodMeta[method].label}
                    </button>
                  )
                })}
              </div>

              {draft.method === 'upi' ? (
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {upiApps.map((app) => {
                    const selected = draft.upiApp === app
                    return (
                      <button
                        key={app}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => {
                          const linked = activeAccounts.find((a) => a.linkedUpiApp === app)
                          patch({
                            upiApp: selected ? '' : app,
                            ...(linked && !selected ? { accountId: linked.id } : {}),
                          })
                        }}
                        className={cn(
                          'h-7 rounded-lg border px-2.5 text-[11px] font-medium transition-colors',
                          selected
                            ? 'border-accent bg-accent-soft text-accent-ink'
                            : 'border-line bg-canvas/60 text-ink-soft hover:bg-soft hover:text-ink',
                        )}
                      >
                        {upiAppMeta[app].label}
                      </button>
                    )
                  })}
                </div>
              ) : null}

              {draft.method === 'cash' ? (
                cashAccounts.length > 0 ? (
                  <div className="mt-2.5">
                    <Field label="Cash wallet" htmlFor="money-account">
                      <select
                        id="money-account"
                        value={
                          cashAccounts.some((a) => a.id === draft.accountId)
                            ? (draft.accountId ?? '')
                            : ''
                        }
                        onChange={(event) => patch({ accountId: event.target.value })}
                        className={fieldClass}
                      >
                        <option value="">No wallet</option>
                        {cashAccounts.map((acc) => (
                          <option key={acc.id} value={acc.id}>
                            {acc.name}
                          </option>
                        ))}
                      </select>
                    </Field>
                  </div>
                ) : null
              ) : (
                <div className="mt-2.5">
                  {nonCashAccounts.length > 0 ? (
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <label
                          htmlFor="money-account"
                          className="block text-[11.5px] font-medium text-ink-soft"
                        >
                          Account
                        </label>
                        <button
                          type="button"
                          onClick={() => setBankSearchOpen((v) => !v)}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-accent hover:underline"
                        >
                          <Plus className="size-3" />
                          {bankSearchOpen ? 'Hide bank search' : 'Add Indian bank'}
                        </button>
                      </div>
                      <select
                        id="money-account"
                        value={draft.accountId ?? ''}
                        onChange={(event) => patch({ accountId: event.target.value })}
                        className={fieldClass}
                      >
                        <option value="">No account</option>
                        {nonCashAccounts.map((acc) => (
                          <option key={acc.id} value={acc.id}>
                            {acc.name}
                            {acc.linkedUpiApp ? ` (${upiAppMeta[acc.linkedUpiApp].label})` : ''}
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : null}

                  {nonCashAccounts.length === 0 || bankSearchOpen ? (
                    <div
                      className={cn(
                        'rounded-xl border border-line bg-canvas/50 p-2.5',
                        nonCashAccounts.length > 0 && 'mt-2',
                      )}
                    >
                      <label
                        htmlFor="composer-bank-search"
                        className="block text-[11px] font-medium text-ink-soft"
                      >
                        {nonCashAccounts.length === 0
                          ? 'No bank saved yet — search & add an Indian bank'
                          : 'Quick-add an Indian bank'}
                      </label>
                      <div className="relative mt-1.5">
                        <Search
                          size={13}
                          className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-ink-mute"
                        />
                        <input
                          id="composer-bank-search"
                          value={bankQuery}
                          onChange={(e) => setBankQuery(e.target.value)}
                          placeholder="Search SBI, HDFC, ICICI, Axis, Kotak…"
                          className="w-full rounded-lg border border-line bg-surface py-1.5 pr-2.5 pl-8 text-[16px] text-ink placeholder:text-ink-mute focus:border-accent sm:text-[12px]"
                        />
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {matchingIndianBanks.length > 0 ? (
                          matchingIndianBanks.map((bank) => (
                            <button
                              key={bank.id}
                              type="button"
                              onClick={() => handleQuickAddBank(bank)}
                              title={`${bank.name} — tap to add & select`}
                              className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-2 py-1 text-[11px] font-medium text-ink-soft transition-colors hover:border-accent/50 hover:text-ink"
                            >
                              <Plus className="size-3 text-accent" />
                              {bank.shortName}
                            </button>
                          ))
                        ) : (
                          <span className="text-[11px] text-ink-mute">
                            No match. Add custom accounts in Money → Accounts.
                          </span>
                        )}
                      </div>
                    </div>
                  ) : null}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setExpanded((current) => !current)}
              aria-expanded={expanded}
              aria-controls="money-details"
              className="mt-4 flex w-full items-center justify-between gap-3 rounded-xl border border-line bg-canvas/40 px-3 py-2.5 text-left transition-colors duration-200 hover:bg-soft/60"
            >
              <span className="truncate text-[12px] font-medium text-ink-soft">{summary}</span>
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
              <div id="money-details" className="animate-fade mt-3.5 space-y-3.5">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Field label="Date" htmlFor="money-date">
                    <input
                      id="money-date"
                      type="date"
                      value={draft.date}
                      onChange={(event) => patch({ date: event.target.value || today })}
                      className={fieldClass}
                    />
                  </Field>
                  <Field label="Time (optional)" htmlFor="money-time">
                    <input
                      id="money-time"
                      type="time"
                      value={draft.time}
                      onChange={(event) => patch({ time: event.target.value })}
                      className={fieldClass}
                    />
                  </Field>
                </div>

                {needsPerson(draft.kind) ? (
                  <Field label="Person" htmlFor="money-person">
                    <input
                      id="money-person"
                      value={draft.person}
                      onChange={(event) => patch({ person: event.target.value })}
                      placeholder="Who is this with?"
                      className={fieldClass}
                    />
                  </Field>
                ) : null}

                <Field label="Project (optional)" htmlFor="money-project">
                  <select
                    id="money-project"
                    value={draft.projectId}
                    onChange={(event) => patch({ projectId: event.target.value })}
                    className={fieldClass}
                  >
                    <option value="">No project</option>
                    {selectableProjects.map((project) => (
                      <option key={project.id} value={project.id}>
                        {project.name}
                      </option>
                    ))}
                  </select>
                </Field>

                <Field label="Note" htmlFor="money-note">
                  <input
                    id="money-note"
                    value={draft.note}
                    onChange={(event) => patch({ note: event.target.value })}
                    placeholder="Optional — a few words is enough"
                    className={fieldClass}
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
                disabled={!draft.amount || draft.amount <= 0}
                className="ml-auto h-9 rounded-xl bg-accent px-4 text-[12.5px] font-semibold text-white transition-all duration-200 hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40 dark:text-canvas"
              >
                {editing ? 'Save changes' : 'Add entry'}
              </button>
            </div>
            <p className="mt-2 hidden text-[10.5px] text-muted sm:block">
              <kbd className="rounded border border-line bg-soft px-1 py-px font-sans text-[10px]">N</kbd>{' '}
              opens this inside Money ·{' '}
              <kbd className="rounded border border-line bg-soft px-1 py-px font-sans text-[10px]">⌘↵</kbd>{' '}
              saves
            </p>
          </footer>
        </form>
      </div>
    </div>
    </ModalPortal>
  )
}

export function MoneyComposer() {
  const { composer, entries } = useMoney()
  if (!composer.open) return null

  const editing = composer.entryId ? entries.find((entry) => entry.id === composer.entryId) ?? null : null
  const panelKey = `${editing?.id ?? 'new'}:${composer.date ?? ''}:${composer.direction ?? ''}:${composer.kind ?? ''}`

  return <MoneyComposerPanel key={panelKey} editing={editing} />
}
