import { Search, X } from 'lucide-react'
import { useMemo, useRef, useState, type FormEvent } from 'react'
import type {
  BankAccount,
  BankAccountDraft,
  BankAccountType,
  UpiApp,
} from '../../data/money/types'
import { searchIndianBanks, type IndianBank } from '../../lib/money/indian-banks'
import { accountTypeMeta, accountTypes, upiAppMeta, upiApps } from '../../lib/money/meta'
import { useDialogFocus } from '../../lib/useDialogFocus'
import { ModalPortal } from '../ui/modal-portal'

const fieldClass =
  'mt-1.5 w-full rounded-xl border border-line bg-canvas/60 px-3 py-2 text-[16px] text-ink transition-colors duration-200 focus:border-accent focus:bg-surface sm:text-[12.5px]'

export function AccountDialog({
  account,
  onClose,
  onSave,
}: {
  account?: BankAccount | null
  onClose: () => void
  onSave: (draft: BankAccountDraft) => void
}) {
  const [name, setName] = useState(account?.name ?? '')
  const [bankName, setBankName] = useState(account?.bankName ?? '')
  const [type, setType] = useState<BankAccountType>(account?.type ?? 'bank')
  const [last4, setLast4] = useState(account?.last4 ?? '')
  const [openingBalance, setOpeningBalance] = useState(
    account ? String(account.openingBalance) : '0',
  )
  const [linkedUpiApp, setLinkedUpiApp] = useState<UpiApp | ''>(account?.linkedUpiApp ?? '')
  const [isDefault, setIsDefault] = useState(Boolean(account?.isDefault))
  const [bankQuery, setBankQuery] = useState('')
  const [error, setError] = useState('')
  const dialogRef = useRef<HTMLDivElement>(null)

  useDialogFocus(dialogRef, true, onClose)

  const matchingBanks = useMemo(() => searchIndianBanks(bankQuery, 8), [bankQuery])

  const applyIndianBank = (bank: IndianBank) => {
    setBankName(bank.shortName)
    if (!name.trim()) {
      setName(bank.shortName)
    }
    setBankQuery('')
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (!name.trim()) {
      setError('Give the account a name (e.g. Primary Bank).')
      return
    }
    const parsedBalance = Math.round(Number(openingBalance) || 0)
    if (parsedBalance < 0) {
      setError('Opening balance cannot be negative.')
      return
    }
    onSave({
      name: name.trim(),
      bankName: bankName.trim() || undefined,
      type,
      last4: last4.trim().slice(0, 4) || undefined,
      openingBalance: parsedBalance,
      linkedUpiApp: type === 'cash' ? '' : linkedUpiApp,
      isDefault,
    })
    onClose()
  }

  return (
    <ModalPortal>
      <div
        className="fixed inset-0 z-50 grid place-items-center p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="account-dialog-title"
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
          className="animate-rise relative max-h-[90dvh] w-full max-w-[440px] overflow-y-auto rounded-card border border-line bg-surface p-5 shadow-lift"
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-muted">
                {account ? 'Edit account' : 'New account'}
              </p>
              <h2
                id="account-dialog-title"
                className="mt-1 text-[17px] font-semibold tracking-[-0.02em]"
              >
                {account ? account.name : 'Add bank or wallet'}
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
            <div>
              <label htmlFor="acc-name" className="block text-[11.5px] font-medium text-ink-soft">
                Account name
              </label>
              <input
                id="acc-name"
                autoFocus
                value={name}
                onChange={(e) => {
                  setError('')
                  setName(e.target.value)
                }}
                placeholder="e.g. Primary Bank, HDFC Salary, Cash"
                className={fieldClass}
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="acc-type" className="block text-[11.5px] font-medium text-ink-soft">
                  Type
                </label>
                <select
                  id="acc-type"
                  value={type}
                  onChange={(e) => setType(e.target.value as BankAccountType)}
                  className={fieldClass}
                >
                  {accountTypes.map((item) => (
                    <option key={item} value={item}>
                      {accountTypeMeta[item].label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="acc-opening" className="block text-[11.5px] font-medium text-ink-soft">
                  Opening balance (₹)
                </label>
                <input
                  id="acc-opening"
                  type="number"
                  min={0}
                  inputMode="numeric"
                  value={openingBalance}
                  onChange={(e) => setOpeningBalance(e.target.value)}
                  className={fieldClass}
                />
              </div>
            </div>

            {type !== 'cash' ? (
              <div className="rounded-xl border border-line bg-canvas/50 p-3">
                <label
                  htmlFor="acc-bank-search"
                  className="block text-[11.5px] font-medium text-ink-soft"
                >
                  Quick search Indian banks
                </label>
                <div className="relative mt-1.5">
                  <Search
                    size={13}
                    className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-mute"
                  />
                  <input
                    id="acc-bank-search"
                    value={bankQuery}
                    onChange={(e) => setBankQuery(e.target.value)}
                    placeholder="Search SBI, HDFC, ICICI, Axis, Kotak, KVB…"
                    className="w-full rounded-xl border border-line bg-surface py-1.5 pr-3 pl-8 text-[16px] text-ink placeholder:text-ink-mute focus:border-accent sm:text-[12px]"
                  />
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {matchingBanks.length > 0 ? (
                    matchingBanks.map((bank) => {
                      const active =
                        bankName.trim().toLowerCase() === bank.shortName.toLowerCase() ||
                        bankName.trim().toLowerCase() === bank.name.toLowerCase()
                      return (
                        <button
                          key={bank.id}
                          type="button"
                          onClick={() => applyIndianBank(bank)}
                          title={`${bank.name} — tap to apply`}
                          className={`rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors ${
                            active
                              ? 'border-accent/40 bg-accent-soft text-accent'
                              : 'border-line bg-surface text-ink-soft hover:border-line-strong hover:text-ink'
                          }`}
                        >
                          {bank.shortName}
                        </button>
                      )
                    })
                  ) : (
                    <p className="text-[11px] text-ink-mute">
                      No matching Indian bank. Type any custom bank below.
                    </p>
                  )}
                </div>
              </div>
            ) : null}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="acc-bank" className="block text-[11.5px] font-medium text-ink-soft">
                  Bank / Institution (optional)
                </label>
                <input
                  id="acc-bank"
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  placeholder="e.g. HDFC, SBI, ICICI"
                  className={fieldClass}
                />
              </div>

              <div>
                <label htmlFor="acc-last4" className="block text-[11.5px] font-medium text-ink-soft">
                  Last 4 digits (optional)
                </label>
                <input
                  id="acc-last4"
                  maxLength={4}
                  inputMode="numeric"
                  value={last4}
                  onChange={(e) => setLast4(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="1234"
                  className={fieldClass}
                />
              </div>
            </div>

            {type !== 'cash' ? (
              <div>
                <label htmlFor="acc-upi" className="block text-[11.5px] font-medium text-ink-soft">
                  Linked UPI app (auto-selects this account)
                </label>
                <select
                  id="acc-upi"
                  value={linkedUpiApp}
                  onChange={(e) => setLinkedUpiApp(e.target.value as UpiApp | '')}
                  className={fieldClass}
                >
                  <option value="">Not linked</option>
                  {upiApps.map((app) => (
                    <option key={app} value={app}>
                      {upiAppMeta[app].label}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}

            <label className="flex cursor-pointer items-center gap-2.5 pt-1 text-[12.5px] text-ink-soft">
              <input
                type="checkbox"
                checked={isDefault}
                onChange={(e) => setIsDefault(e.target.checked)}
                className="size-4 accent-[var(--accent)]"
              />
              <span>Set as primary / default account</span>
            </label>

            {error ? (
              <p role="alert" className="text-[11.5px] font-medium text-danger">
                {error}
              </p>
            ) : null}

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="h-9 rounded-xl border border-line px-3.5 text-[12.5px] font-medium text-ink-soft hover:bg-soft"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!name.trim()}
                className="ml-auto h-9 rounded-xl bg-accent px-4 text-[12.5px] font-semibold text-white hover:bg-accent-hover disabled:opacity-40 dark:text-canvas"
              >
                {account ? 'Save changes' : 'Add account'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </ModalPortal>
  )
}
