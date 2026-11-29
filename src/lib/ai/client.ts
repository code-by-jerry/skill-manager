export interface AiChatMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

/** Controlled by `VITE_AI_ENABLED` (default `false`); AI assistant features stay disabled for now. */
export const aiEnabled = import.meta.env.VITE_AI_ENABLED === 'true'

export async function suggest(_text: string): Promise<string> {
  throw new Error('Not enabled.')
}

export async function rewrite(_text: string): Promise<string> {
  throw new Error('Not enabled.')
}

export async function chat(_messages: AiChatMessage[]): Promise<string> {
  throw new Error('Not enabled.')
}
