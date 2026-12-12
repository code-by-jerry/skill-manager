export type MoneyDirection = 'in' | 'out'

export type MoneyMethod = 'upi' | 'cash' | 'bank' | 'card'

export type UpiApp = 'gpay' | 'paytm' | 'phonepe' | 'other'

export type BankAccountType = 'bank' | 'cash' | 'card' | 'wallet'

export interface BankAccount {
  id: string
  name: string
  bankName?: string
  type: BankAccountType
  last4?: string
  /** Opening balance in whole rupees (>= 0). */
  openingBalance: number
  /** Optional linked UPI app (e.g. 'gpay' -> Primary Bank, 'paytm' -> Secondary Bank). */
  linkedUpiApp?: UpiApp
  isDefault?: boolean
  archived?: boolean
  createdAt: string
}

export interface BankAccountDraft {
  name: string
  bankName?: string
  type: BankAccountType
  last4?: string
  openingBalance: number
  linkedUpiApp?: UpiApp | ''
  isDefault?: boolean
}

export type MoneyKind =
  // money in that is real income
  | 'salary'
  | 'income'
  | 'gift'
  | 'refund'
  | 'interest'
  // money in that is not income
  | 'loan-taken'
  | 'borrowed'
  | 'lent-repaid'
  // money out that is real spending
  | 'expense'
  | 'emi'
  | 'fees'
  // money out that is not spending
  | 'lent'
  | 'loan-repaid'
  | 'borrowed-repaid'
  | 'investment'
  // self-transfer between user's own accounts
  | 'transfer'

export type SpendCategory =
  | 'food'
  | 'groceries'
  | 'travel'
  | 'rent'
  | 'bills'
  | 'shopping'
  | 'health'
  | 'education'
  | 'entertainment'
  | 'subscriptions'
  | 'family'
  | 'other'

export interface MoneyEntry {
  id: string
  /** 'YYYY-MM-DD' */
  date: string
  /** Optional 'HH:mm' 24h time */
  time?: string
  direction: MoneyDirection
  kind: MoneyKind
  /** Only meaningful for kind === 'expense'. */
  category?: SpendCategory
  method: MoneyMethod
  /** Optional UPI app when method === 'upi'. */
  upiApp?: UpiApp
  /** Optional link to a BankAccount. */
  accountId?: string
  /** Shared pair ID for self-transfers between accounts. */
  transferPairId?: string
  /** Whole rupees, always positive — direction carries the sign. */
  amount: number
  note?: string
  /** Who the money moved to or from, for lend / borrow / loan. */
  person?: string
  /** Optional link to a project, for project spend. */
  projectId?: string
  /** Optional link to a Loan when kind === 'emi'. */
  loanId?: string
  createdAt: string
}

export interface MoneyEntryDraft {
  date: string
  time?: string
  direction: MoneyDirection
  kind: MoneyKind
  category: SpendCategory
  method: MoneyMethod
  upiApp?: UpiApp | ''
  accountId?: string
  amount: number
  note: string
  person: string
  /** Empty string means "no project". */
  projectId: string
  /** Empty string means "no loan". */
  loanId?: string
}

export type MoneyKindGroup = 'income' | 'expense' | 'receivable' | 'payable' | 'transfer'

export type LoanStatus = 'active' | 'closed'

export interface Loan {
  id: string
  name: string
  lender: string
  principal: number
  emiAmount: number
  /** Optional first-month mandatory payment (used for EMI #1 when > 0). */
  firstEmiAmount?: number
  /** True when monthly EMI amounts vary; user confirms actual amount when marking paid. */
  isVariable?: boolean
  /** Optional per-instalment overrides keyed by 1-based EMI index ('1', '2', ...). */
  customAmounts?: Record<string, number>
  /** Optional default bank/UPI account ID for EMI payments. */
  accountId?: string
  /** 1-31 */
  dayOfMonth: number
  totalEmis: number
  paidEmis: number
  /** 'YYYY-MM-DD' */
  startDate: string
  status: LoanStatus
  createdAt: string
}

export interface LoanDraft {
  name: string
  lender: string
  principal: number
  emiAmount: number
  firstEmiAmount?: number
  isVariable?: boolean
  customAmounts?: Record<string, number>
  accountId?: string
  dayOfMonth: number
  totalEmis: number
  paidEmis: number
  startDate: string
  status: LoanStatus
}

export interface RecurringEntry {
  id: string
  kind: MoneyKind
  direction: MoneyDirection
  category?: SpendCategory
  method: MoneyMethod
  upiApp?: UpiApp | ''
  accountId?: string
  amount: number
  note?: string
  person?: string
  projectId?: string
  /** 1-31 */
  dayOfMonth: number
  active: boolean
  /** 'YYYY-MM' of the last generated month, or null if never generated. */
  lastGeneratedMonth: string | null
  createdAt: string
}

export interface RecurringDraft {
  kind: MoneyKind
  direction: MoneyDirection
  category: SpendCategory
  method: MoneyMethod
  upiApp?: UpiApp | ''
  accountId?: string
  amount: number
  note: string
  person: string
  projectId: string
  dayOfMonth: number
  active: boolean
}
