import { describe, expect, it } from 'vitest'
import {
  extractJsonObject,
  sanitizeJamReply,
  sanitizeMoneyDraftResult,
  sanitizeSubtasksResult,
  sanitizeTaskDraftResult,
} from './parsers'

describe('AI response parsers and fail-safe sanitizers', () => {
  const projects = new Set(['proj-1'])
  const tasks = new Set(['task-1'])

  it('extracts JSON wrapped in markdown fences', () => {
    expect(extractJsonObject('```json\n{"amount": 120}\n```')).toEqual({ amount: 120 })
    expect(extractJsonObject('not json at all')).toBeNull()
  })

  it('sanitizes money drafts with whole-rupee positive amounts and valid enums', () => {
    const parsed = sanitizeMoneyDraftResult(
      JSON.stringify({
        direction: 'out',
        kind: 'invalid-kind',
        category: 'food',
        method: 'upi',
        amount: 149.6,
        date: '2026-12-12',
        note: 'coffee',
        person: '',
        projectId: 'unknown-proj',
      }),
      '2026-12-12',
      projects,
    )

    expect(parsed).toEqual({
      direction: 'out',
      kind: 'expense',
      category: 'food',
      method: 'upi',
      amount: 150,
      date: '2026-12-12',
      note: 'coffee',
      person: '',
      projectId: '',
    })

    expect(sanitizeMoneyDraftResult('{"amount": -50}', '2026-12-12', projects)).toBeNull()
  })

  it('sanitizes quick task drafts and rejects empty titles', () => {
    const parsed = sanitizeTaskDraftResult(
      JSON.stringify({
        title: 'Ship mobile board',
        priority: 'high',
        dueDate: '2026-12-15',
        estimateMinutes: 90,
        department: 'mobile',
        taskType: 'client-meeting',
        projectId: 'proj-1',
        subtasks: ['Tabs', 'Filter sheet'],
      }),
      projects,
    )

    expect(parsed).toEqual({
      title: 'Ship mobile board',
      notes: '',
      priority: 'high',
      dueDate: '2026-12-15',
      estimateMinutes: 90,
      department: 'mobile',
      taskType: 'client-meeting',
      projectId: 'proj-1',
      subtasks: ['Tabs', 'Filter sheet'],
    })
    expect(sanitizeTaskDraftResult('{"title":"   "}', projects)).toBeNull()
  })

  it('sanitizes subtasks and JamAI actions safely', () => {
    expect(sanitizeSubtasksResult('{"subtasks":["One","Two",""]}')).toEqual(['One', 'Two'])

    const replyWithValidMove = sanitizeJamReply(
      JSON.stringify({
        reply: 'Moving that task to doing.',
        action: { type: 'move_task', label: 'Move to Doing', payload: { taskId: 'task-1', status: 'doing' } },
      }),
      '2026-12-12',
      projects,
      tasks,
    )
    expect(replyWithValidMove?.action?.type).toBe('move_task')

    const replyWithUnknownTask = sanitizeJamReply(
      JSON.stringify({
        reply: 'Trying to move unknown task.',
        action: { type: 'move_task', label: 'Move', payload: { taskId: 'nope', status: 'doing' } },
      }),
      '2026-12-12',
      projects,
      tasks,
    )
    expect(replyWithUnknownTask).toEqual({ reply: 'Trying to move unknown task.' })
  })
})
