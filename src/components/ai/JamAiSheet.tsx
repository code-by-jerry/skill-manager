import { Check, Send, Sparkles } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { aiEnabled, askJamAi } from '../../lib/ai/client'
import { buildCompactAiContext, type JamAction } from '../../lib/ai/parsers'
import { cn } from '../../lib/cn'
import { formatMoney } from '../../lib/money/format'
import { useClock } from '../../store/clock-context'
import { useMoney } from '../../store/money-context'
import { useProjects } from '../../store/projects-context'
import { useToast } from '../../store/toast-context'
import { BottomSheet } from '../ui/BottomSheet'

interface ChatItem {
  id: string
  role: 'user' | 'assistant'
  text: string
  action?: JamAction
  actionDone?: boolean
  error?: boolean
}

const PROMPTS = [
  'What tasks are overdue?',
  'How much did I spend this month?',
  'Log 150 coffee via upi',
]

export function JamAiSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { today } = useClock()
  const { projects, organizations, tasks, saveTask, moveTask } = useProjects()
  const { entries, accounts, loans, recurring, addEntry } = useMoney()
  const { notify } = useToast()
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [messages, setMessages] = useState<ChatItem[]>([])

  const validProjectIds = useMemo(
    () => new Set(projects.filter((p) => !p.archived).map((p) => p.id)),
    [projects],
  )
  const validTaskIds = useMemo(() => new Set(tasks.map((t) => t.id)), [tasks])

  if (!aiEnabled || !open) return null

  const sendPrompt = async (promptText: string) => {
    const trimmed = promptText.trim()
    if (!trimmed || busy) return

    const userMsg: ChatItem = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    }
    const nextMessages = [...messages, userMsg]
    setMessages(nextMessages)
    setInput('')
    setBusy(true)

    const history = nextMessages
      .filter((m) => !m.error)
      .slice(-6)
      .map((m) => ({ role: m.role, content: m.text }))

    const context = buildCompactAiContext(projects, tasks, entries, today, accounts, {
      loans,
      recurring,
      organizations,
    })
    const res = await askJamAi(trimmed, history, context, today, validProjectIds, validTaskIds)

    setBusy(false)

    if (!res.ok) {
      setMessages((current) => [
        ...current,
        { id: `a-${Date.now()}`, role: 'assistant', text: res.error, error: true },
      ])
      return
    }

    setMessages((current) => [
      ...current,
      {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: res.data.reply,
        action: res.data.action,
      },
    ])
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    void sendPrompt(input)
  }

  const handleConfirmAction = async (msgId: string, action: JamAction) => {
    try {
      if (action.type === 'create_task') {
        await saveTask({
          projectId: action.payload.projectId,
          title: action.payload.title,
          notes: '',
          status: 'todo',
          priority: action.payload.priority,
          dueDate: action.payload.dueDate,
          department: action.payload.department ?? 'engineering',
          taskType: action.payload.taskType ?? 'feature',
          estimateMinutes: action.payload.estimateMinutes,
          subtasks: [],
          milestoneId: '',
        })
        notify(`Task "${action.payload.title}" added.`)
      } else if (action.type === 'move_task') {
        moveTask(
          action.payload.taskId,
          action.payload.status,
          action.payload.status === 'done'
            ? { closingStatus: 'completed', closingNote: 'Completed via JamAI' }
            : undefined,
        )
        notify('Task status updated.')
      } else if (action.type === 'add_money_entry') {
        addEntry(action.payload)
        notify(`${formatMoney(action.payload.amount)} recorded.`)
      }

      setMessages((current) =>
        current.map((item) => (item.id === msgId ? { ...item, actionDone: true } : item)),
      )
    } catch {
      notify('Could not apply action. Please try manually.', 'error')
    }
  }

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      subtitle="Projects & Money"
      title="JamAI"
      footer={
        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <input
            type="text"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="Ask or command (e.g. Log 120 tea)…"
            aria-label="Message JamAI"
            disabled={busy}
            className="h-10 min-w-0 flex-1 rounded-xl border border-line bg-canvas/60 px-3 text-[16px] text-ink placeholder:text-muted/70 focus:border-accent focus:bg-surface sm:text-[13px]"
          />
          <button
            type="submit"
            disabled={busy || !input.trim()}
            aria-label="Send message"
            className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent text-white transition-colors hover:bg-accent-hover disabled:opacity-40 dark:text-canvas"
          >
            <Send className="size-4" strokeWidth={2} aria-hidden="true" />
          </button>
        </form>
      }
    >
      {messages.length === 0 ? (
        <div className="py-4">
          <div className="flex items-center gap-2 text-[12.5px] font-medium text-ink">
            <Sparkles className="size-4 text-accent" strokeWidth={2} aria-hidden="true" />
            <span>Ask about Projects or Money, or log with one line.</span>
          </div>
          <p className="mt-1 text-[11.5px] leading-relaxed text-muted">
            Actions always ask for confirmation before saving.
          </p>

          <div className="mt-4 flex flex-wrap gap-2">
            {PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => void sendPrompt(prompt)}
                className="rounded-xl border border-line bg-canvas/60 px-3 py-1.5 text-[12px] font-medium text-ink-soft transition-colors hover:border-line-strong hover:bg-soft hover:text-ink"
              >
                {prompt}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-3 py-1">
          {messages.map((item) => (
            <div
              key={item.id}
              className={cn(
                'flex flex-col gap-2',
                item.role === 'user' ? 'items-end' : 'items-start',
              )}
            >
              <div
                className={cn(
                  'max-w-[88%] rounded-2xl px-3.5 py-2 text-[13px] leading-relaxed',
                  item.role === 'user'
                    ? 'bg-accent text-white dark:text-canvas'
                    : item.error
                      ? 'border border-danger/25 bg-danger-soft text-danger'
                      : 'border border-line bg-canvas/60 text-ink',
                )}
              >
                {item.text}
              </div>

              {item.action ? (
                <div className="flex max-w-[90%] items-center gap-2.5 rounded-xl border border-line bg-surface px-3 py-2 shadow-card">
                  <span className="min-w-0 flex-1 truncate text-[12px] font-medium text-ink">
                    {item.action.label}
                  </span>
                  {item.actionDone ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-success">
                      <Check className="size-3.5" strokeWidth={2.2} aria-hidden="true" />
                      Done
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handleConfirmAction(item.id, item.action!)}
                      className="inline-flex h-7 shrink-0 items-center rounded-lg bg-accent px-2.5 text-[11px] font-semibold text-white transition-colors hover:bg-accent-hover dark:text-canvas"
                    >
                      Confirm
                    </button>
                  )}
                </div>
              ) : null}
            </div>
          ))}

          {busy ? (
            <div className="inline-flex items-center gap-2 rounded-2xl border border-line bg-canvas/60 px-3.5 py-2 text-[12px] text-muted">
              <Sparkles className="size-3.5 animate-pulse text-accent" aria-hidden="true" />
              Thinking…
            </div>
          ) : null}
        </div>
      )}
    </BottomSheet>
  )
}
