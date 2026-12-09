import type { Metadata } from 'next'
import { BriefSummary } from '@/components/brief-summary'
import { ItineraryComposer } from '@/components/itinerary/itinerary-composer'
import { PageIntro } from '@/components/page-intro'
import { briefToQuery, hasBrief, parseBrief } from '@/lib/brief'

export const metadata: Metadata = { title: 'AI itinerary' }

export default async function ItineraryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const brief = parseBrief(params)
  return (
    <main className="mx-auto w-full max-w-6xl px-5 py-12 md:px-8 md:py-20">
      <PageIntro
        eyebrow="Step two · AI itinerary"
        title="Your journey, day by day."
        description="A first draft composed from your brief. Recompose as often as you like, then refine the details with your concierge."
      >
        <BriefSummary brief={brief} isDefault={!hasBrief(params)} />
      </PageIntro>
      <ItineraryComposer key={briefToQuery(brief)} brief={brief} />
    </main>
  )
}
