import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { accountsApi } from '../data/money/accountsRepository'
import { loansApi } from '../data/money/loansRepository'
import { recurringApi } from '../data/money/recurringRepository'
import { defaultMoneyWindowStart, moneyApi } from '../data/money/repository'
import type { BankAccount, Loan, MoneyEntry, MoneyMethod, RecurringEntry } from '../data/money/types'
import { monthKey, toISODate } from '../lib/date'
import { canMarkLoanEmiPaid, clampedMonthDate, nextLoanAmount } from '../lib/money/loans'
import { useAuth } from './auth-context'
import { useComposer } from './composer-context'
import type {
  MoneyComposerOptions,
  MoneyComposerState,
  MoneyContextValue,
  MoneyStatus,
} from './money-context'
import { MoneyContext } from './money-context'

const closedState: MoneyComposerState = {
  open: false,
  entryId: null,
  date: null,
  direction: null,
  kind: null,
}

function sortEntries(list: MoneyEntry[]): MoneyEntry[] {
  return [...list].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))
}

function mergeEntries(older: MoneyEntry[], recent: MoneyEntry[]): MoneyEntry[] {
  if (older.length === 0) return recent
  const byId = new Map<string, MoneyEntry>()
  older.forEach((entry) => byId.set(entry.id, entry))
  recent.forEach((entry) => byId.set(entry.id, entry))
  return sortEntries([...byId.values()])
}

