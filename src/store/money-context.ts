import { createContext, useContext } from 'react'
import type {
  BankAccount,
  BankAccountDraft,
  Loan,
  LoanDraft,
  MoneyDirection,
  MoneyEntry,
  MoneyEntryDraft,
  MoneyKind,
  MoneyMethod,
  RecurringDraft,
  RecurringEntry,
} from '../data/money/types'

export interface TransferDraft {
  fromAccountId: string
  toAccountId: string
  amount: number
  method: MoneyMethod
  date: string
  note?: string
}

export type MoneyStatus = 'loading' | 'ready' | 'error'

export interface MoneyComposerOptions {
  entryId?: string
  date?: string
  direction?: MoneyDirection
  kind?: MoneyKind
}

export interface MoneyComposerState {
  open: boolean
  entryId: string | null
  date: string | null
  direction: MoneyDirection | null
  kind: MoneyKind | null
}

export interface MarkEmiPaidOptions {
  method?: MoneyMethod
  amount?: number
  accountId?: string
}

export interface MoneyContextValue {
  status: MoneyStatus
  entries: MoneyEntry[]
  accounts: BankAccount[]
  loans: Loan[]
  recurring: RecurringEntry[]
  loadingOlder: boolean
  hasOlderEntries: boolean
  olderError: string | null
  loadOlderEntries: () => Promise<void>
  reload: () => void
  addEntry: (draft: MoneyEntryDraft) => void
  updateEntry: (entryId: string, draft: MoneyEntryDraft) => void
  deleteEntry: (entryId: string) => void
  addAccount: (draft: BankAccountDraft) => BankAccount | null
  updateAccount: (accountId: string, draft: BankAccountDraft) => void
  deleteAccount: (accountId: string) => void
  transferBetweenAccounts: (draft: TransferDraft) => void
  addLoan: (draft: LoanDraft) => void
  updateLoan: (loanId: string, draft: LoanDraft) => void
  deleteLoan: (loanId: string) => void
  markLoanEmiPaid: (loanId: string, optionsOrMethod?: MoneyMethod | MarkEmiPaidOptions) => boolean
  addRecurring: (draft: RecurringDraft) => void
  updateRecurring: (recurringId: string, draft: RecurringDraft) => void
  deleteRecurring: (recurringId: string) => void
  generateRecurringEntries: (items: RecurringEntry[]) => void
  composer: MoneyComposerState
  openComposer: (options?: MoneyComposerOptions) => void
  closeComposer: () => void
}

export const MoneyContext = createContext<MoneyContextValue | null>(null)

export function useOptionalMoney() {
  return useContext(MoneyContext)
}

export function useMoney() {
  const context = useContext(MoneyContext)
  if (!context) throw new Error('useMoney must be used inside MoneyProvider')
  return context
}
