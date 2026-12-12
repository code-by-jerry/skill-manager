import type {
  BankAccount,
  Loan,
  MoneyDirection,
  MoneyEntry,
  MoneyEntryDraft,
  MoneyKind,
  MoneyMethod,
  RecurringEntry,
  SpendCategory,
} from '../../data/money/types'
import type {
  Organization,
  Project,
  ProjectTask,
  TaskDepartment,
  TaskPriority,
  TaskStatus,
  TaskType,
} from '../../data/projects/types'
import { addMonths, parseISODate, startOfMonth } from '../date'
import { accountBalances, inRange, savingsSummary, spendBreakdown, totalsFor, upcomingEmis } from '../money/aggregate'
import { isRecurringDue } from '../money/loans'
import { taskDepartments, taskTypes } from '../projects/meta'

const VALID_DIRECTIONS = new Set<MoneyDirection>(['in', 'out'])
const VALID_METHODS = new Set<MoneyMethod>(['upi', 'cash', 'bank', 'card'])
const VALID_KINDS = new Set<MoneyKind>([
  'salary',
  'income',
  'gift',
  'refund',
  'interest',
  'loan-taken',
  'borrowed',
  'lent-repaid',
  'expense',
  'emi',
  'fees',
  'lent',
  'loan-repaid',
  'borrowed-repaid',
  'investment',
])
const VALID_CATEGORIES = new Set<SpendCategory>([
  'food',
  'groceries',
  'travel',
  'rent',
  'bills',
  'shopping',
  'health',
  'education',
  'entertainment',
  'subscriptions',
  'family',
  'other',
])
const VALID_PRIORITIES = new Set<TaskPriority>(['low', 'medium', 'high'])
const VALID_STATUSES = new Set<TaskStatus>(['todo', 'doing', 'blocked', 'done'])
const VALID_DEPARTMENTS = new Set<TaskDepartment>(taskDepartments)
const VALID_TASK_TYPES = new Set<TaskType>(taskTypes)

function isIsoDate(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value.trim())
}

export function extractJsonObject(raw: string): Record<string, unknown> | null {
  const trimmed = raw.trim()
  if (!trimmed) return null
  const clean = trimmed
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim()

  try {
    const parsed = JSON.parse(clean)
    if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>
    }
    return null
  } catch {
    const start = clean.indexOf('{')
    const end = clean.lastIndexOf('}')
    if (start === -1 || end <= start) return null
    try {
      const parsed = JSON.parse(clean.slice(start, end + 1))
      if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>
      }
      return null
    } catch {
      return null
    }
  }
}

export function sanitizeSubtasksResult(raw: string): string[] | null {
  const obj = extractJsonObject(raw)
  if (!obj || !Array.isArray(obj.subtasks)) return null
  const items = obj.subtasks
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 6)
  return items.length > 0 ? items : null
}

export function sanitizeMoneyDraftResult(
  raw: string,
  today: string,
  validProjectIds: Set<string>,
): Partial<MoneyEntryDraft> | null {
  const obj = extractJsonObject(raw)
  if (!obj) return null

  const amountNum = typeof obj.amount === 'number' ? obj.amount : Number(obj.amount)
  const amount = Number.isFinite(amountNum) ? Math.max(0, Math.round(amountNum)) : 0
  if (amount <= 0) return null

  const direction: MoneyDirection = VALID_DIRECTIONS.has(obj.direction as MoneyDirection)
    ? (obj.direction as MoneyDirection)
    : 'out'

  const fallbackKind: MoneyKind = direction === 'in' ? 'income' : 'expense'
  const kind: MoneyKind = VALID_KINDS.has(obj.kind as MoneyKind)
    ? (obj.kind as MoneyKind)
    : fallbackKind

  const category: SpendCategory = VALID_CATEGORIES.has(obj.category as SpendCategory)
    ? (obj.category as SpendCategory)
    : 'other'

  const method: MoneyMethod = VALID_METHODS.has(obj.method as MoneyMethod)
    ? (obj.method as MoneyMethod)
    : 'upi'

  const date = isIsoDate(obj.date) ? obj.date.trim() : today
  const note = typeof obj.note === 'string' ? obj.note.trim().slice(0, 120) : ''
  const person = typeof obj.person === 'string' ? obj.person.trim().slice(0, 80) : ''
  const projectId =
    typeof obj.projectId === 'string' && validProjectIds.has(obj.projectId)
      ? obj.projectId
      : ''

  return {
    direction,
    kind,
    category,
    method,
    amount,
    date,
    note,
    person,
    projectId,
  }
}

