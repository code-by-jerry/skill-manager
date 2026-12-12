import type { IncomingMessage, ServerResponse } from 'node:http'

type AiMode = 'rewrite' | 'subtasks' | 'parse-money' | 'parse-task' | 'chat'

interface AiRequestBody {
  mode?: AiMode
  text?: string
  contextLabel?: string
  today?: string
  projects?: Array<{ id: string; name: string }>
  history?: Array<{ role: 'user' | 'assistant'; content: string }>
  context?: unknown
}

const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions'
const GROQ_MODELS_URL = 'https://api.groq.com/openai/v1/models'
const PREFERRED_MODELS = [
  'llama-3.3-70b-versatile',
  'llama-3.1-8b-instant',
  'meta-llama/llama-4-scout-17b-16e-instruct',
  'openai/gpt-oss-20b',
  'openai/gpt-oss-120b',
  'qwen/qwen3-32b',
  'gemma2-9b-it',
]

let cachedModel: string | null = null

async function resolveGroqModel(groqKey: string, forceRefresh = false): Promise<string | null> {
  const configured = process.env.GROQ_MODEL?.trim().replace(/^["']|["']$/g, '')
  if (configured && !forceRefresh) return configured
  if (cachedModel && !forceRefresh) return cachedModel

  try {
    const res = await fetch(GROQ_MODELS_URL, {
      headers: { Authorization: `Bearer ${groqKey}` },
      signal: AbortSignal.timeout(4000),
    })
    if (!res.ok) return PREFERRED_MODELS[0]
    const data = (await res.json()) as { data?: Array<{ id?: string; active?: boolean }> }
    const available = (data.data ?? [])
      .filter((m) => m.id && m.active !== false)
      .map((m) => m.id!)
      .filter(
        (id) =>
          !/whisper|tts|guard|orpheus|playai|distil-whisper/i.test(id),
      )

    for (const candidate of PREFERRED_MODELS) {
      if (available.includes(candidate)) {
        cachedModel = candidate
        return candidate
      }
    }

    if (available.length > 0) {
      cachedModel = available[0]
      return cachedModel
    }
  } catch {
    /* fallback below */
  }

  return PREFERRED_MODELS[0]
}

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.end(JSON.stringify(payload))
}

async function readJsonBody(req: IncomingMessage): Promise<AiRequestBody> {
  if (typeof (req as IncomingMessage & { body?: unknown }).body === 'object' && (req as IncomingMessage & { body?: unknown }).body !== null) {
    return (req as IncomingMessage & { body: AiRequestBody }).body
  }

  const chunks: Buffer[] = []
  let total = 0
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk))
    total += buf.length
    if (total > 64 * 1024) throw new Error('Payload too large')
    chunks.push(buf)
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim()
  if (!raw) return {}
  return JSON.parse(raw) as AiRequestBody
}

async function verifyFirebaseIdToken(idToken: string): Promise<string | null> {
  const apiKey = process.env.VITE_FIREBASE_API_KEY?.trim()
  if (!apiKey || !idToken) return null

  try {
    const response = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
        signal: AbortSignal.timeout(4000),
      },
    )
    if (!response.ok) return null
    const data = (await response.json()) as { users?: Array<{ email?: string }> }
    return data.users?.[0]?.email?.trim().toLowerCase() ?? null
  } catch {
    return null
  }
}

