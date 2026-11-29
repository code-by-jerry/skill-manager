export type MoneyDirection = 'in' | 'out'

export type MoneyMethod = 'upi' | 'cash' | 'bank' | 'card'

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
  direction: MoneyDirection
  kind: MoneyKind
  /** Only meaningful for kind === 'expense'. */
  category?: SpendCategory
  method: MoneyMethod
  /** Whole rupees, always positive — direction carries the sign. */
  amount: number
  note?: string
  /** Who the money moved to or from, for lend / borrow / loan. */
  person?: string
  /** Optional link to a project, for project spend. */
  projectId?: string
  createdAt: string
}

export interface MoneyEntryDraft {
  date: string
  direction: MoneyDirection
  kind: MoneyKind
  category: SpendCategory
  method: MoneyMethod
  amount: number
  note: string
  person: string
  /** Empty string means "no project". */
  projectId: string
}

export type MoneyKindGroup = 'income' | 'expense' | 'receivable' | 'payable' | 'transfer'
