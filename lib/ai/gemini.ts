import 'server-only'
import { serverEnv } from '@/lib/env/server'

/**
 * Minimal Gemini REST client (server-only). The API key is read from the server
 * environment and sent in a header; it never reaches the browser or the logs.
 */

export interface ChatTurn {
  role: 'user' | 'model'
  text: string
}

export class AIUnavailableError extends Error {}

export function aiConfigured(): boolean {
  return Boolean(serverEnv().GEMINI_API_KEY)
}

function endpoint(model: string, stream: boolean) {
  const method = stream ? 'streamGenerateContent?alt=sse' : 'generateContent'
  return `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:${method}`
}

function body(system: string, turns: ChatTurn[], maxTokens: number) {
  return JSON.stringify({
    systemInstruction: { parts: [{ text: system }] },
    contents: turns.map((t) => ({ role: t.role, parts: [{ text: t.text }] })),
    generationConfig: { temperature: 0.4, maxOutputTokens: maxTokens },
  })
}

async function call(stream: boolean, system: string, turns: ChatTurn[], maxTokens: number, signal?: AbortSignal) {
  const env = serverEnv()
  if (!env.GEMINI_API_KEY) throw new AIUnavailableError('The AI mentor is not configured. Add GEMINI_API_KEY to your .env file and restart the app.')
  const res = await fetch(endpoint(env.GEMINI_MODEL, stream), {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
    body: body(system, turns, maxTokens),
    signal,
  })
  if (!res.ok) {
    const status = res.status
    const hint =
      status === 400 || status === 403
        ? 'Gemini rejected the request. Check that GEMINI_API_KEY is valid.'
        : status === 404
          ? `The model "${env.GEMINI_MODEL}" was not found. Set GEMINI_MODEL in .env to a current model.`
          : status === 429
            ? 'Gemini rate limit reached. Wait a minute and try again.'
            : `Gemini returned an error (HTTP ${status}).`
    throw new AIUnavailableError(hint)
  }
  return { res, model: env.GEMINI_MODEL }
}

/** Streams text chunks. Yields strings; returns token usage when finished. */
export async function* streamChat(system: string, turns: ChatTurn[], opts: { maxTokens?: number; signal?: AbortSignal } = {}): AsyncGenerator<string, { tokensIn?: number; tokensOut?: number; model: string }> {
  const { res, model } = await call(true, system, turns, opts.maxTokens ?? 2048, opts.signal)
  const reader = res.body!.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let usage: { promptTokenCount?: number; candidatesTokenCount?: number } = {}
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    let nl: number
    while ((nl = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, nl).trim()
      buffer = buffer.slice(nl + 1)
      if (!line.startsWith('data:')) continue
      try {
        const json = JSON.parse(line.slice(5))
        const text = (json.candidates?.[0]?.content?.parts ?? []).map((p: { text?: string }) => p.text ?? '').join('')
        if (json.usageMetadata) usage = json.usageMetadata
        if (text) yield text
      } catch {
        // ignore keep-alive or partial lines
      }
    }
  }
  return { tokensIn: usage.promptTokenCount, tokensOut: usage.candidatesTokenCount, model }
}

export async function generate(system: string, prompt: string, maxTokens = 4096): Promise<{ text: string; model: string }> {
  const { res, model } = await call(false, system, [{ role: 'user', text: prompt }], maxTokens)
  const json = await res.json()
  const text = (json.candidates?.[0]?.content?.parts ?? []).map((p: { text?: string }) => p.text ?? '').join('')
  if (!text) throw new AIUnavailableError('Gemini returned an empty response. Try again.')
  return { text, model }
}
