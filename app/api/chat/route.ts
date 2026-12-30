import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  safeValidateUIMessages,
  streamText,
  toUIMessageStream,
  type UIMessage,
} from 'ai'
import { openai } from '@ai-sdk/openai'
import { briefSchema, describeBrief } from '@/lib/brief'
import { getCurrentUser } from '@/lib/supabase/server'
import { loadTripWorkspace } from '@/lib/trips/server'
import { z } from 'zod'

export const maxDuration = 30

const MAX_MESSAGES = 200
const MAX_CONTEXT_MESSAGES = 40
const MAX_CONVERSATION_CHARS = 250_000

export async function POST(req: Request) {
  if (!process.env.OPENAI_API_KEY) {
    return Response.json({ error: 'Chat is not configured on the server.' }, { status: 503 })
  }

  const rawBody: unknown = await req.json().catch(() => null)
  const request = z.object({
    messages: z.unknown(),
    brief: z.unknown().optional(),
    tripId: z.string().uuid().optional(),
  }).safeParse(rawBody)
  if (!request.success) {
    return Response.json({ error: 'Invalid conversation' }, { status: 400 })
  }
  if (!Array.isArray(request.data.messages) || request.data.messages.length === 0 || request.data.messages.length > MAX_MESSAGES) {
    return Response.json({ error: 'Invalid conversation' }, { status: 400 })
  }
  const validatedMessages = await safeValidateUIMessages({ messages: request.data.messages })
  if (!validatedMessages.success) {
    return Response.json({ error: 'Invalid conversation' }, { status: 400 })
  }
  if (JSON.stringify(validatedMessages.data).length > MAX_CONVERSATION_CHARS) {
    return Response.json({ error: 'Conversation is too long to send.' }, { status: 413 })
  }
  const messages: UIMessage[] = validatedMessages.data.slice(-MAX_CONTEXT_MESSAGES)

  let brief = briefSchema.safeParse(request.data.brief)
  let savedTripContext = ''
  if (request.data.tripId !== undefined) {
    const { client, user } = await getCurrentUser()
    if (!client) {
      return Response.json({ error: 'Saved trips are not configured on the server.' }, { status: 503 })
    }
    if (!user) {
      return Response.json({ error: 'Sign in to use the concierge for this trip.' }, { status: 401 })
    }
    const trip = await loadTripWorkspace(client, request.data.tripId)
    if (!trip.ok) {
      return Response.json(
        { error: trip.reason === 'not-found' ? 'Trip not found.' : 'Trip context could not be loaded.' },
        { status: trip.reason === 'not-found' ? 404 : 503 },
      )
    }
    brief = { success: true, data: trip.value.brief }
    const itinerary = trip.value.itinerary?.parsedContent
    const budget = trip.value.budgetItems.map((item) => ({
      category: item.category,
      description: item.description,
      destination: item.destination,
      subtotalEUR: (Number(item.unit_price) * item.quantity * item.party_size).toFixed(2),
      status: item.price_status,
    }))
    savedTripContext =
      `\n\nSaved trip context for "${trip.value.trip.name}":\n` +
      JSON.stringify({
        travelBrief: trip.value.brief,
        itinerary: itinerary
          ? {
              title: itinerary.title,
              summary: itinerary.summary,
              days: itinerary.days.map((day) => ({
                day: day.day,
                location: day.location,
                theme: day.theme,
                stay: day.stay,
                activities: [day.morning, day.afternoon, day.evening],
              })),
            }
          : null,
        budgetEstimateEUR: budget,
        budgetWarning: 'All budget amounts are configurable estimates, not quotes or confirmed prices.',
      })
  }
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
      'Never claim to have made a booking, verified a live price or confirmed availability; ' +
      'label price guidance as estimates and offer to include requests in the proposal instead.' +
      briefContext + savedTripContext,
    messages: await convertToModelMessages(messages),
  })

  return createUIMessageStreamResponse({
    stream: toUIMessageStream({ stream: result.stream }),
  })
}