function buildMessages(body: AiRequestBody): Array<{ role: 'system' | 'user' | 'assistant'; content: string }> {
  const mode = body.mode
  const today = body.today ?? new Date().toISOString().slice(0, 10)
  const projects = Array.isArray(body.projects) ? body.projects.slice(0, 20) : []

  if (mode === 'rewrite') {
    return [
      {
        role: 'system',
        content:
          'Rewrite the user text so it is clear, concise, and natural. Preserve all facts and meaning. Return ONLY the rewritten text without quotes or explanations.',
      },
      {
        role: 'user',
        content: `Context: ${body.contextLabel || 'note'}\nText:\n${(body.text ?? '').slice(0, 1200)}`,
      },
    ]
  }

  if (mode === 'subtasks') {
    return [
      {
        role: 'system',
        content:
          'Break the task into 3 to 5 short, actionable subtask titles. Return valid JSON ONLY: {"subtasks":["..."]}.',
      },
      {
        role: 'user',
        content: (body.text ?? '').slice(0, 800),
      },
    ]
  }

  if (mode === 'parse-money') {
    return [
      {
        role: 'system',
        content: [
          `Today is ${today}. Extract a personal money entry from the user's text as JSON ONLY.`,
          'Schema: {"direction":"in"|"out","kind":"salary"|"income"|"gift"|"refund"|"interest"|"loan-taken"|"borrowed"|"lent-repaid"|"expense"|"emi"|"fees"|"lent"|"loan-repaid"|"borrowed-repaid"|"investment","category":"food"|"groceries"|"travel"|"rent"|"bills"|"shopping"|"health"|"education"|"entertainment"|"subscriptions"|"family"|"other","method":"upi"|"cash"|"bank"|"card","amount":integer_positive,"date":"YYYY-MM-DD","note":string,"person":string,"projectId":string}.',
          `Projects available: ${JSON.stringify(projects)}. Use "" for projectId unless clearly matched. Default method "upi", kind "expense" for out or "income" for in.`,
        ].join('\n'),
      },
      {
        role: 'user',
        content: (body.text ?? '').slice(0, 400),
      },
    ]
  }

  if (mode === 'parse-task') {
    return [
      {
        role: 'system',
        content: [
          `Today is ${today}. Extract a project task from the user's text as JSON ONLY.`,
          'Schema: {"title":string,"notes":string,"priority":"low"|"medium"|"high","dueDate":"YYYY-MM-DD"|null,"estimateMinutes":number|null,"department":"engineering"|"web"|"mobile"|"api"|"design"|"devops"|"qa"|"product","taskType":"feature"|"bug"|"api-integration"|"ui-frontend"|"mobile-build"|"database"|"devops-deploy"|"ecommerce"|"qa-testing"|"code-review"|"ui-ux-design"|"client-meeting"|"internal-meeting"|"meeting"|"demo-review"|"standup-sync"|"client-support"|"planning-scope"|"content-copy"|"research"|"maintenance"|"docs","projectId":string,"subtasks":string[]}.',
          `Projects available: ${JSON.stringify(projects)}. Pick matching projectId or "" if none.`,
        ].join('\n'),
      },
      {
        role: 'user',
        content: (body.text ?? '').slice(0, 500),
      },
    ]
  }

  const history = Array.isArray(body.history)
    ? body.history
        .slice(-6)
        .filter((m) => (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
        .map((m) => ({ role: m.role, content: m.content.slice(0, 500) }))
    : []

  return [
    {
      role: 'system',
      content: [
        `You are JamAI, a concise assistant for Daily Jam (Projects & Money only). Today is ${today}.`,
        'All currency amounts are in Indian Rupees (INR). ALWAYS format amounts with the ₹ symbol (e.g. ₹14,103), NEVER use $.',
        'For balance questions: use accounts (by type bank vs cash), cashMethodBalance (for cash-method entries), and allTimeNet (overall net). Do not confuse total net with cash balance.',
        'Respond in JSON ONLY with: {"reply":string,"action"?:{"type":"create_task"|"move_task"|"add_money_entry","label":string,"payload":object}}.',
        'For read-only questions, omit "action". For create_task payload: {projectId,title,priority,dueDate,department?,taskType?,estimateMinutes?}. For move_task payload: {taskId,status:"todo"|"doing"|"blocked"|"done"}. For add_money_entry payload: {direction,kind,category,method,amount,date,note,person,projectId}.',
        `Workspace snapshot: ${JSON.stringify(body.context ?? {}).slice(0, 4000)}`,
      ].join('\n'),
    },
    ...history,
    { role: 'user', content: (body.text ?? '').slice(0, 600) },
  ]
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed' })
    return
  }

  const groqKey = process.env.GROQ_API_KEY?.trim().replace(/^["']|["']$/g, '')
  if (!groqKey) {
    sendJson(res, 503, { error: 'AI is not configured on the server.' })
    return
  }

  const authHeader = req.headers.authorization ?? ''
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : ''
  const email = await verifyFirebaseIdToken(token)
  if (!email) {
    sendJson(res, 401, { error: 'Sign in required to use AI.' })
    return
  }

  let body: AiRequestBody
  try {
    body = await readJsonBody(req)
  } catch {
    sendJson(res, 400, { error: 'Invalid request body.' })
    return
  }

  if (
    body.mode !== 'rewrite' &&
    body.mode !== 'subtasks' &&
    body.mode !== 'parse-money' &&
    body.mode !== 'parse-task' &&
    body.mode !== 'chat'
  ) {
    sendJson(res, 400, { error: 'Unsupported AI mode.' })
    return
  }

  if (!body.text?.trim()) {
    sendJson(res, 400, { error: 'Input text is required.' })
    return
  }

  const wantsJson = body.mode !== 'rewrite'
  const messages = buildMessages(body)

  const callGroq = (model: string) =>
    fetch(GROQ_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${groqKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        max_tokens: 450,
        ...(wantsJson ? { response_format: { type: 'json_object' } } : {}),
        messages,
      }),
      signal: AbortSignal.timeout(7500),
    })

  try {
    const initialModel = await resolveGroqModel(groqKey)
    let groqRes = await callGroq(initialModel ?? PREFERRED_MODELS[0])

    if (groqRes.status === 400 || groqRes.status === 404) {
      cachedModel = null
      const refreshedModel = await resolveGroqModel(groqKey, true)
      if (refreshedModel && refreshedModel !== initialModel) {
        groqRes = await callGroq(refreshedModel)
      }
    }

    if (!groqRes.ok) {
      const errJson = (await groqRes.json().catch(() => null)) as {
        error?: { message?: string }
      } | null
      const errMessage = errJson?.error?.message?.trim()
      console.error('[api/ai] Groq error:', groqRes.status, errMessage ?? '')

      const status = groqRes.status === 429 ? 429 : 502
      const message =
        groqRes.status === 429
          ? 'AI rate limit reached. Try again in a moment.'
          : groqRes.status === 401
            ? 'Groq API key was rejected. Check GROQ_API_KEY.'
            : errMessage || 'AI service unavailable.'
      sendJson(res, status, { error: message })
      return
    }

    const json = (await groqRes.json()) as {
      choices?: Array<{ message?: { content?: string } }>
    }
    const content = json.choices?.[0]?.message?.content?.trim()
    if (!content) {
      sendJson(res, 502, { error: 'AI returned an empty response.' })
      return
    }

    sendJson(res, 200, { result: content })
  } catch {
    sendJson(res, 504, { error: 'AI request timed out. Try again.' })
  }
}
