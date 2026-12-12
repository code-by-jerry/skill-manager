import type { MoneyEntryDraft } from '../../data/money/types'
import { getCurrentUserIdToken } from '../firebase'
import {
  sanitizeJamReply,
  sanitizeMoneyDraftResult,
  sanitizeSubtasksResult,
  sanitizeTaskDraftResult,
  type JamChatReply,
  type ParsedQuickTask,
} from './parsers'

export interface AiChatMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

export type AiResult<T> = { ok: true; data: T } | { ok: false; error: string }

/** Controlled by `VITE_AI_ENABLED` (default `false`). */
export const aiEnabled = import.meta.env.VITE_AI_ENABLED === 'true'

const AI_TIMEOUT_MS = 8000

async function callAiEndpoint(body: Record<string, unknown>): Promise<AiResult<string>> {
  if (!aiEnabled) {
    return { ok: false, error: 'AI is disabled.' }
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { ok: false, error: 'You are offline. AI needs an internet connection.' }
  }

  const token = await getCurrentUserIdToken()
  if (!token) {
    return { ok: false, error: 'Sign in required to use AI.' }
  }

  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), AI_TIMEOUT_MS)

  try {
    const response = await fetch('/api/ai', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    })

    const data = (await response.json().catch(() => null)) as
      | { result?: string; error?: string }
      | null

    if (!response.ok || !data?.result) {
      return {
        ok: false,
        error: data?.error || 'AI could not respond right now. Please try again.',
      }
    }

    return { ok: true, data: data.result }
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      return { ok: false, error: 'AI took too long to respond. Continue manually.' }
    }
    return { ok: false, error: 'Could not reach AI service. Continue manually.' }
  } finally {
    window.clearTimeout(timer)
  }
}

export async function rewriteText(text: string, contextLabel: string): Promise<AiResult<string>> {
  const trimmed = text.trim()
  if (!trimmed) return { ok: false, error: 'Enter some text first.' }
  const res = await callAiEndpoint({ mode: 'rewrite', text: trimmed, contextLabel })
  if (!res.ok) return res
  const cleaned = res.data.replace(/^["']|["']$/g, '').trim()
  return cleaned ? { ok: true, data: cleaned } : { ok: false, error: 'No rewrite returned.' }
}

export async function suggestSubtasks(title: string, notes?: string): Promise<AiResult<string[]>> {
  const prompt = [title.trim(), notes?.trim()].filter(Boolean).join('\n')
  if (!prompt) return { ok: false, error: 'Add a task title first.' }
  const res = await callAiEndpoint({ mode: 'subtasks', text: prompt })
  if (!res.ok) return res
  const subtasks = sanitizeSubtasksResult(res.data)
  return subtasks
    ? { ok: true, data: subtasks }
    : { ok: false, error: 'Could not parse subtask suggestions.' }
}

export async function parseQuickMoney(
  text: string,
  today: string,
  projects: Array<{ id: string; name: string }>,
): Promise<AiResult<Partial<MoneyEntryDraft>>> {
  const trimmed = text.trim()
  if (!trimmed) return { ok: false, error: 'Describe the entry first.' }
  const res = await callAiEndpoint({
    mode: 'parse-money',
    text: trimmed,
    today,
    projects: projects.map((p) => ({ id: p.id, name: p.name })),
  })
  if (!res.ok) return res
  const parsed = sanitizeMoneyDraftResult(
    res.data,
    today,
    new Set(projects.map((p) => p.id)),
  )
  return parsed
    ? { ok: true, data: parsed }
    : { ok: false, error: 'Could not read an amount from that. Try entering manually.' }
}

export async function parseQuickTask(
  text: string,
  today: string,
  projects: Array<{ id: string; name: string }>,
): Promise<AiResult<ParsedQuickTask>> {
  const trimmed = text.trim()
  if (!trimmed) return { ok: false, error: 'Describe the task first.' }
  const res = await callAiEndpoint({
    mode: 'parse-task',
    text: trimmed,
    today,
    projects: projects.map((p) => ({ id: p.id, name: p.name })),
  })
  if (!res.ok) return res
  const parsed = sanitizeTaskDraftResult(res.data, new Set(projects.map((p) => p.id)))
  return parsed
    ? { ok: true, data: parsed }
    : { ok: false, error: 'Could not parse task details. Try entering manually.' }
}

export async function askJamAi(
  text: string,
  history: Array<{ role: 'user' | 'assistant'; content: string }>,
  context: unknown,
  today: string,
  validProjectIds: Set<string>,
  validTaskIds: Set<string>,
): Promise<AiResult<JamChatReply>> {
  const trimmed = text.trim()
  if (!trimmed) return { ok: false, error: 'Ask a question or give a command.' }
  const res = await callAiEndpoint({
    mode: 'chat',
    text: trimmed,
    history,
    context,
    today,
  })
  if (!res.ok) return res
  const parsed = sanitizeJamReply(res.data, today, validProjectIds, validTaskIds)
  return parsed
    ? { ok: true, data: parsed }
    : { ok: false, error: 'JamAI gave an unreadable response. Try rephrasing.' }
}

export async function suggest(text: string): Promise<string> {
  const res = await rewriteText(text, 'suggestion')
  if (!res.ok) throw new Error(res.error)
  return res.data
}

export async function rewrite(text: string): Promise<string> {
  const res = await rewriteText(text, 'rewrite')
  if (!res.ok) throw new Error(res.error)
  return res.data
}

export async function chat(messages: AiChatMessage[]): Promise<string> {
  const lastUser = [...messages].reverse().find((m) => m.role === 'user')?.content ?? ''
  const res = await callAiEndpoint({ mode: 'chat', text: lastUser })
  if (!res.ok) throw new Error(res.error)
  return res.data
}
