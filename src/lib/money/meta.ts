import {
  Banknote,
  Briefcase,
  Bus,
  CreditCard,
  Film,
  GraduationCap,
  HandCoins,
  HeartPulse,
  Home,
  Landmark,
  LineChart,
  ReceiptIndianRupee,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Utensils,
  Users,
  Wallet,
  Wifi,
  ReceiptText,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { BadgeTone } from '../../components/ui/badge'
import type {
  BankAccountType,
  MoneyDirection,
  MoneyKind,
  MoneyKindGroup,
  MoneyMethod,
  SpendCategory,
  UpiApp,
} from '../../data/money/types'

export const kindMeta: Record<
  MoneyKind,
  { label: string; direction: MoneyDirection; group: MoneyKindGroup; tone: BadgeTone }
> = {
  salary: { label: 'Salary', direction: 'in', group: 'income', tone: 'success' },
  income: { label: 'Other income', direction: 'in', group: 'income', tone: 'success' },
  gift: { label: 'Gift received', direction: 'in', group: 'income', tone: 'success' },
  refund: { label: 'Refund', direction: 'in', group: 'income', tone: 'info' },
  interest: { label: 'Interest', direction: 'in', group: 'income', tone: 'info' },
  'loan-taken': { label: 'Loan taken', direction: 'in', group: 'payable', tone: 'warning' },
  borrowed: { label: 'Borrowed', direction: 'in', group: 'payable', tone: 'warning' },
  'lent-repaid': { label: 'Lent money back', direction: 'in', group: 'receivable', tone: 'info' },
  expense: { label: 'Expense', direction: 'out', group: 'expense', tone: 'danger' },
  emi: { label: 'EMI', direction: 'out', group: 'expense', tone: 'danger' },
  fees: { label: 'Fees', direction: 'out', group: 'expense', tone: 'danger' },
  lent: { label: 'Lent out', direction: 'out', group: 'receivable', tone: 'warning' },
  'loan-repaid': { label: 'Loan repaid', direction: 'out', group: 'payable', tone: 'warning' },
  'borrowed-repaid': { label: 'Borrowed repaid', direction: 'out', group: 'payable', tone: 'warning' },
  investment: { label: 'Investment', direction: 'out', group: 'transfer', tone: 'accent' },
  transfer: { label: 'Self transfer', direction: 'out', group: 'transfer', tone: 'neutral' },
}

export const categoryMeta: Record<SpendCategory, { label: string; icon: LucideIcon }> = {
  food: { label: 'Food & eating out', icon: Utensils },
  groceries: { label: 'Groceries', icon: ShoppingBag },
  travel: { label: 'Travel', icon: Bus },
  rent: { label: 'Rent', icon: Home },
  bills: { label: 'Bills & utilities', icon: Wifi },
  shopping: { label: 'Shopping', icon: ShoppingBag },
  health: { label: 'Health', icon: HeartPulse },
  education: { label: 'Education', icon: GraduationCap },
  entertainment: { label: 'Entertainment', icon: Film },
  subscriptions: { label: 'Subscriptions', icon: Sparkles },
  family: { label: 'Family', icon: Users },
  other: { label: 'Other', icon: ReceiptIndianRupee },
}

export const methodMeta: Record<MoneyMethod, { label: string; icon: LucideIcon }> = {
  upi: { label: 'UPI', icon: Smartphone },
  cash: { label: 'Cash', icon: Banknote },
  bank: { label: 'Bank', icon: Landmark },
  card: { label: 'Card', icon: CreditCard },
}

export const upiAppMeta: Record<UpiApp, { label: string }> = {
  gpay: { label: 'GPay' },
  paytm: { label: 'Paytm' },
  phonepe: { label: 'PhonePe' },
  other: { label: 'Other UPI' },
}

export const upiApps: UpiApp[] = ['gpay', 'paytm', 'phonepe', 'other']

export const accountTypeMeta: Record<BankAccountType, { label: string; icon: LucideIcon }> = {
  bank: { label: 'Bank', icon: Landmark },
  cash: { label: 'Cash', icon: Banknote },
  card: { label: 'Card', icon: CreditCard },
  wallet: { label: 'Wallet', icon: Wallet },
}

export const accountTypes: BankAccountType[] = ['bank', 'cash', 'card', 'wallet']

export const kindIcons: Record<MoneyKindGroup, LucideIcon> = {
  income: Briefcase,
  expense: ReceiptText,
  receivable: HandCoins,
  payable: Wallet,
  transfer: LineChart,
}

export const inKinds: MoneyKind[] = [
  'salary',
  'income',
  'gift',
  'refund',
  'interest',
  'lent-repaid',
  'borrowed',
  'loan-taken',
]

export const outKinds: MoneyKind[] = [
  'expense',
  'emi',
  'lent',
  'borrowed-repaid',
  'loan-repaid',
  'investment',
  'fees',
]

export function entryIcon(kind: MoneyKind, category?: SpendCategory): LucideIcon {
  if (kind === 'expense' && category) return categoryMeta[category].icon
  return kindIcons[kindMeta[kind].group]
}

export function entryLabel(kind: MoneyKind, category?: SpendCategory) {
  if (kind === 'expense' && category) return categoryMeta[category].label
  return kindMeta[kind].label
}

export function needsPerson(kind: MoneyKind) {
  return [
    'lent',
    'lent-repaid',
    'borrowed',
    'borrowed-repaid',
    'loan-taken',
    'loan-repaid',
  ].includes(kind)
}

export const expenseCategories = Object.keys(categoryMeta) as SpendCategory[]
export const methods = Object.keys(methodMeta) as MoneyMethod[]
