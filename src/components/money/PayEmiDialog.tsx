import { X } from 'lucide-react'
import { useMemo, useRef, useState, type FormEvent } from 'react'
import type { Loan, MoneyMethod } from '../../data/money/types'
import { cn } from '../../lib/cn'
import { formatShortDate } from '../../lib/format'
import { nextLoanAmount, nextLoanDueDate } from '../../lib/money/loans'
import { methodMeta, upiAppMeta } from '../../lib/money/meta'
import { useDialogFocus } from '../../lib/useDialogFocus'
import { useMoney } from '../../store/money-context'
import { ModalPortal } from '../ui/modal-portal'

const payMethods: MoneyMethod[] = ['bank', 'upi', 'card', 'cash']

export function PayEmiDialog({
  loan,
  onClose,
  onPaid,
}: {
  loan: Loan
  onClose: () => void
  onPaid?: () => void
}) {
  const { accounts, markLoanEmiPaid } = useMoney()
  const nonCashAccounts = useMemo(
    () => accounts.filter((a) => !a.archived && a.type !== 'cash'),
    [accounts],
  )
  const defaultAccountId = useMemo(() => {
    if (loan.accountId && nonCashAccounts.some((a) => a.id === loan.accountId)) {
      return loan.accountId
    }
    return (nonCashAccounts.find((a) => a.isDefault) ?? nonCashAccounts[0])?.id ?? ''
  }, [loan.accountId, nonCashAccounts])

  const expectedAmount = nextLoanAmount(loan)
  const dueDate = nextLoanDueDate(loan)
  const nextIndex = Math.min(loan.totalEmis, loan.paidEmis + 1)

  const [amount, setAmount] = useState(String(expectedAmount || loan.emiAmount))
  const [method, setMethod] = useState<MoneyMethod>('bank')
  const [accountId, setAccountId] = useState(defaultAccountId)
  const [error, setError] = useState('')
  const dialogRef = useRef<HTMLDivElement>(null)

  useDialogFocus(dialogRef, true, onClose)

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    const parsed = Math.round(Number(amount) || 0)
    if (parsed <= 0) {
      setError('Enter a valid EMI amount (at least ₹1).')
      return
    }
    const ok = markLoanEmiPaid(loan.id, {
      method,
      amount: parsed,
      accountId: method === 'cash' ? '' : accountId,
    })
    if (ok) {
      onPaid?.()
      onClose()
    }
  }

  return (
    <ModalPortal>
      <div
        className="fixed inset-0 z-50 grid place-items-center p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pay-emi-title"
      >
        <button
          type="button"
          aria-label="Close"
          tabIndex={-1}
          onClick={onClose}
          className="animate-fade fixed inset-0 cursor-default bg-ink/25 backdrop-blur-[2px]"
        />
        <div
          ref={dialogRef}
          tabIndex={-1}
          className="animate-rise relative z-10 w-full max-w-md rounded-2xl border border-line bg-surface p-5 shadow-lift"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-muted">
                EMI {nextIndex} of {loan.totalEmis}
                {dueDate ? ` · Due ${formatShortDate(dueDate)}` : ''}
              </p>
              <h2 id="pay-emi-title" className="mt-1 text-[16px] font-semibold text-ink">
                Pay {loan.name}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="grid size-8 place-items-center rounded-lg text-muted hover:bg-soft hover:text-ink"
            >
              <X className="size-4" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
            <div>
              <label htmlFor="pay-emi-amount" className="block text-[11.5px] font-medium text-ink-soft">
                Amount to record as Money Out (₹)
              </label>
              <input
                id="pay-emi-amount"
                type="number"
                min={1}
                step={1}
                inputMode="numeric"
                value={amount}
                onChange={(e) => {
                  setError('')
                  setAmount(e.target.value)
                }}
                className="mt-1.5 w-full rounded-xl border border-line bg-canvas/60 px-3 py-2 text-[16px] font-semibold tabular-nums text-ink focus:border-accent focus:bg-surface sm:text-[13px]"
              />
              {loan.isVariable || (nextIndex === 1 && loan.firstEmiAmount) ? (
                <p className="mt-1 text-[11px] text-muted">
                  {nextIndex === 1 && loan.firstEmiAmount
                    ? 'Prefilled from your first-month payment.'
                    : 'Variable loan — adjust this month’s exact amount if needed.'}
                </p>
              ) : null}
            </div>

            <div>
              <span className="block text-[11.5px] font-medium text-ink-soft">Paid with</span>
              <div className="mt-1.5 grid grid-cols-4 gap-1 rounded-xl border border-line bg-canvas/50 p-1">
                {payMethods.map((item) => {
                  const Icon = methodMeta[item].icon
                  return (
                    <button
                      key={item}
                      type="button"
                      aria-pressed={method === item}
                      onClick={() => setMethod(item)}
                      className={cn(
                        'flex h-8 items-center justify-center gap-1 rounded-lg text-[11px] font-medium transition-colors',
                        method === item
                          ? 'bg-surface text-ink shadow-card'
                          : 'text-muted hover:text-ink',
                      )}
                    >
                      <Icon className="size-3.5" aria-hidden="true" />
                      {methodMeta[item].label}
                    </button>
                  )
                })}
              </div>
            </div>

            {method !== 'cash' && nonCashAccounts.length > 0 ? (
              <div>
                <label htmlFor="pay-emi-account" className="block text-[11.5px] font-medium text-ink-soft">
                  Deduct from account
                </label>
                <select
                  id="pay-emi-account"
                  value={accountId}
                  onChange={(e) => setAccountId(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-line bg-canvas/60 px-3 py-2 text-[16px] text-ink focus:border-accent focus:bg-surface sm:text-[12.5px]"
                >
                  <option value="">No specific account</option>
                  {nonCashAccounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.name}
                      {acc.linkedUpiApp ? ` (${upiAppMeta[acc.linkedUpiApp].label})` : ''}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}

            {error ? <p className="text-[12px] font-medium text-danger">{error}</p> : null}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="h-9 rounded-xl border border-line px-3.5 text-[12.5px] font-medium text-ink-soft hover:bg-soft"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-9 rounded-xl bg-accent px-4 text-[12.5px] font-semibold text-white hover:bg-accent-hover dark:text-canvas"
              >
                Confirm & log EMI
              </button>
            </div>
          </form>
        </div>
      </div>
    </ModalPortal>
  )
}
