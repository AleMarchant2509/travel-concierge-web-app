import Link from 'next/link'
import { PencilLine } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { type Brief, planningQuery, destinationLabel, TIERS } from '@/lib/brief'

export function BriefSummary({
  brief,
  isDefault,
  tripId,
}: {
  brief: Brief
  isDefault: boolean
  tripId?: string
}) {
  const tier = TIERS.find((t) => t.value === brief.tier)?.label
  const items = [
    destinationLabel(brief.destination),
    `${brief.days} days`,
    brief.month,
    `${brief.travelers} guest${brief.travelers > 1 ? 's' : ''}`,
    tier,
  ]

  return (
    <div className="flex flex-col gap-3 rounded-sm border bg-card p-4 md:min-w-72">
      <div className="flex items-center justify-between gap-4">
        <p className="text-xs uppercase tracking-[0.25em] text-muted-foreground">
          {isDefault ? 'Sample brief' : 'Your brief'}
        </p>
        <Link
          href={`/brief?${planningQuery(brief, tripId)}`}
          className="inline-flex items-center gap-1.5 text-sm text-brass underline-offset-4 hover:underline"
        >
          <PencilLine className="size-4" aria-hidden="true" />
          Edit
        </Link>
      </div>
      <ul className="flex flex-wrap gap-1.5">
        {items.map((item) => (
          <li key={item}>
            <Badge variant="secondary" className="rounded-sm font-normal">
              {item}
            </Badge>
          </li>
        ))}
      </ul>
    </div>
  )
}
