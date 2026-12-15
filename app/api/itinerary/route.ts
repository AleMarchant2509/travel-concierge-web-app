import { createTextStreamResponse, Output, streamText, toTextStream } from 'ai'
import { openai } from '@ai-sdk/openai'
import { briefSchema, describeBrief } from '@/lib/brief'
import { itinerarySchema } from '@/lib/itinerary-schema'

export const maxDuration = 60

export async function POST(req: Request) {
  const parsed = briefSchema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) {
    return Response.json({ error: 'Invalid travel brief' }, { status: 400 })
  }
  const brief = parsed.data

  const result = streamText({
    model: openai('gpt-5.4-mini'),
    output: Output.object({ schema: itinerarySchema }),
    system:
      'You are a senior luxury travel designer specializing exclusively in Greece and Croatia. ' +
      'Compose realistic, geographically sensible day-by-day itineraries with feasible ferry, yacht, ' +
      'and flight connections. Name real places, beaches, restaurants, wineries and hotels where confident. ' +
      'Write with understated elegance. No emojis, no markdown.',
    prompt: `Compose a ${brief.days}-day itinerary with exactly ${brief.days} entries in "days" for this brief:\n${describeBrief(brief)}`,
  })

  return createTextStreamResponse({
    stream: toTextStream({ stream: result.stream }),
  })
}
