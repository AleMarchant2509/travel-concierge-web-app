import type { Metadata } from 'next'
import { BudgetPlanner } from '@/components/budget/budget-planner'
import { PageIntro } from '@/components/page-intro'
import { parseBrief } from '@/lib/brief'

export const metadata: Metadata = { title: 'Budget' }

export default async function BudgetPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const brief = parseBrief(await searchParams)
  return (
    <main className="mx-auto w-full max-w-6xl px-5 py-12 md:px-8 md:py-20">
      <PageIntro
        eyebrow="Step three · Budget"
        title="A clear view of the investment."
        description="An editable planning estimate built from your itinerary, with every assumption visible. No live supplier rates or bookings are included."
      />
      <BudgetPlanner initial={brief} />
    </main>
  )
}
