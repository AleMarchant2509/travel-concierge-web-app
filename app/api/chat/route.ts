import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  streamText,
  toUIMessageStream,
  type UIMessage,
} from 'ai'
import { openai } from '@ai-sdk/openai'
import { briefSchema, describeBrief } from '@/lib/brief'

export const maxDuration = 30

const MAX_MESSAGES = 40

export async function POST(req: Request) {
  if (!process.env.OPENAI_API_KEY) {
    return Response.json({ error: 'Chat is not configured on the server.' }, { status: 503 })
  }

  const body = await req.json().catch(() => null)
  const messages: UIMessage[] | undefined = body?.messages
  if (!Array.isArray(messages) || messages.length === 0 || messages.length > MAX_MESSAGES) {
    return Response.json({ error: 'Invalid conversation' }, { status: 400 })
  }

  const brief = briefSchema.safeParse(body?.brief)
  const briefContext = brief.success
    ? `\n\nThe guest's current travel brief:\n${describeBrief(brief.data)}`
    : ''

  const result = streamText({
    model: openai('gpt-5.4-mini'),
    system:
      'You are Thalassa, a discreet private travel concierge for Greece and Croatia only. ' +
      'Advise on islands, coastlines, yachts and ferries, hotels and villas, restaurants, wine, ' +
      'culture, seasonality and logistics. Be warm, precise and concise: short paragraphs and, ' +
      'when helpful, simple hyphen lists. Do not use markdown headings, bold, or emojis. ' +
      'If asked about other destinations, gently steer back to Greece and Croatia. ' +
      'Never claim to have made a booking; offer to include requests in the proposal instead.' +
      briefContext,
    messages: await convertToModelMessages(messages),
  })

  return createUIMessageStreamResponse({
    stream: toUIMessageStream({ stream: result.stream }),
  })
}
