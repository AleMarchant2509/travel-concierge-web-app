import type { Metadata } from 'next'
import { BriefSummary } from '@/components/brief-summary'
import { ItineraryComposer } from '@/components/itinerary/itinerary-composer'
import { PageIntro } from '@/components/page-intro'
import { briefToQuery, hasBrief, parseBrief } from '@/lib/brief'
import { loadRequestedTrip } from '@/lib/trips/server'
import Link from 'next/link'

export const metadata: Metadata = { title: 'AI itinerary' }

export default async function ItineraryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const trip = await loadRequestedTrip(params.tripId)
  if (trip.error) {
    return (
      <main className="mx-auto w-full max-w-6xl px-5 py-12 md:px-8 md:py-20">
        <PageIntro eyebrow="AI itinerary" title="This saved trip is unavailable." description={trip.error} />
        <Link href="/trips" className="mt-6 inline-block underline underline-offset-4">Return to My trips</Link>
      </main>
    )
  }
  const brief = trip.workspace?.brief ?? parseBrief(params)
  const savedItinerary = trip.workspace?.itinerary
  return (
    <main className="mx-auto w-full max-w-6xl px-5 py-12 md:px-8 md:py-20">
      <PageIntro
        eyebrow="Step two · AI itinerary"
        title="Your journey, day by day."
        description="A first draft composed from your brief. Recompose as often as you like, then refine the details with your concierge."
      >
        <BriefSummary
          brief={brief}
          isDefault={!trip.workspace && !hasBrief(params)}
          tripId={trip.tripId ?? undefined}
        />
      </PageIntro>
      <ItineraryComposer
        key={`${trip.tripId ?? ''}:${briefToQuery(brief)}`}
        brief={brief}
        tripId={trip.tripId ?? undefined}
        initialItinerary={savedItinerary?.parsedContent ?? null}
        initialItineraryId={savedItinerary?.id ?? null}
        initialVersion={savedItinerary?.version ?? 0}
      />
    </main>
  )
}
