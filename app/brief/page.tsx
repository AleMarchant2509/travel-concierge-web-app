import type { Metadata } from 'next'
import { BriefForm } from '@/components/brief/brief-form'
import { PageIntro } from '@/components/page-intro'
import { parseBrief } from '@/lib/brief'
import { loadRequestedTrip } from '@/lib/trips/server'
import Link from 'next/link'

export const metadata: Metadata = { title: 'Travel brief' }

export default async function BriefPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const brief = parseBrief(params)
  const trip = await loadRequestedTrip(params.tripId)
  if (trip.error) {
    return (
      <main className="mx-auto w-full max-w-5xl px-5 py-12 md:px-8 md:py-20">
        <PageIntro eyebrow="Travel brief" title="This saved trip is unavailable." description={trip.error} />
        <Link href="/trips" className="mt-6 inline-block underline underline-offset-4">Return to My trips</Link>
      </main>
    )
  }
  const initialBrief = trip.workspace?.brief ?? brief
  return (
    <main className="mx-auto w-full max-w-5xl px-5 py-12 md:px-8 md:py-20">
      <PageIntro
        eyebrow="Step one · Travel brief"
        title="Tell us how you'd like to feel."
        description="A few preferences are all we need to compose a first draft. Everything can be refined later with your concierge."
      />
      <BriefForm
        key={`${trip.tripId ?? ''}:${trip.workspace?.briefRevision ?? 1}`}
        initial={initialBrief}
        tripId={trip.tripId ?? undefined}
        initialRevision={trip.workspace?.briefRevision ?? 1}
      />
    </main>
  )
}
