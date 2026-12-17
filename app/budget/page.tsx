import type { Metadata } from 'next'
import { BudgetPlanner } from '@/components/budget/budget-planner'
import { PageIntro } from '@/components/page-intro'
import { parseBrief } from '@/lib/brief'
import { loadRequestedTrip, budgetRowToLine } from '@/lib/trips/server'
import { buildBudgetLines } from '@/lib/budget'
import Link from 'next/link'

export const metadata: Metadata = { title: 'Budget' }

export default async function BudgetPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const trip = await loadRequestedTrip(params.tripId)
  if (trip.error) {
    return (
      <main className="mx-auto w-full max-w-6xl px-5 py-12 md:px-8 md:py-20">
        <PageIntro eyebrow="Budget" title="This saved trip is unavailable." description={trip.error} />
        <Link href="/trips" className="mt-6 inline-block underline underline-offset-4">Return to My trips</Link>
      </main>
    )
  }
  const brief = trip.workspace?.brief ?? parseBrief(params)
  const itinerary = trip.workspace?.itinerary?.parsedContent ?? null
  const loadedLines = trip.workspace?.budgetItems.map(budgetRowToLine)
  const budgetLines = trip.workspace
    ? loadedLines?.length
      ? loadedLines
      : buildBudgetLines(brief, itinerary)
    : undefined
  return (
    <main className="mx-auto w-full max-w-6xl px-5 py-12 md:px-8 md:py-20">
      <PageIntro
        eyebrow="Step three · Budget"
        title="A clear view of the investment."
        description="An editable planning estimate built from your itinerary, with every assumption visible. No live supplier rates or bookings are included."
      />
      <BudgetPlanner
        key={`${trip.tripId ?? ''}:${trip.workspace?.itinerary?.id ?? ''}:${trip.workspace?.trip.budget_revision ?? 0}:${trip.workspace?.briefRevision ?? 1}:${brief.days}:${brief.travelers}:${brief.tier}`}
        initial={brief}
        tripId={trip.tripId ?? undefined}
        initialItinerary={itinerary}
        initialItineraryId={trip.workspace?.itinerary?.id ?? null}
        initialBudgetLines={budgetLines}
        budgetRevision={trip.workspace?.trip.budget_revision ?? 0}
        briefRevision={trip.workspace?.briefRevision ?? 1}
        budgetSourceItineraryId={trip.workspace?.budgetSourceItineraryId ?? null}
        hasStoredBudget={Boolean(trip.workspace?.budgetItems.length)}
      />
    </main>
  )
}