export interface ParsedQuickTask {
  title: string
  notes: string
  priority: TaskPriority
  dueDate: string | null
  estimateMinutes?: number
  department?: TaskDepartment
  taskType?: TaskType
  projectId: string
  subtasks: string[]
}

export function sanitizeTaskDraftResult(
  raw: string,
  validProjectIds: Set<string>,
): ParsedQuickTask | null {
  const obj = extractJsonObject(raw)
  if (!obj) return null

  const title = typeof obj.title === 'string' ? obj.title.trim().slice(0, 160) : ''
  if (!title) return null

  const notes = typeof obj.notes === 'string' ? obj.notes.trim().slice(0, 600) : ''
  const priority: TaskPriority = VALID_PRIORITIES.has(obj.priority as TaskPriority)
    ? (obj.priority as TaskPriority)
    : 'medium'
  const dueDate = isIsoDate(obj.dueDate) ? obj.dueDate.trim() : null
  const estimateRaw =
    typeof obj.estimateMinutes === 'number' ? obj.estimateMinutes : Number(obj.estimateMinutes)
  const estimateMinutes =
    Number.isFinite(estimateRaw) && estimateRaw > 0
      ? Math.min(480, Math.round(estimateRaw))
      : undefined
  const projectId =
    typeof obj.projectId === 'string' && validProjectIds.has(obj.projectId)
      ? obj.projectId
      : ''
  const subtasks = Array.isArray(obj.subtasks)
    ? obj.subtasks
        .filter((s): s is string => typeof s === 'string')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 6)
    : []

  const department = VALID_DEPARTMENTS.has(obj.department as TaskDepartment)
    ? (obj.department as TaskDepartment)
    : undefined
  const taskType = VALID_TASK_TYPES.has(obj.taskType as TaskType)
    ? (obj.taskType as TaskType)
    : undefined

  return {
    title,
    notes,
    priority,
    dueDate,
    estimateMinutes,
    department,
    taskType,
    projectId,
    subtasks,
  }
}

export type JamAction =
  | {
      type: 'create_task'
      label: string
      payload: {
        projectId: string
        title: string
        priority: TaskPriority
        dueDate: string | null
        department?: TaskDepartment
        taskType?: TaskType
        estimateMinutes?: number
      }
    }
  | {
      type: 'move_task'
      label: string
      payload: {
        taskId: string
        status: TaskStatus
      }
    }
  | {
      type: 'add_money_entry'
      label: string
      payload: MoneyEntryDraft
    }

export interface JamChatReply {
  reply: string
  action?: JamAction
}

export function sanitizeJamReply(
  raw: string,
  today: string,
  validProjectIds: Set<string>,
  validTaskIds: Set<string>,
): JamChatReply | null {
  const obj = extractJsonObject(raw)
  if (!obj) return null
  const reply = typeof obj.reply === 'string' ? obj.reply.trim() : ''
  if (!reply) return null

  let action: JamAction | undefined
  if (typeof obj.action === 'object' && obj.action !== null) {
    const rawAction = obj.action as Record<string, unknown>
    const payload =
      typeof rawAction.payload === 'object' && rawAction.payload !== null
        ? (rawAction.payload as Record<string, unknown>)
        : null
    const label = typeof rawAction.label === 'string' ? rawAction.label.trim() : ''

    if (rawAction.type === 'create_task' && payload) {
      const title = typeof payload.title === 'string' ? payload.title.trim().slice(0, 160) : ''
      const projectId =
        typeof payload.projectId === 'string' && validProjectIds.has(payload.projectId)
          ? payload.projectId
          : ''
      if (title && projectId) {
        const priority: TaskPriority = VALID_PRIORITIES.has(payload.priority as TaskPriority)
          ? (payload.priority as TaskPriority)
          : 'medium'
        const dueDate = isIsoDate(payload.dueDate) ? payload.dueDate.trim() : null
        const department = VALID_DEPARTMENTS.has(payload.department as TaskDepartment)
          ? (payload.department as TaskDepartment)
          : undefined
        const taskType = VALID_TASK_TYPES.has(payload.taskType as TaskType)
          ? (payload.taskType as TaskType)
          : undefined
        const estRaw =
          typeof payload.estimateMinutes === 'number'
            ? payload.estimateMinutes
            : Number(payload.estimateMinutes)
        const estimateMinutes =
          Number.isFinite(estRaw) && estRaw > 0 ? Math.min(480, Math.round(estRaw)) : undefined
        action = {
          type: 'create_task',
          label: label || `Create task "${title}"`,
          payload: { projectId, title, priority, dueDate, department, taskType, estimateMinutes },
        }
      }
    } else if (rawAction.type === 'move_task' && payload) {
      const taskId =
        typeof payload.taskId === 'string' && validTaskIds.has(payload.taskId)
          ? payload.taskId
          : ''
      const status = VALID_STATUSES.has(payload.status as TaskStatus)
        ? (payload.status as TaskStatus)
        : null
      if (taskId && status) {
        action = {
          type: 'move_task',
          label: label || `Move task to ${status}`,
          payload: { taskId, status },
        }
      }
    } else if (rawAction.type === 'add_money_entry' && payload) {
      const parsed = sanitizeMoneyDraftResult(JSON.stringify(payload), today, validProjectIds)
      if (parsed && parsed.amount && parsed.amount > 0) {
        action = {
          type: 'add_money_entry',
          label: label || `Log ₹${parsed.amount}`,
          payload: {
            date: parsed.date ?? today,
            direction: parsed.direction ?? 'out',
            kind: parsed.kind ?? 'expense',
            category: parsed.category ?? 'other',
            method: parsed.method ?? 'upi',
            amount: parsed.amount,
            note: parsed.note ?? '',
            person: parsed.person ?? '',
            projectId: parsed.projectId ?? '',
          },
        }
      }
    }
  }

  return action ? { reply, action } : { reply }
}

