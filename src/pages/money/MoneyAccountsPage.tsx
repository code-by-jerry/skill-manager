import { ArrowRightLeft, Check, Landmark, PencilLine, Plus, Search, Sparkles, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { AccountDialog } from '../../components/money/AccountDialog'
import { MoneyError, MoneyPageSkeleton } from '../../components/money/MoneyStates'
import { MoneyStat } from '../../components/money/MoneyStat'
import { TransferDialog } from '../../components/money/TransferDialog'
import { Badge } from '../../components/ui/badge'
import { Card } from '../../components/ui/card'
import { ConfirmDialog } from '../../components/ui/confirm-dialog'
import { EmptyState } from '../../components/ui/empty-state'
import type { BankAccount } from '../../data/money/types'
import { formatShortDate } from '../../lib/format'
import { accountBalances, recentSelfTransfers } from '../../lib/money/aggregate'
import { formatMoney } from '../../lib/money/format'
import { searchIndianBanks, type IndianBank } from '../../lib/money/indian-banks'
import { accountTypeMeta, upiAppMeta } from '../../lib/money/meta'
import { useComposer } from '../../store/composer-context'
import { useMoney } from '../../store/money-context'

export function MoneyAccountsPage() {
  const {
    status,
    accounts,
    entries,
    reload,
    addAccount,
    updateAccount,
    deleteAccount,
    transferBetweenAccounts,
  } = useMoney()
  const { notify } = useComposer()
  const [dialogState, setDialogState] = useState<{ open: boolean; account: BankAccount | null }>({
    open: false,
    account: null,
  })
  const [transferOpen, setTransferOpen] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState<BankAccount | null>(null)
  const [bankSearch, setBankSearch] = useState('')

  const matchingBanks = useMemo(() => searchIndianBanks(bankSearch, 18), [bankSearch])

  const summaries = useMemo(() => accountBalances(accounts, entries), [accounts, entries])
  const activeSummaries = useMemo(
    () => summaries.filter((s) => !s.account.archived),
    [summaries],
  )
  const totalBalance = useMemo(
    () => activeSummaries.reduce((sum, s) => sum + s.balance, 0),
    [activeSummaries],
  )
  const transfers = useMemo(
    () => recentSelfTransfers(entries, accounts, 8),
    [entries, accounts],
  )

  const isBankAdded = (bank: IndianBank) =>
    activeSummaries.some(
      ({ account }) =>
        account.name.toLowerCase() === bank.shortName.toLowerCase() ||
        account.bankName?.toLowerCase() === bank.name.toLowerCase() ||
        account.bankName?.toLowerCase() === bank.shortName.toLowerCase(),
    )

  const handleQuickAddIndianBank = (bank: IndianBank) => {
    if (isBankAdded(bank)) return
    addAccount({
      name: bank.shortName,
      bankName: bank.name,
      type: 'bank',
      openingBalance: 0,
      linkedUpiApp: '',
      isDefault: activeSummaries.length === 0,
    })
    notify(`Added ${bank.shortName} to your accounts.`)
  }

  if (status === 'loading' && entries.length === 0 && accounts.length === 0) {
    return <MoneyPageSkeleton />
  }
  if (status === 'error' && entries.length === 0 && accounts.length === 0) {
    return <MoneyError onRetry={reload} />
  }

  const handleQuickSetup = () => {
    addAccount({
      name: 'Primary Bank',
      type: 'bank',
      openingBalance: 0,
      linkedUpiApp: 'gpay',
      isDefault: true,
    })
    addAccount({
      name: 'Secondary Bank',
      type: 'bank',
      openingBalance: 0,
      linkedUpiApp: 'paytm',
      isDefault: false,
    })
    addAccount({
      name: 'Cash Wallet',
      type: 'cash',
      openingBalance: 0,
      isDefault: false,
    })
    notify('Added Primary Bank (GPay), Secondary Bank (Paytm), and Cash Wallet.')
  }

  return (
    <div className="animate-rise">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted">
            Money
          </p>
          <h1 className="mt-2 text-[28px] font-semibold leading-[1.1] tracking-[-0.035em] sm:text-[32px]">
            Accounts
          </h1>
          <p className="mt-2 max-w-md text-[13px] leading-relaxed text-ink-soft">
            Track balances across your banks and cash, and link GPay or Paytm so entries pick the
            right account automatically.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activeSummaries.length >= 2 ? (
            <button
              type="button"
              onClick={() => setTransferOpen(true)}
              className="inline-flex h-[38px] items-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 text-[12.5px] font-medium text-ink-soft transition-colors hover:bg-soft hover:text-ink"
            >
              <ArrowRightLeft className="size-3.5" strokeWidth={2} aria-hidden="true" />
              Transfer
            </button>
          ) : null}

          <button
            type="button"
            onClick={() => setDialogState({ open: true, account: null })}
            className="inline-flex h-[38px] items-center gap-2 rounded-xl bg-accent px-3.5 text-[12.5px] font-semibold text-white shadow-card transition-colors hover:bg-accent-hover dark:text-canvas"
          >
            <Plus className="size-4" strokeWidth={2.3} aria-hidden="true" />
            Add account
          </button>
        </div>
      </header>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <MoneyStat
          label="Total balance"
          value={formatMoney(totalBalance)}
          note={`across ${activeSummaries.length} ${activeSummaries.length === 1 ? 'account' : 'accounts'}`}
          tone={totalBalance >= 0 ? 'success' : 'danger'}
        />
        <MoneyStat
          label="Bank accounts"
          value={String(activeSummaries.filter((s) => s.account.type === 'bank').length)}
          note="active banks"
          tone="neutral"
        />
      </div>

      {activeSummaries.length === 0 ? (
        <Card className="mt-6">
          <EmptyState
            icon={Landmark}
            title="No accounts yet"
            description="Add your primary bank (GPay), secondary bank (Paytm), and cash wallet to track live balances."
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={handleQuickSetup}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-accent px-4 text-[12.5px] font-semibold text-white transition-colors hover:bg-accent-hover dark:text-canvas"
                >
                  <Sparkles className="size-3.5" strokeWidth={2} aria-hidden="true" />
                  Quick setup (2 Banks + Cash)
                </button>
                <button
                  type="button"
                  onClick={() => setDialogState({ open: true, account: null })}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-line bg-surface px-4 text-[12.5px] font-medium text-ink-soft hover:bg-soft hover:text-ink"
                >
                  Add custom account
                </button>
              </div>
            }
            className="py-10"
          />
        </Card>
      ) : (
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 sm:gap-4">
          {activeSummaries.map(({ account, balance, totalIn, totalOut }) => {
            const typeMeta = accountTypeMeta[account.type]
            const Icon = typeMeta.icon
            return (
              <Card key={account.id} className="flex flex-col p-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-soft text-ink-soft">
                      <Icon className="size-4" strokeWidth={1.9} aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <h2 className="truncate text-[15px] font-semibold tracking-[-0.015em] text-ink">
                        {account.name}
                      </h2>
                      <p className="truncate text-[11.5px] text-muted">
                        {account.bankName ? `${account.bankName} · ` : ''}
                        {typeMeta.label}
                        {account.last4 ? ` ··${account.last4}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    {account.isDefault ? <Badge tone="accent">Primary</Badge> : null}
                    {account.linkedUpiApp ? (
                      <Badge tone="info">{upiAppMeta[account.linkedUpiApp].label}</Badge>
                    ) : null}
                  </div>
                </div>

                <p className="mt-4 text-[24px] font-semibold leading-none tracking-[-0.03em] tabular-nums text-ink">
                  {formatMoney(balance)}
                </p>

                <div className="mt-3 flex items-center justify-between gap-2 border-t border-line/70 pt-3 text-[11px] tabular-nums text-muted">
                  <span>In {formatMoney(totalIn)}</span>
                  <span>Out {formatMoney(totalOut)}</span>
                </div>

                <div className="mt-3 flex items-center justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => setDialogState({ open: true, account })}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-line px-2.5 text-[11.5px] font-medium text-ink-soft transition-colors hover:bg-soft hover:text-ink"
                  >
                    <PencilLine className="size-3" strokeWidth={2} aria-hidden="true" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(account)}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-line px-2.5 text-[11.5px] font-medium text-danger transition-colors hover:bg-danger-soft"
                  >
                    <Trash2 className="size-3" strokeWidth={2} aria-hidden="true" />
                    Delete
                  </button>
                </div>
              </Card>
            )
          })}
        </div>
      )}

      {transfers.length > 0 ? (
        <Card className="mt-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-[14px] font-semibold text-ink">Recent self-transfers</h2>
              <p className="mt-0.5 text-[12px] text-muted">
                Money moved between your own accounts (excluded from spending and income).
              </p>
            </div>
            {activeSummaries.length >= 2 ? (
              <button
                type="button"
                onClick={() => setTransferOpen(true)}
                className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-line bg-canvas/60 px-3 text-[12px] font-medium text-ink-soft hover:bg-soft hover:text-ink"
              >
                <ArrowRightLeft className="size-3.5" strokeWidth={2} aria-hidden="true" />
                New transfer
              </button>
            ) : null}
          </div>

          <ul className="mt-3 divide-y divide-line/60">
            {transfers.map((tr) => (
              <li
                key={tr.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0"
              >
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-medium text-ink">
                    {tr.fromName} → {tr.toName}
                  </p>
                  <p className="text-[11px] text-muted">
                    {formatShortDate(tr.date)}
                    {tr.note ? ` · ${tr.note}` : ''}
                  </p>
                </div>
                <span className="shrink-0 text-[13px] font-semibold tabular-nums text-ink">
                  {formatMoney(tr.amount)}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <Card className="mt-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-[14px] font-semibold text-ink">Indian banks directory</h2>
            <p className="mt-0.5 text-[12px] text-muted">
              Search any Indian bank and tap to add it directly to your Firebase accounts.
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search
              size={14}
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-mute"
            />
            <input
              type="search"
              value={bankSearch}
              onChange={(e) => setBankSearch(e.target.value)}
              placeholder="Search SBI, HDFC, ICICI, KVB…"
              aria-label="Search Indian banks"
              className="w-full rounded-xl border border-line bg-canvas/60 py-1.5 pr-3 pl-8 text-[16px] text-ink placeholder:text-ink-mute focus:border-accent focus:bg-surface sm:text-[12.5px]"
            />
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {matchingBanks.length > 0 ? (
            matchingBanks.map((bank) => {
              const added = isBankAdded(bank)
              return (
                <button
                  key={bank.id}
                  type="button"
                  disabled={added}
                  onClick={() => handleQuickAddIndianBank(bank)}
                  className="flex items-center justify-between gap-2 rounded-xl border border-line bg-canvas/40 px-3 py-2.5 text-left transition-colors hover:border-accent/40 hover:bg-soft/60 disabled:cursor-default disabled:opacity-65"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[12.5px] font-semibold text-ink">
                      {bank.shortName}
                    </p>
                    <p className="truncate text-[11px] text-muted">{bank.name}</p>
                  </div>
                  <span
                    className={
                      added
                        ? 'inline-flex shrink-0 items-center gap-1 rounded-lg bg-soft px-2 py-1 text-[11px] font-medium text-muted'
                        : 'inline-flex shrink-0 items-center gap-1 rounded-lg bg-accent-soft px-2 py-1 text-[11px] font-medium text-accent-ink'
                    }
                  >
                    {added ? (
                      <>
                        <Check className="size-3" />
                        Added
                      </>
                    ) : (
                      <>
                        <Plus className="size-3" />
                        Add
                      </>
                    )}
                  </span>
                </button>
              )
            })
          ) : (
            <p className="col-span-full py-3 text-center text-[12px] text-muted">
              No matching Indian bank found. Use &ldquo;Add account&rdquo; above for custom institutions.
            </p>
          )}
        </div>
      </Card>

      {dialogState.open ? (
        <AccountDialog
          account={dialogState.account}
          onClose={() => setDialogState({ open: false, account: null })}
          onSave={(draft) => {
            if (dialogState.account) {
              updateAccount(dialogState.account.id, draft)
              notify('Account updated.')
            } else {
              addAccount(draft)
              notify(`Added ${draft.name}.`)
            }
          }}
        />
      ) : null}

      {transferOpen ? (
        <TransferDialog
          accounts={accounts}
          onClose={() => setTransferOpen(false)}
          onTransfer={(draft) => {
            transferBetweenAccounts(draft)
            notify(`${formatMoney(draft.amount)} transfer recorded.`)
          }}
        />
      ) : null}

      {confirmDelete ? (
        <ConfirmDialog
          title={`Delete "${confirmDelete.name}"?`}
          description="Existing money entries stay intact, but they will no longer be linked to this account."
          confirmLabel="Delete account"
          confirmTone="danger"
          onConfirm={() => {
            deleteAccount(confirmDelete.id)
            notify(`${confirmDelete.name} deleted.`)
            setConfirmDelete(null)
          }}
          onCancel={() => setConfirmDelete(null)}
        />
      ) : null}
    </div>
  )
}
