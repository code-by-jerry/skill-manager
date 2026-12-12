import { ArrowRightLeft, X } from 'lucide-react'
import { useRef, useState, type FormEvent } from 'react'
import type { BankAccount, MoneyMethod } from '../../data/money/types'
import { methodMeta, methods } from '../../lib/money/meta'
import { useDialogFocus } from '../../lib/useDialogFocus'
import { useClock } from '../../store/clock-context'
import type { TransferDraft } from '../../store/money-context'
import { ModalPortal } from '../ui/modal-portal'

const fieldClass =
  'mt-1.5 w-full rounded-xl border border-line bg-canvas/60 px-3 py-2 text-[16px] text-ink transition-colors duration-200 focus:border-accent focus:bg-surface sm:text-[12.5px]'

export function TransferDialog({
  accounts,
  onClose,
  onTransfer,
}: {
  accounts: BankAccount[]
  onClose: () => void
  onTransfer: (draft: TransferDraft) => void
}) {
  const { today } = useClock()
  const activeAccounts = accounts.filter((a) => !a.archived)
  const [fromAccountId, setFromAccountId] = useState(activeAccounts[0]?.id ?? '')
  const [toAccountId, setToAccountId] = useState(activeAccounts[1]?.id ?? '')
  const [amount, setAmount] = useState('')
  const [method, setMethod] = useState<MoneyMethod>('bank')
  const [date, setDate] = useState(today)
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const dialogRef = useRef<HTMLDivElement>(null)

  useDialogFocus(dialogRef, true, onClose)

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    const num = Math.round(Number(amount))
    if (!Number.isFinite(num) || num <= 0) {
      setError('Enter a valid amount.')
      return
    }
    if (!fromAccountId || !toAccountId || fromAccountId === toAccountId) {
      setError('Pick two different accounts.')
      return
    }
    onTransfer({
      fromAccountId,
      toAccountId,
      amount: num,
      method,
      date,
      note: note.trim() || undefined,
    })
    onClose()
  }

  return (
    <ModalPortal>
      <div
        className="fixed inset-0 z-50 grid place-items-center p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="transfer-dialog-title"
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
          className="animate-rise relative max-h-[90dvh] w-full max-w-[420px] overflow-y-auto rounded-card border border-line bg-surface p-5 shadow-lift"
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="inline-flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-muted">
                <ArrowRightLeft className="size-3" strokeWidth={2} aria-hidden="true" />
                Self transfer
              </p>
              <h2
                id="transfer-dialog-title"
                className="mt-1 text-[17px] font-semibold tracking-[-0.02em]"
              >
                Move money between accounts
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

          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="tr-from" className="block text-[11.5px] font-medium text-ink-soft">
                  From account
                </label>
                <select
                  id="tr-from"
                  value={fromAccountId}
                  onChange={(e) => {
                    setError('')
                    setFromAccountId(e.target.value)
                  }}
                  className={fieldClass}
                >
                  {activeAccounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="tr-to" className="block text-[11.5px] font-medium text-ink-soft">
                  To account
                </label>
                <select
                  id="tr-to"
                  value={toAccountId}
                  onChange={(e) => {
                    setError('')
                    setToAccountId(e.target.value)
                  }}
                  className={fieldClass}
                >
                  {activeAccounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="tr-amount" className="block text-[11.5px] font-medium text-ink-soft">
                  Amount (₹)
                </label>
                <input
                  id="tr-amount"
                  autoFocus
                  type="number"
                  min={1}
                  inputMode="numeric"
                  value={amount}
                  onChange={(e) => {
                    setError('')
                    setAmount(e.target.value)
                  }}
                  placeholder="5000"
                  className={fieldClass}
                />
              </div>

              <div>
                <label htmlFor="tr-method" className="block text-[11.5px] font-medium text-ink-soft">
                  Method
                </label>
                <select
                  id="tr-method"
                  value={method}
                  onChange={(e) => setMethod(e.target.value as MoneyMethod)}
                  className={fieldClass}
                >
                  {methods.map((item) => (
                    <option key={item} value={item}>
                      {methodMeta[item].label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="tr-date" className="block text-[11.5px] font-medium text-ink-soft">
                  Date
                </label>
                <input
                  id="tr-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className={fieldClass}
                />
              </div>

              <div>
                <label htmlFor="tr-note" className="block text-[11.5px] font-medium text-ink-soft">
                  Note (optional)
                </label>
                <input
                  id="tr-note"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Salary split"
                  className={fieldClass}
                />
              </div>
            </div>

            <p className="text-[11px] leading-relaxed text-muted">
              Self transfers update both account balances and never count as Income or Expense.
            </p>

            {error ? (
              <p role="alert" className="text-[11.5px] font-medium text-danger">
                {error}
              </p>
            ) : null}

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="h-9 rounded-xl border border-line px-3.5 text-[12.5px] font-medium text-ink-soft hover:bg-soft"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="ml-auto h-9 rounded-xl bg-accent px-4 text-[12.5px] font-semibold text-white hover:bg-accent-hover dark:text-canvas"
              >
                Record transfer
              </button>
            </div>
          </form>
        </div>
      </div>
    </ModalPortal>
  )
}