/**
 * Compact Projects + Money snapshot for JamAI (excludes Study completely).
 */
export function buildCompactAiContext(
  projects: Project[],
  tasks: ProjectTask[],
  entries: MoneyEntry[],
  today: string,
  accounts: BankAccount[] = [],
  extras: {
    loans?: Loan[]
    recurring?: RecurringEntry[]
    organizations?: Organization[]
  } = {},
) {
  const activeProjects = projects
    .filter((p) => !p.archived)
    .slice(0, 15)
    .map((p) => ({ id: p.id, name: p.name, key: p.key, status: p.status }))

  const openTasks = tasks
    .filter((t) => t.status !== 'done')
    .sort((a, b) => (a.dueDate ?? '9999-99-99').localeCompare(b.dueDate ?? '9999-99-99'))
    .slice(0, 30)
    .map((t) => ({
      id: t.id,
      code: t.code,
      projectId: t.projectId,
      title: t.title,
      status: t.status,
      priority: t.priority,
      dueDate: t.dueDate,
      department: t.department,
      taskType: t.taskType,
    }))

  const monthStart = startOfMonth(parseISODate(today))
  const monthEntries = inRange(entries, monthStart, addMonths(monthStart, 1))
  const monthTotals = totalsFor(monthEntries)
  const allTimeTotals = totalsFor(entries)
  const savings = savingsSummary(monthEntries, entries)
  const topSpend = spendBreakdown(monthEntries)
    .slice(0, 5)
    .map((row) => ({ category: row.key, amount: row.amount }))
  const activeAccounts = accountBalances(accounts, entries)
    .filter((row) => !row.account.archived)
    .slice(0, 10)
    .map((row) => ({
      name: row.account.name,
      type: row.account.type,
      balance: row.balance,
    }))
  const cashEntries = entries.filter((e) => e.method === 'cash')
  const cashMethodBalance = totalsFor(cashEntries).net
  const refDate = parseISODate(today)
  const emisDueSoon = upcomingEmis(extras.loans ?? [], 14, refDate)
    .slice(0, 5)
    .map((e) => ({ loan: e.label, amount: e.amount, dueDate: e.dueDate, daysAway: e.daysAway }))
  const recurringDueNow = (extras.recurring ?? [])
    .filter((r) => isRecurringDue(r, refDate))
    .slice(0, 5)
    .map((r) => ({ note: r.note || r.kind, amount: r.amount, dayOfMonth: r.dayOfMonth }))
  const orgs = (extras.organizations ?? [])
    .slice(0, 10)
    .map((o) => ({ id: o.id, name: o.name }))

  return {
    organizations: orgs,
    projects: activeProjects,
    openTasks,
    moneyThisMonth: {
      in: monthTotals.in,
      out: monthTotals.out,
      net: monthTotals.net,
      savedThisMonth: savings.monthSaved,
      allTimeInvested: savings.allTimeInvested,
      allTimeNet: allTimeTotals.net,
      cashMethodBalance,
      accounts: activeAccounts,
      upcomingEmis: emisDueSoon,
      recurringDueNow,
      topSpend,
    },
  }
}