export function MoneyProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const { pathname } = useLocation()
  const { notify } = useComposer()
  const [windowStart] = useState(() => defaultMoneyWindowStart())
  const [recentEntries, setRecentEntries] = useState<MoneyEntry[]>([])
  const [olderEntries, setOlderEntries] = useState<MoneyEntry[]>([])
  const [accounts, setAccounts] = useState<BankAccount[]>([])
  const [loans, setLoans] = useState<Loan[]>([])
  const [recurring, setRecurring] = useState<RecurringEntry[]>([])
  const [entriesStatus, setEntriesStatus] = useState<MoneyStatus>('loading')
  const [loansStatus, setLoansStatus] = useState<MoneyStatus>('loading')
  const [recurringStatus, setRecurringStatus] = useState<MoneyStatus>('loading')
  const [retryKey, setRetryKey] = useState(0)
  const [loadingOlder, setLoadingOlder] = useState(false)
  const [hasOlderEntries, setHasOlderEntries] = useState(true)
  const [olderError, setOlderError] = useState<string | null>(null)
  const [composer, setComposer] = useState<MoneyComposerState>(closedState)

  const uid = user?.uid ?? null

  useEffect(() => {
    if (!uid) return

    const unsubEntries = moneyApi.subscribe(
      (loaded) => {
        setRecentEntries(loaded)
        setEntriesStatus('ready')
      },
      () => {
        setEntriesStatus('error')
      },
      windowStart,
    )

    const unsubLoans = loansApi.subscribe(
      (loaded) => {
        setLoans(loaded)
        setLoansStatus('ready')
      },
      () => {
        setLoansStatus('error')
      },
    )

    const unsubRecurring = recurringApi.subscribe(
      (loaded) => {
        setRecurring(loaded)
        setRecurringStatus('ready')
      },
      () => {
        setRecurringStatus('error')
      },
    )

    const unsubAccounts = accountsApi.subscribe(
      (loaded) => setAccounts(loaded),
      () => {},
    )

    return () => {
      unsubEntries()
      unsubLoans()
      unsubRecurring()
      unsubAccounts()
    }
  }, [uid, windowStart, retryKey])

  const status: MoneyStatus =
    entriesStatus === 'error' || loansStatus === 'error' || recurringStatus === 'error'
      ? 'error'
      : entriesStatus === 'loading' || loansStatus === 'loading' || recurringStatus === 'loading'
        ? 'loading'
        : 'ready'

  const entries = useMemo(
    () => mergeEntries(olderEntries, recentEntries),
    [olderEntries, recentEntries],
  )

  const reload = useCallback(() => {
    setEntriesStatus('loading')
    setLoansStatus('loading')
    setRecurringStatus('loading')
    setRetryKey((current) => current + 1)
  }, [])

  const loadOlderEntries = useCallback(async () => {
    if (loadingOlder || !hasOlderEntries) return

    const beforeDate = olderEntries.length > 0 ? olderEntries[0].date : windowStart
    setLoadingOlder(true)
    setOlderError(null)

    try {
      const result = await moneyApi.loadOlder(beforeDate)
      setOlderEntries((current) => mergeEntries(result.entries, current))
      setHasOlderEntries(result.hasMore)
    } catch {
      setOlderError('Could not load older entries. Try again.')
      notify('Could not load older entries.', 'error')
    } finally {
      setLoadingOlder(false)
    }
  }, [loadingOlder, hasOlderEntries, olderEntries, windowStart, notify])

  const openComposer = useCallback((options?: MoneyComposerOptions) => {
    setComposer({
      open: true,
      entryId: options?.entryId ?? null,
      date: options?.date ?? null,
      direction: options?.direction ?? null,
      kind: options?.kind ?? null,
    })
  }, [])

  const closeComposer = useCallback(() => {
    setComposer((current) => ({ ...current, open: false }))
  }, [])

  const addEntry = useCallback<MoneyContextValue['addEntry']>(
    (draft) => {
      const entry: MoneyEntry = {
        id: `mny-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        date: draft.date,
        time: (draft.time ?? '').trim() || undefined,
        direction: draft.direction,
        kind: draft.kind,
        category: draft.kind === 'expense' ? draft.category : undefined,
        method: draft.method,
        upiApp: draft.method === 'upi' && draft.upiApp ? draft.upiApp : undefined,
        accountId: draft.accountId || undefined,
        amount: Math.max(1, Math.round(draft.amount)),
        note: draft.note.trim() || undefined,
        person: draft.person.trim() || undefined,
        projectId: draft.projectId || undefined,
        loanId: draft.kind === 'emi' ? draft.loanId || undefined : undefined,
        createdAt: new Date().toISOString(),
      }

      if (entry.date >= windowStart) {
        setRecentEntries((current) => sortEntries([...current, entry]))
      } else {
        setOlderEntries((current) => sortEntries([...current, entry]))
      }

      void moneyApi.add(entry).catch(() => {
        if (entry.date >= windowStart) {
          setRecentEntries((current) => current.filter((item) => item.id !== entry.id))
        } else {
          setOlderEntries((current) => current.filter((item) => item.id !== entry.id))
        }
        notify('Could not save entry. Changes reverted.', 'error')
      })
    },
    [windowStart, notify],
  )

  const updateEntry = useCallback<MoneyContextValue['updateEntry']>(
    (entryId, draft) => {
      const previous = entries.find((item) => item.id === entryId)
      if (!previous) return

      const updated: MoneyEntry = {
        ...previous,
        date: draft.date,
        time: (draft.time ?? '').trim() || undefined,
        direction: draft.direction,
        kind: draft.kind,
        category: draft.kind === 'expense' ? draft.category : undefined,
        method: draft.method,
        upiApp: draft.method === 'upi' && draft.upiApp ? draft.upiApp : undefined,
        accountId: draft.accountId || undefined,
        amount: Math.max(1, Math.round(draft.amount)),
        note: draft.note.trim() || undefined,
        person: draft.person.trim() || undefined,
        projectId: draft.projectId || undefined,
        loanId: draft.kind === 'emi' ? draft.loanId || undefined : undefined,
      }

      const wasRecent = recentEntries.some((item) => item.id === entryId)
      const isRecent = updated.date >= windowStart

      if (isRecent) {
        setRecentEntries((current) =>
          sortEntries(
            current.some((item) => item.id === entryId)
              ? current.map((item) => (item.id === entryId ? updated : item))
              : [...current, updated],
          ),
        )
        if (!wasRecent) {
          setOlderEntries((current) => current.filter((item) => item.id !== entryId))
        }
      } else {
        setOlderEntries((current) =>
          sortEntries(
            current.some((item) => item.id === entryId)
              ? current.map((item) => (item.id === entryId ? updated : item))
              : [...current, updated],
          ),
        )
        if (wasRecent) {
          setRecentEntries((current) => current.filter((item) => item.id !== entryId))
        }
      }

      void moneyApi.update(updated).catch(() => {
        if (wasRecent) {
          setRecentEntries((current) =>
            sortEntries(
              current.some((item) => item.id === entryId)
                ? current.map((item) => (item.id === entryId ? previous : item))
                : [...current, previous],
            ),
          )
          setOlderEntries((current) => current.filter((item) => item.id !== entryId))
        } else {
          setOlderEntries((current) =>
            sortEntries(
              current.some((item) => item.id === entryId)
                ? current.map((item) => (item.id === entryId ? previous : item))
                : [...current, previous],
            ),
          )
          setRecentEntries((current) => current.filter((item) => item.id !== entryId))
        }
        notify('Could not update entry. Changes reverted.', 'error')
      })
    },
    [entries, recentEntries, windowStart, notify],
  )

  const deleteEntry = useCallback(
    (entryId: string) => {
      const previous = entries.find((item) => item.id === entryId)
      if (!previous) return
      const wasRecent = recentEntries.some((item) => item.id === entryId)
      const linkedLoan =
        previous.kind === 'emi' && previous.loanId
          ? loans.find((item) => item.id === previous.loanId)
          : undefined

      setRecentEntries((current) => current.filter((entry) => entry.id !== entryId))
      setOlderEntries((current) => current.filter((entry) => entry.id !== entryId))

      const rollbackEntries = () => {
        if (wasRecent) {
          setRecentEntries((current) =>
            current.some((item) => item.id === entryId) ? current : sortEntries([...current, previous]),
          )
        } else {
          setOlderEntries((current) =>
            current.some((item) => item.id === entryId) ? current : sortEntries([...current, previous]),
          )
        }
      }

      if (linkedLoan) {
        const nextPaid = Math.max(0, linkedLoan.paidEmis - 1)
        const updatedLoan: Loan = {
          ...linkedLoan,
          paidEmis: nextPaid,
          status: nextPaid < linkedLoan.totalEmis ? 'active' : linkedLoan.status,
        }

        setLoans((current) =>
          current.map((item) => (item.id === linkedLoan.id ? updatedLoan : item)),
        )

        void loansApi.removeEntryWithLoanRollback(entryId, updatedLoan).catch(() => {
          rollbackEntries()
          setLoans((current) =>
            current.map((item) => (item.id === linkedLoan.id ? linkedLoan : item)),
          )
          notify('Could not delete EMI entry. Changes reverted.', 'error')
        })
        return
      }

      void moneyApi.remove(entryId).catch(() => {
        rollbackEntries()
        notify('Could not delete entry. Changes reverted.', 'error')
      })
    },
    [entries, recentEntries, loans, notify],
  )

  const addLoan = useCallback<MoneyContextValue['addLoan']>(
    (draft) => {
      const totalEmis = Math.max(1, Math.round(draft.totalEmis))
      const paidEmis = Math.max(0, Math.min(totalEmis, Math.round(draft.paidEmis)))
      const firstEmiAmount =
        typeof draft.firstEmiAmount === 'number' && draft.firstEmiAmount > 0
          ? Math.round(draft.firstEmiAmount)
          : undefined
      const loan: Loan = {
        id: `loan-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        name: draft.name.trim(),
        lender: draft.lender.trim(),
        principal: Math.max(1, Math.round(draft.principal)),
        emiAmount: Math.max(1, Math.round(draft.emiAmount)),
        ...(firstEmiAmount ? { firstEmiAmount } : {}),
        ...(draft.isVariable ? { isVariable: true } : {}),
        ...(draft.customAmounts && Object.keys(draft.customAmounts).length > 0
          ? { customAmounts: draft.customAmounts }
          : {}),
        ...(draft.accountId ? { accountId: draft.accountId } : {}),
        dayOfMonth: Math.max(1, Math.min(31, Math.round(draft.dayOfMonth))),
        totalEmis,
        paidEmis,
        startDate: draft.startDate,
        status: paidEmis >= totalEmis ? 'closed' : draft.status,
        createdAt: new Date().toISOString(),
      }

      setLoans((current) => [loan, ...current])
      void loansApi.add(loan).catch(() => {
        setLoans((current) => current.filter((item) => item.id !== loan.id))
        notify('Could not add loan. Changes reverted.', 'error')
      })
    },
    [notify],
  )

  const updateLoan = useCallback<MoneyContextValue['updateLoan']>(
    (loanId, draft) => {
      const previous = loans.find((item) => item.id === loanId)
      if (!previous) return

      const totalEmis = Math.max(1, Math.round(draft.totalEmis))
      const paidEmis = Math.max(0, Math.min(totalEmis, Math.round(draft.paidEmis)))
      const firstEmiAmount =
        typeof draft.firstEmiAmount === 'number' && draft.firstEmiAmount > 0
          ? Math.round(draft.firstEmiAmount)
          : undefined
      const updated: Loan = {
        ...previous,
        name: draft.name.trim(),
        lender: draft.lender.trim(),
        principal: Math.max(1, Math.round(draft.principal)),
        emiAmount: Math.max(1, Math.round(draft.emiAmount)),
        firstEmiAmount,
        isVariable: Boolean(draft.isVariable) || undefined,
        customAmounts:
          draft.customAmounts && Object.keys(draft.customAmounts).length > 0
            ? draft.customAmounts
            : undefined,
        accountId: draft.accountId || undefined,
        dayOfMonth: Math.max(1, Math.min(31, Math.round(draft.dayOfMonth))),
        totalEmis,
        paidEmis,
        startDate: draft.startDate,
        status: paidEmis >= totalEmis ? 'closed' : draft.status,
      }

      setLoans((current) => current.map((item) => (item.id === loanId ? updated : item)))
      void loansApi.update(updated).catch(() => {
        setLoans((current) => current.map((item) => (item.id === loanId ? previous : item)))
        notify('Could not update loan. Changes reverted.', 'error')
      })
    },
    [loans, notify],
  )

  const deleteLoan = useCallback<MoneyContextValue['deleteLoan']>(
    (loanId) => {
      const previous = loans.find((item) => item.id === loanId)
      if (!previous) return
      const index = loans.findIndex((item) => item.id === loanId)

      setLoans((current) => current.filter((item) => item.id !== loanId))
      void loansApi.remove(loanId).catch(() => {
        setLoans((current) => {
          if (current.some((item) => item.id === loanId)) return current
          const next = [...current]
          next.splice(Math.min(index, next.length), 0, previous)
          return next
        })
        notify('Could not delete loan. Changes reverted.', 'error')
      })
    },
    [loans, notify],
  )

  const markLoanEmiPaid = useCallback<MoneyContextValue['markLoanEmiPaid']>(
    (loanId, optionsOrMethod = 'bank') => {
      const loan = loans.find((item) => item.id === loanId)
      if (!loan || !canMarkLoanEmiPaid(loan, entries)) {
        return false
      }

      const options =
        typeof optionsOrMethod === 'string'
          ? { method: optionsOrMethod as MoneyMethod }
          : optionsOrMethod
      const method: MoneyMethod = options.method ?? 'bank'
      const nextPaid = Math.min(loan.totalEmis, loan.paidEmis + 1)
      const expected = nextLoanAmount(loan)
      const paidAmount = Math.max(
        1,
        Math.round(
          typeof options.amount === 'number' && options.amount > 0 ? options.amount : expected,
        ),
      )
      const accountId = options.accountId !== undefined ? options.accountId : loan.accountId
      const customAmounts =
        paidAmount !== loan.emiAmount && !(nextPaid === 1 && paidAmount === loan.firstEmiAmount)
          ? { ...(loan.customAmounts ?? {}), [String(nextPaid)]: paidAmount }
          : loan.customAmounts

      const updatedLoan: Loan = {
        ...loan,
        paidEmis: nextPaid,
        status: nextPaid >= loan.totalEmis ? 'closed' : loan.status,
        ...(customAmounts ? { customAmounts } : {}),
      }

      const now = new Date()
      const entry: MoneyEntry = {
        id: `mny-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        date: toISODate(now),
        direction: 'out',
        kind: 'emi',
        method,
        ...(accountId ? { accountId } : {}),
        amount: paidAmount,
        note: `${loan.name} EMI (${nextPaid}/${loan.totalEmis})`,
        person: loan.lender.trim() || undefined,
        loanId: loan.id,
        createdAt: now.toISOString(),
      }

      setLoans((current) => current.map((item) => (item.id === loan.id ? updatedLoan : item)))
      if (entry.date >= windowStart) {
        setRecentEntries((current) => sortEntries([...current, entry]))
      }

      void loansApi.markEmiPaid(updatedLoan, entry).catch(() => {
        setLoans((current) => current.map((item) => (item.id === loan.id ? loan : item)))
        setRecentEntries((current) => current.filter((item) => item.id !== entry.id))
        notify('Could not record EMI payment. Changes reverted.', 'error')
      })

      notify(`Marked ${loan.name} EMI (${nextPaid}/${loan.totalEmis}) paid.`)
      return true
    },
    [loans, entries, windowStart, notify],
  )

  const addRecurring = useCallback<MoneyContextValue['addRecurring']>(
    (draft) => {
      const item: RecurringEntry = {
        id: `rec-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        kind: draft.kind,
        direction: draft.direction,
        category: draft.kind === 'expense' ? draft.category : undefined,
        method: draft.method,
        upiApp: draft.method === 'upi' && draft.upiApp ? draft.upiApp : undefined,
        accountId: draft.accountId || undefined,
        amount: Math.max(1, Math.round(draft.amount)),
        note: draft.note.trim() || undefined,
        person: draft.person.trim() || undefined,
        projectId: draft.projectId || undefined,
        dayOfMonth: Math.max(1, Math.min(31, Math.round(draft.dayOfMonth))),
        active: draft.active,
        lastGeneratedMonth: null,
        createdAt: new Date().toISOString(),
      }

      setRecurring((current) => [item, ...current])
      void recurringApi.add(item).catch(() => {
        setRecurring((current) => current.filter((entry) => entry.id !== item.id))
        notify('Could not save recurring rule. Changes reverted.', 'error')
      })
    },
    [notify],
  )

  const updateRecurring = useCallback<MoneyContextValue['updateRecurring']>(
    (recurringId, draft) => {
      const previous = recurring.find((item) => item.id === recurringId)
      if (!previous) return

      const updated: RecurringEntry = {
        ...previous,
        kind: draft.kind,
        direction: draft.direction,
        category: draft.kind === 'expense' ? draft.category : undefined,
        method: draft.method,
        upiApp: draft.method === 'upi' && draft.upiApp ? draft.upiApp : undefined,
        accountId: draft.accountId || undefined,
        amount: Math.max(1, Math.round(draft.amount)),
        note: draft.note.trim() || undefined,
        person: draft.person.trim() || undefined,
        projectId: draft.projectId || undefined,
        dayOfMonth: Math.max(1, Math.min(31, Math.round(draft.dayOfMonth))),
        active: draft.active,
      }

      setRecurring((current) => current.map((item) => (item.id === recurringId ? updated : item)))
      void recurringApi.update(updated).catch(() => {
        setRecurring((current) =>
          current.map((item) => (item.id === recurringId ? previous : item)),
        )
        notify('Could not update recurring rule. Changes reverted.', 'error')
      })
    },
    [recurring, notify],
  )

  const deleteRecurring = useCallback<MoneyContextValue['deleteRecurring']>(
    (recurringId) => {
      const previous = recurring.find((item) => item.id === recurringId)
      if (!previous) return
      const index = recurring.findIndex((item) => item.id === recurringId)

      setRecurring((current) => current.filter((item) => item.id !== recurringId))
      void recurringApi.remove(recurringId).catch(() => {
        setRecurring((current) => {
          if (current.some((item) => item.id === recurringId)) return current
          const next = [...current]
          next.splice(Math.min(index, next.length), 0, previous)
          return next
        })
        notify('Could not delete recurring rule. Changes reverted.', 'error')
      })
    },
    [recurring, notify],
  )

  const generateRecurringEntries = useCallback<MoneyContextValue['generateRecurringEntries']>(
    (items) => {
      const now = new Date()
      const currentMonth = monthKey(now)
      const eligible = items.filter((item) => item.active && item.lastGeneratedMonth !== currentMonth)
      if (eligible.length === 0) return

      const createdAtBase = Date.now()
      const pairs = eligible.map((item, idx) => {
        const entryDate = toISODate(
          clampedMonthDate(now.getFullYear(), now.getMonth(), item.dayOfMonth),
        )
        const entry: MoneyEntry = {
          id: `mny-${createdAtBase.toString(36)}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
          date: entryDate,
          direction: item.direction,
          kind: item.kind,
          category: item.kind === 'expense' ? item.category : undefined,
          method: item.method,
          amount: Math.max(1, Math.round(item.amount)),
          note: item.note,
          person: item.person,
          projectId: item.projectId,
          createdAt: new Date(createdAtBase + idx).toISOString(),
        }
        const updatedRecurring: RecurringEntry = {
          ...item,
          lastGeneratedMonth: currentMonth,
        }
        return { entry, recurring: updatedRecurring }
      })

      const previousRecurringMap = new Map(eligible.map((item) => [item.id, item]))
      const addedEntryIds = new Set(pairs.map((pair) => pair.entry.id))
      const updatedRecurringMap = new Map(
        pairs.map((pair) => [pair.recurring.id, pair.recurring]),
      )

      setRecentEntries((current) =>
        sortEntries([...current, ...pairs.map((pair) => pair.entry)]),
      )
      setRecurring((current) =>
        current.map((item) => updatedRecurringMap.get(item.id) ?? item),
      )

      void recurringApi.generate(pairs).catch(() => {
        setRecentEntries((current) => current.filter((entry) => !addedEntryIds.has(entry.id)))
        setRecurring((current) =>
          current.map((item) => previousRecurringMap.get(item.id) ?? item),
        )
        notify('Could not generate recurring entries. Changes reverted.', 'error')
      })

      notify(
        pairs.length === 1
          ? 'Added recurring entry.'
          : `Added ${pairs.length} recurring entries.`,
      )
    },
    [notify],
  )

  // `N` adds an entry anywhere inside the Money module.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!pathname.startsWith('/money')) return
      if (event.key.toLowerCase() !== 'n') return
      if (event.metaKey || event.ctrlKey || event.altKey) return

      const target = event.target as HTMLElement | null
      if (
        target &&
        (target.isContentEditable ||
          target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return
      }

      event.preventDefault()
      openComposer()
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [openComposer, pathname])

  const addAccount = useCallback<MoneyContextValue['addAccount']>(
    (draft) => {
      const name = draft.name.trim()
      if (!name) return null

      const created: BankAccount = {
        id: `acc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        name,
        bankName: draft.bankName?.trim() || undefined,
        type: draft.type,
        last4: draft.last4?.trim() || undefined,
        openingBalance: Math.max(0, Math.round(draft.openingBalance || 0)),
        linkedUpiApp: draft.linkedUpiApp || undefined,
        isDefault: Boolean(draft.isDefault),
        createdAt: new Date().toISOString(),
      }

      const previous = accounts
      const next = created.isDefault
        ? [...accounts.map((a) => ({ ...a, isDefault: false })), created]
        : [...accounts, created]
      setAccounts(next)

      void accountsApi.add(created).catch(() => {
        setAccounts(previous)
        notify('Could not add account. Changes reverted.', 'error')
      })

      return created
    },
    [accounts, notify],
  )

  const updateAccount = useCallback<MoneyContextValue['updateAccount']>(
    (accountId, draft) => {
      const previous = accounts.find((a) => a.id === accountId)
      const name = draft.name.trim()
      if (!previous || !name) return

      const updated: BankAccount = {
        ...previous,
        name,
        bankName: draft.bankName?.trim() || undefined,
        type: draft.type,
        last4: draft.last4?.trim() || undefined,
        openingBalance: Math.max(0, Math.round(draft.openingBalance || 0)),
        linkedUpiApp: draft.linkedUpiApp || undefined,
        isDefault: Boolean(draft.isDefault),
      }

      const prevList = accounts
      setAccounts((current) =>
        current.map((a) => {
          if (a.id === accountId) return updated
          return updated.isDefault ? { ...a, isDefault: false } : a
        }),
      )

      void accountsApi.update(updated).catch(() => {
        setAccounts(prevList)
        notify('Could not update account. Changes reverted.', 'error')
      })
    },
    [accounts, notify],
  )

  const deleteAccount = useCallback<MoneyContextValue['deleteAccount']>(
    (accountId) => {
      const previous = accounts
      setAccounts((current) => current.filter((a) => a.id !== accountId))
      void accountsApi.remove(accountId).catch(() => {
        setAccounts(previous)
        notify('Could not delete account.', 'error')
      })
    },
    [accounts, notify],
  )

  const transferBetweenAccounts = useCallback<MoneyContextValue['transferBetweenAccounts']>(
    (draft) => {
      const amount = Math.max(1, Math.round(draft.amount))
      if (!draft.fromAccountId || !draft.toAccountId || draft.fromAccountId === draft.toAccountId) {
        return
      }
      const fromAcc = accounts.find((a) => a.id === draft.fromAccountId)
      const toAcc = accounts.find((a) => a.id === draft.toAccountId)
      const pairId = `tr-${Date.now().toString(36)}`
      const nowIso = new Date().toISOString()
      const baseNote = draft.note?.trim()

      const outEntry: MoneyEntry = {
        id: `${pairId}-out`,
        date: draft.date,
        direction: 'out',
        kind: 'transfer',
        method: draft.method,
        accountId: draft.fromAccountId,
        transferPairId: pairId,
        amount,
        note: baseNote || (toAcc ? `To ${toAcc.name}` : 'Transfer out'),
        createdAt: nowIso,
      }
      const inEntry: MoneyEntry = {
        id: `${pairId}-in`,
        date: draft.date,
        direction: 'in',
        kind: 'transfer',
        method: draft.method,
        accountId: draft.toAccountId,
        transferPairId: pairId,
        amount,
        note: baseNote || (fromAcc ? `From ${fromAcc.name}` : 'Transfer in'),
        createdAt: nowIso,
      }

      if (draft.date >= windowStart) {
        setRecentEntries((current) => sortEntries([...current, outEntry, inEntry]))
      } else {
        setOlderEntries((current) => sortEntries([...current, outEntry, inEntry]))
      }

      void accountsApi.transfer(outEntry, inEntry).catch(() => {
        if (draft.date >= windowStart) {
          setRecentEntries((current) =>
            current.filter((item) => item.id !== outEntry.id && item.id !== inEntry.id),
          )
        } else {
          setOlderEntries((current) =>
            current.filter((item) => item.id !== outEntry.id && item.id !== inEntry.id),
          )
        }
        notify('Could not record transfer. Changes reverted.', 'error')
      })
    },
    [accounts, windowStart, notify],
  )

  const value = useMemo(
    () => ({
      status,
      entries,
      accounts,
      loans,
      recurring,
      loadingOlder,
      hasOlderEntries,
      olderError,
      loadOlderEntries,
      reload,
      addEntry,
      updateEntry,
      deleteEntry,
      addAccount,
      updateAccount,
      deleteAccount,
      transferBetweenAccounts,
      addLoan,
      updateLoan,
      deleteLoan,
      markLoanEmiPaid,
      addRecurring,
      updateRecurring,
      deleteRecurring,
      generateRecurringEntries,
      composer,
      openComposer,
      closeComposer,
    }),
    [
      status,
      entries,
      accounts,
      loans,
      recurring,
      loadingOlder,
      hasOlderEntries,
      olderError,
      loadOlderEntries,
      reload,
      addEntry,
      updateEntry,
      deleteEntry,
      addAccount,
      updateAccount,
      deleteAccount,
      transferBetweenAccounts,
      addLoan,
      updateLoan,
      deleteLoan,
      markLoanEmiPaid,
      addRecurring,
      updateRecurring,
      deleteRecurring,
      generateRecurringEntries,
      composer,
      openComposer,
      closeComposer,
    ],
  )

  return <MoneyContext.Provider value={value}>{children}</MoneyContext.Provider>
}
