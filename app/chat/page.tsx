import type { Metadata } from 'next'
import { BriefSummary } from '@/components/brief-summary'
import { ConciergeChat } from '@/components/chat/concierge-chat'
import { PageIntro } from '@/components/page-intro'
import { hasBrief, parseBrief } from '@/lib/brief'
import { loadRequestedTrip } from '@/lib/trips/server'
import Link from 'next/link'

export const metadata: Metadata = { title: 'AI concierge' }

export default async function ChatPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const trip = await loadRequestedTrip(params.tripId)
  if (trip.error) {
    return (
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-10 px-5 py-12 md:px-8 md:py-20">
        <PageIntro eyebrow="Concierge" title="This saved trip is unavailable." description={trip.error} />
        <Link href="/trips" className="underline underline-offset-4">Return to My trips</Link>
      </main>
    )
  }
  const brief = trip.workspace?.brief ?? parseBrief(params)
  const initialMessages = trip.workspace?.conciergeMessages.map((message) => ({
    id: message.message_id,
    role: message.role,
    parts: [{ type: 'text' as const, text: message.content }],
  }))
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-10 px-5 py-12 md:px-8 md:py-20">
      <PageIntro
        eyebrow="Step four · Concierge"
        title="At your service, at any hour."
        description="Ask anything about Greece and Croatia. Your concierge already knows your brief."
      >
        <BriefSummary
          brief={brief}
          isDefault={!trip.workspace && !hasBrief(params)}
          tripId={trip.tripId ?? undefined}
        />
      </PageIntro>
      <ConciergeChat
        key={`${trip.tripId ?? ''}:${brief.days}:${brief.travelers}:${brief.tier}`}
        brief={brief}
        tripId={trip.tripId ?? undefined}
        initialMessages={initialMessages}
      />
    </main>
  )
}
