import { Landmark, Pencil, Plus, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { LoanDialog } from '../../components/money/LoanDialog'
import { MoneyStat } from '../../components/money/MoneyStat'
import { MoneyError, MoneyPageSkeleton } from '../../components/money/MoneyStates'
import { PayEmiDialog } from '../../components/money/PayEmiDialog'
import { Badge } from '../../components/ui/badge'
import { Card } from '../../components/ui/card'
import { ConfirmDialog } from '../../components/ui/confirm-dialog'
import { EmptyState } from '../../components/ui/empty-state'
import { ProgressBar } from '../../components/ui/progress'
import type { Loan } from '../../data/money/types'
import { cn } from '../../lib/cn'
import { formatShortDate } from '../../lib/format'
import { formatMoney } from '../../lib/money/format'
import {
  canMarkLoanEmiPaid,
  loanDaysAway,
  loanProgressPercent,
  nextLoanAmount,
  nextLoanDueDate,
  remainingLoanAmount,
} from '../../lib/money/loans'
import { useClock } from '../../store/clock-context'
import { useMoney } from '../../store/money-context'

function dueRelativeLabel(daysAway: number | null): string {
  if (daysAway === null) return ''
  if (daysAway < 0) {
    return daysAway === -1 ? '1 day overdue' : `${Math.abs(daysAway)} days overdue`
  }
  if (daysAway === 0) return 'due today'
  if (daysAway === 1) return 'due tomorrow'
  return `in ${daysAway} days`
}

export function MoneyLoansPage() {
  const { todayDate: todayRef } = useClock()
  const {
    status,
    loans,
    entries,
    reload,
    addLoan,
    updateLoan,
    deleteLoan,
  } = useMoney()

  const [dialogState, setDialogState] = useState<{ open: boolean; loan: Loan | null }>({
    open: false,
    loan: null,
  })
  const [payLoan, setPayLoan] = useState<Loan | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<Loan | null>(null)

  const activeLoans = useMemo(
    () => loans.filter((loan) => loan.status === 'active'),
    [loans],
  )
  const closedLoans = useMemo(
    () => loans.filter((loan) => loan.status === 'closed'),
    [loans],
  )

  const totalMonthlyEmi = useMemo(
    () => activeLoans.reduce((sum, loan) => sum + nextLoanAmount(loan), 0),
    [activeLoans],
  )
  const totalRemaining = useMemo(
    () => activeLoans.reduce((sum, loan) => sum + remainingLoanAmount(loan), 0),
    [activeLoans],
  )

  if (status === 'loading' && loans.length === 0) return <MoneyPageSkeleton />
  if (status === 'error' && loans.length === 0) return <MoneyError onRetry={reload} />

  const renderLoanCard = (loan: Loan) => {
    const dueDate = nextLoanDueDate(loan)
    const daysAway = loanDaysAway(loan, todayRef)
    const canMark = canMarkLoanEmiPaid(loan, entries, todayRef)
    const remaining = remainingLoanAmount(loan)
    const progress = loanProgressPercent(loan)
    const closed = loan.status === 'closed' || loan.paidEmis >= loan.totalEmis
    const nextAmount = nextLoanAmount(loan)

    return (
      <Card key={loan.id} className="p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="truncate text-[15px] font-semibold tracking-[-0.015em] text-ink">
                {loan.name}
              </h3>
              {loan.isVariable ? <Badge tone="neutral">Variable</Badge> : null}
              {closed ? (
                <Badge tone="success">Closed</Badge>
              ) : daysAway !== null && daysAway < 0 ? (
                <Badge tone="danger">Overdue</Badge>
              ) : daysAway !== null && daysAway <= 7 ? (
                <Badge tone="warning">Due soon</Badge>
              ) : null}
            </div>
            <p className="mt-0.5 text-[11.5px] text-muted">
              {loan.lender ? `${loan.lender} · ` : ''}
              Principal {formatMoney(loan.principal)} · Due day {loan.dayOfMonth}
            </p>
          </div>

          <div className="text-right">
            <p className="text-[16px] font-semibold tabular-nums text-ink">
              {formatMoney(nextAmount || loan.emiAmount)}
              <span className="text-[11px] font-normal text-muted">
                {loan.paidEmis === 0 && loan.firstEmiAmount ? ' (1st mo)' : ' / mo'}
              </span>
            </p>
            <p className="mt-0.5 text-[11px] tabular-nums text-muted">
              {formatMoney(remaining)} left
            </p>
          </div>
        </div>

        <div className="mt-4">
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
            <span className="font-medium tabular-nums text-ink-soft">
              {loan.paidEmis} of {loan.totalEmis} EMIs paid
            </span>
            {dueDate ? (
              <span className={cn('text-muted', daysAway !== null && daysAway < 0 && 'font-medium text-danger')}>
                Next due {formatShortDate(dueDate)} ({dueRelativeLabel(daysAway)})
              </span>
            ) : (
              <span className="text-success">All EMIs completed</span>
            )}
          </div>
          <ProgressBar
            value={progress}
            label={`${loan.name} EMI progress`}
            tone={closed ? 'success' : 'accent'}
            size="md"
          />
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line/60 pt-3">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setDialogState({ open: true, loan })}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line px-2.5 text-[11.5px] font-medium text-ink-soft transition-colors hover:bg-soft hover:text-ink"
            >
              <Pencil className="size-3" strokeWidth={1.9} aria-hidden="true" />
              Edit
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(loan)}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line px-2.5 text-[11.5px] font-medium text-muted transition-colors hover:border-danger/40 hover:bg-danger-soft hover:text-danger"
            >
              <Trash2 className="size-3" strokeWidth={1.9} aria-hidden="true" />
              Delete
            </button>
          </div>

          {!closed ? (
            <button
              type="button"
              disabled={!canMark}
              onClick={() => setPayLoan(loan)}
              className="inline-flex h-8 items-center justify-center rounded-lg bg-accent px-3 text-[12px] font-semibold text-white transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:bg-soft disabled:text-muted dark:text-canvas"
            >
              {canMark ? 'Mark EMI paid' : 'Paid this month'}
            </button>
          ) : null}
        </div>
      </Card>
    )
  }

  return (
    <div className="animate-rise">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted">Money</p>
          <h1 className="mt-1.5 text-[28px] font-semibold leading-[1.12] tracking-[-0.03em]">
            Loans &amp; EMIs
          </h1>
          <p className="mt-1.5 text-[13.5px] text-ink-soft">
            Track monthly instalments and log each payment into your Money book.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setDialogState({ open: true, loan: null })}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-accent px-3.5 text-[12.5px] font-semibold text-white transition-colors hover:bg-accent-hover dark:text-canvas"
        >
          <Plus className="size-3.5" strokeWidth={2.2} aria-hidden="true" />
          Add loan
        </button>
      </header>

      <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
        <MoneyStat
          label="Active loans"
          value={String(activeLoans.length)}
          note={closedLoans.length > 0 ? `${closedLoans.length} closed` : 'currently running'}
          tone="neutral"
        />
        <MoneyStat
          label="Monthly EMI total"
          value={formatMoney(totalMonthlyEmi)}
          note="across active loans"
          tone="danger"
        />
        <MoneyStat
          label="Remaining balance"
          value={formatMoney(totalRemaining)}
          note="unpaid instalments"
          tone="neutral"
        />
      </div>

      {loans.length === 0 ? (
        <Card className="mt-6">
          <EmptyState
            icon={Landmark}
            title="No loans tracked yet"
            description="Add a loan or no-cost EMI to see upcoming due dates and log monthly payments in one click."
            action={
              <button
                type="button"
                onClick={() => setDialogState({ open: true, loan: null })}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-accent px-4 text-[12.5px] font-semibold text-white transition-colors hover:bg-accent-hover dark:text-canvas"
              >
                <Plus className="size-3.5" strokeWidth={2.2} aria-hidden="true" />
                Add your first loan
              </button>
            }
          />
        </Card>
      ) : (
        <div className="mt-6 space-y-6">
          <section className="space-y-3">
            <h2 className="text-[12px] font-semibold uppercase tracking-[0.1em] text-muted">
              Active ({activeLoans.length})
            </h2>
            {activeLoans.length === 0 ? (
              <Card className="p-5 text-[12.5px] text-muted">
                No active loans right now.
              </Card>
            ) : (
              <div className="grid gap-3.5 lg:grid-cols-2">
                {activeLoans.map(renderLoanCard)}
              </div>
            )}
          </section>

          {closedLoans.length > 0 ? (
            <section className="space-y-3">
              <h2 className="text-[12px] font-semibold uppercase tracking-[0.1em] text-muted">
                Closed ({closedLoans.length})
              </h2>
              <div className="grid gap-3.5 lg:grid-cols-2">
                {closedLoans.map(renderLoanCard)}
              </div>
            </section>
          ) : null}
        </div>
      )}

      {dialogState.open ? (
        <LoanDialog
          key={dialogState.loan?.id ?? 'new'}
          loan={dialogState.loan}
          onClose={() => setDialogState({ open: false, loan: null })}
          onSave={(draft) => {
            if (dialogState.loan) {
              updateLoan(dialogState.loan.id, draft)
            } else {
              addLoan(draft)
            }
          }}
        />
      ) : null}

      {payLoan ? <PayEmiDialog loan={payLoan} onClose={() => setPayLoan(null)} /> : null}

      {confirmDelete ? (
        <ConfirmDialog
          title={`Delete "${confirmDelete.name}"?`}
          description="This removes the loan tracker. Existing EMI entries already recorded in Transactions stay intact."
          confirmLabel="Delete loan"
          confirmTone="danger"
          onConfirm={() => {
            deleteLoan(confirmDelete.id)
            setConfirmDelete(null)
          }}
          onCancel={() => setConfirmDelete(null)}
        />
      ) : null}
    </div>
  )
}
