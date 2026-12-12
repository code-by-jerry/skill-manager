import { X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import type { Loan, LoanDraft, LoanStatus } from '../../data/money/types'
import { cn } from '../../lib/cn'
import { upiAppMeta } from '../../lib/money/meta'
import { useDialogFocus } from '../../lib/useDialogFocus'
import { ModalPortal } from '../ui/modal-portal'
import { useClock } from '../../store/clock-context'
import { useMoney } from '../../store/money-context'

const fieldClass =
  'h-9 w-full rounded-xl border border-line bg-surface px-3 text-[16px] text-ink placeholder:text-muted/70 transition-colors focus-visible:border-accent focus-visible:outline-none sm:text-[12.5px]'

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
    <label htmlFor={htmlFor} className="block">
      <span className="mb-1.5 block text-[11px] font-medium text-muted">{label}</span>
      {children}
    </label>
  )
}

interface LoanDialogProps {
  loan: Loan | null
  onClose: () => void
  onSave: (draft: LoanDraft) => void
}

export function LoanDialog({ loan, onClose, onSave }: LoanDialogProps) {
  const { today } = useClock()
  const { accounts } = useMoney()
  const nonCashAccounts = useMemo(
    () => accounts.filter((a) => !a.archived && a.type !== 'cash'),
    [accounts],
  )
  const [draft, setDraft] = useState<LoanDraft>(() =>
    loan
      ? {
          name: loan.name,
          lender: loan.lender,
          principal: loan.principal,
          emiAmount: loan.emiAmount,
          firstEmiAmount: loan.firstEmiAmount,
          isVariable: loan.isVariable,
          customAmounts: loan.customAmounts,
          accountId: loan.accountId ?? '',
          dayOfMonth: loan.dayOfMonth,
          totalEmis: loan.totalEmis,
          paidEmis: loan.paidEmis,
          startDate: loan.startDate,
          status: loan.status,
        }
      : {
          name: '',
          lender: '',
          principal: 0,
          emiAmount: 0,
          firstEmiAmount: undefined,
          isVariable: false,
          accountId: '',
          dayOfMonth: 5,
          totalEmis: 12,
          paidEmis: 0,
          startDate: today,
          status: 'active',
        },
  )
  const [error, setError] = useState('')
  const nameRef = useRef<HTMLInputElement>(null)
  const formRef = useRef<HTMLFormElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)

  useDialogFocus(panelRef, true, onClose)

  useEffect(() => {
    const timer = window.setTimeout(() => nameRef.current?.focus(), 80)
    return () => window.clearTimeout(timer)
  }, [])

  const patch = (values: Partial<LoanDraft>) =>
    setDraft((current) => ({ ...current, ...values }))

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()

    if (!draft.name.trim()) {
      setError('Give this loan a short name.')
      nameRef.current?.focus()
      return
    }
    if (!Number.isFinite(draft.principal) || draft.principal <= 0) {
      setError('Enter the loan principal in whole rupees.')
      return
    }
    if (!Number.isFinite(draft.emiAmount) || draft.emiAmount <= 0) {
      setError('Enter a monthly EMI amount.')
      return
    }
    if (!Number.isFinite(draft.totalEmis) || draft.totalEmis < 1) {
      setError('Total EMIs must be at least 1.')
      return
    }
    if (!Number.isFinite(draft.dayOfMonth) || draft.dayOfMonth < 1 || draft.dayOfMonth > 31) {
      setError('Due day must be between 1 and 31.')
      return
    }
    if (!Number.isFinite(draft.paidEmis) || draft.paidEmis < 0 || draft.paidEmis > draft.totalEmis) {
      setError('Paid EMIs must be between 0 and total EMIs.')
      return
    }

    onSave({
      ...draft,
      name: draft.name.trim(),
      lender: draft.lender.trim(),
      principal: Math.round(draft.principal),
      emiAmount: Math.round(draft.emiAmount),
      dayOfMonth: Math.round(draft.dayOfMonth),
      totalEmis: Math.round(draft.totalEmis),
      paidEmis: Math.round(draft.paidEmis),
      status: draft.paidEmis >= draft.totalEmis ? 'closed' : draft.status,
    })
    onClose()
  }

  return (
    <ModalPortal>
      <div
        className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="loan-dialog-title"
    >
      <button
        type="button"
        aria-label="Close without saving"
        tabIndex={-1}
        onClick={onClose}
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
        className="animate-slide-in relative flex h-full w-full flex-col border-l border-line bg-surface shadow-lift sm:max-w-[440px]"
      >
        <header className="flex items-start justify-between gap-4 border-b border-line/70 px-5 py-4">
          <div className="min-w-0">
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-muted">
              {loan ? 'Edit loan' : 'New loan'}
            </p>
            <h2 id="loan-dialog-title" className="mt-1 text-[17px] font-semibold tracking-[-0.02em]">
              {loan ? 'Update loan details' : 'Track an EMI loan'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="grid size-8 place-items-center rounded-lg text-muted transition-colors hover:bg-soft hover:text-ink"
          >
            <X className="size-4" strokeWidth={1.9} />
          </button>
        </header>

        <form ref={formRef} onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5">
            <Field label="Loan name" htmlFor="loan-name">
              <input
                ref={nameRef}
                id="loan-name"
                value={draft.name}
                onChange={(event) => {
                  setError('')
                  patch({ name: event.target.value })
                }}
                placeholder="Two-wheeler loan, Laptop EMI..."
                className={fieldClass}
              />
            </Field>

            <Field label="Lender (optional)" htmlFor="loan-lender">
              <input
                id="loan-lender"
                value={draft.lender}
                onChange={(event) => patch({ lender: event.target.value })}
                placeholder="HDFC, Axis Card, Bajaj..."
                className={fieldClass}
              />
            </Field>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Principal (₹)" htmlFor="loan-principal">
                <input
                  id="loan-principal"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  step={1}
                  value={draft.principal || ''}
                  onChange={(event) => {
                    setError('')
                    const parsed = Number.parseInt(event.target.value, 10)
                    patch({ principal: Number.isNaN(parsed) ? 0 : Math.max(0, parsed) })
                  }}
                  placeholder="100000"
                  className={cn(fieldClass, 'tabular-nums')}
                />
              </Field>

              <Field label="Regular EMI amount (₹)" htmlFor="loan-emi">
                <input
                  id="loan-emi"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  step={1}
                  value={draft.emiAmount || ''}
                  onChange={(event) => {
                    setError('')
                    const parsed = Number.parseInt(event.target.value, 10)
                    patch({ emiAmount: Number.isNaN(parsed) ? 0 : Math.max(0, parsed) })
                  }}
                  placeholder="8400"
                  className={cn(fieldClass, 'tabular-nums')}
                />
              </Field>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="1st month mandatory pay (₹, optional)" htmlFor="loan-first-emi">
                <input
                  id="loan-first-emi"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  step={1}
                  value={draft.firstEmiAmount || ''}
                  onChange={(event) => {
                    setError('')
                    const parsed = Number.parseInt(event.target.value, 10)
                    patch({
                      firstEmiAmount:
                        Number.isNaN(parsed) || parsed <= 0 ? undefined : Math.round(parsed),
                    })
                  }}
                  placeholder="Same as regular EMI"
                  className={cn(fieldClass, 'tabular-nums')}
                />
              </Field>

              {nonCashAccounts.length > 0 ? (
                <Field label="Default bank account (optional)" htmlFor="loan-account">
                  <select
                    id="loan-account"
                    value={draft.accountId ?? ''}
                    onChange={(event) => patch({ accountId: event.target.value })}
                    className={fieldClass}
                  >
                    <option value="">Choose when paying</option>
                    {nonCashAccounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.name}
                        {acc.linkedUpiApp ? ` (${upiAppMeta[acc.linkedUpiApp].label})` : ''}
                      </option>
                    ))}
                  </select>
                </Field>
              ) : null}
            </div>

            <label className="flex items-start gap-2.5 rounded-xl border border-line bg-canvas/50 px-3 py-2.5">
              <input
                type="checkbox"
                checked={Boolean(draft.isVariable)}
                onChange={(event) => patch({ isVariable: event.target.checked })}
                className="mt-0.5 size-4 rounded border-line accent-accent"
              />
              <span className="text-[12px] leading-snug text-ink-soft">
                <span className="font-medium text-ink">Variable monthly amount</span>
                <span className="mt-0.5 block text-[11px] text-muted">
                  Ask to confirm or adjust the exact EMI amount each time you mark a month paid.
                </span>
              </span>
            </label>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Due day of month (1-31)" htmlFor="loan-day">
                <input
                  id="loan-day"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={31}
                  step={1}
                  value={draft.dayOfMonth || ''}
                  onChange={(event) => {
                    setError('')
                    const parsed = Number.parseInt(event.target.value, 10)
                    patch({ dayOfMonth: Number.isNaN(parsed) ? 1 : parsed })
                  }}
                  className={cn(fieldClass, 'tabular-nums')}
                />
              </Field>

              <Field label="Start date" htmlFor="loan-start">
                <input
                  id="loan-start"
                  type="date"
                  value={draft.startDate}
                  onChange={(event) => patch({ startDate: event.target.value || today })}
                  className={fieldClass}
                />
              </Field>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Total EMIs" htmlFor="loan-total">
                <input
                  id="loan-total"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  step={1}
                  value={draft.totalEmis || ''}
                  onChange={(event) => {
                    setError('')
                    const parsed = Number.parseInt(event.target.value, 10)
                    patch({ totalEmis: Number.isNaN(parsed) ? 1 : parsed })
                  }}
                  className={cn(fieldClass, 'tabular-nums')}
                />
              </Field>

              <Field label="EMIs already paid" htmlFor="loan-paid">
                <input
                  id="loan-paid"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={draft.totalEmis}
                  step={1}
                  value={draft.paidEmis}
                  onChange={(event) => {
                    setError('')
                    const parsed = Number.parseInt(event.target.value, 10)
                    patch({ paidEmis: Number.isNaN(parsed) ? 0 : Math.max(0, parsed) })
                  }}
                  className={cn(fieldClass, 'tabular-nums')}
                />
              </Field>
            </div>

            <Field label="Status" htmlFor="loan-status">
              <select
                id="loan-status"
                value={draft.paidEmis >= draft.totalEmis ? 'closed' : draft.status}
                onChange={(event) => patch({ status: event.target.value as LoanStatus })}
                disabled={draft.paidEmis >= draft.totalEmis}
                className={fieldClass}
              >
                <option value="active">Active</option>
                <option value="closed">Closed</option>
              </select>
            </Field>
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
                onClick={onClose}
                className="h-9 rounded-xl border border-line px-3.5 text-[12.5px] font-medium text-ink-soft transition-colors hover:bg-soft hover:text-ink"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="ml-auto h-9 rounded-xl bg-accent px-4 text-[12.5px] font-semibold text-white transition-all duration-200 hover:bg-accent-hover dark:text-canvas"
              >
                {loan ? 'Save changes' : 'Add loan'}
              </button>
            </div>
            <p className="mt-2 text-[10.5px] text-muted">
              <kbd className="rounded border border-line bg-soft px-1 py-px font-sans text-[10px]">Esc</kbd>{' '}
              closes ·{' '}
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
