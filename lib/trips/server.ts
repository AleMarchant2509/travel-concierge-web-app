import 'server-only'

import { briefSchema, type Brief } from '@/lib/brief'
import type { BudgetLine } from '@/lib/budget'
import { itinerarySchema, type Itinerary } from '@/lib/itinerary-schema'
import { notFound, redirect } from 'next/navigation'
import { getCurrentUser } from '@/lib/supabase/server'
import { z } from 'zod'
import type {
  BudgetItemRow,
  ConciergeMessageRow,
  ItineraryRow,
  TripRow,
} from '@/lib/supabase/database.types'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/lib/supabase/database.types'

export type TripWorkspace = {
  trip: TripRow
  brief: Brief
  briefRevision: number
  itinerary: (ItineraryRow & { parsedContent: Itinerary }) | null
  budgetItems: BudgetItemRow[]
  budgetSourceItineraryId: string | null
  conciergeMessages: ConciergeMessageRow[]
}

export type TripLoadResult =
  | { ok: true; value: TripWorkspace }
  | { ok: false; reason: 'not-found' | 'unavailable' | 'invalid-data' }

export async function loadRequestedTrip(tripIdValue: string | string[] | undefined) {
  const tripId = Array.isArray(tripIdValue) ? tripIdValue[0] : tripIdValue
  if (!tripId) return { tripId: null, workspace: null, error: null } as const

  const { client, user } = await getCurrentUser()
  if (!client) {
    return {
      tripId,
      workspace: null,
      error: 'Cloud trip storage is not configured in this environment.',
    } as const
  }
  if (!user) redirect('/login?message=trip-signin')

  const result = await loadTripWorkspace(client, tripId)
  if (!result.ok && result.reason === 'not-found') notFound()
  if (!result.ok) {
    return {
      tripId,
      workspace: null,
      error: 'This trip could not be loaded. Please refresh or return to My trips.',
    } as const
  }
  return { tripId, workspace: result.value, error: null } as const
}

export async function loadTripWorkspace(
  client: SupabaseClient<Database>,
  tripId: string,
): Promise<TripLoadResult> {
  const { data: trip, error: tripError } = await client
    .from('trips')
    .select('*')
    .eq('id', tripId)
    .maybeSingle()
  if (tripError) return { ok: false, reason: 'unavailable' }
  if (!trip) return { ok: false, reason: 'not-found' }

  const [briefResult, itineraryResult, budgetResult, messageResult] = await Promise.all([
    client.from('travel_briefs').select('data,revision').eq('trip_id', tripId).maybeSingle(),
    client
      .from('itineraries')
      .select('*')
      .eq('trip_id', tripId)
      .order('version', { ascending: false })
      .limit(1)
      .maybeSingle(),
    client
      .from('budget_items')
      .select('*')
      .eq('trip_id', tripId)
      .eq('is_removed', false)
      .order('created_at', { ascending: true }),
    client
      .from('concierge_messages')
      .select('*')
      .eq('trip_id', tripId)
      .order('sequence', { ascending: true }),
  ])
  if (briefResult.error || itineraryResult.error || budgetResult.error || messageResult.error) {
    return { ok: false, reason: 'unavailable' }
  }

  const brief = briefSchema.safeParse(briefResult.data?.data)
  if (!brief.success) return { ok: false, reason: 'invalid-data' }

  let itinerary: TripWorkspace['itinerary'] = null
  if (itineraryResult.data) {
    const parsedContent = itinerarySchema.safeParse(itineraryResult.data.content)
    if (!parsedContent.success) return { ok: false, reason: 'invalid-data' }
    itinerary = { ...itineraryResult.data, parsedContent: parsedContent.data }
  }

  const budgetItems = budgetResult.data ?? []
  return {
    ok: true,
    value: {
      trip,
      brief: brief.data,
      briefRevision: briefResult.data?.revision ?? 1,
      itinerary,
      budgetItems,
      budgetSourceItineraryId: budgetItems[0]?.itinerary_id ?? null,
      conciergeMessages: messageResult.data ?? [],
    },
  }
}

export function budgetRowToLine(row: BudgetItemRow): BudgetLine {
  const unitPriceCents = Math.round(Number(row.unit_price) * 100)
  const options = Array.isArray(row.transport_options)
    ? row.transport_options.flatMap((entry) => {
        if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return []
        const parsed = z.record(z.string(), z.unknown()).safeParse(entry)
        if (!parsed.success) return []
        const option = parsed.data
        if (
          typeof option.id !== 'string' ||
          typeof option.label !== 'string' ||
          typeof option.unitPriceCents !== 'number' ||
          typeof option.partySize !== 'number' ||
          typeof option.partyLabel !== 'string' ||
          typeof option.unitLabel !== 'string'
        ) {
          return []
        }
        return [{
          id: option.id,
          label: option.label,
          unitPriceCents: option.unitPriceCents,
          partySize: option.partySize,
          partyLabel: option.partyLabel,
          unitLabel: option.unitLabel,
        }]
      })
    : []

  return {
    id: row.line_key,
    category: row.category,
    description: row.description,
    destination: row.destination,
    day: row.day,
    quantity: row.quantity,
    unitLabel: row.unit_label,
    partySize: row.party_size,
    partyLabel: row.party_label,
    unitPriceCents,
    currency: 'EUR',
    source: row.source,
    status: row.price_status,
    optional: row.is_optional,
    removable: row.is_removable,
    manualModified: row.manual_modified,
    ...(options.length > 0 ? { transportOptions: options } : {}),
    ...(row.selected_option_id ? { selectedOptionId: row.selected_option_id } : {}),
  }
}

export function itineraryDestinationLabels(itinerary: Itinerary | null) {
  if (!itinerary) return []
  return Array.from(
    new Set(
      itinerary.days
        .map((day) => day.location.split(',').map((part) => part.trim()).filter(Boolean))
        .map((parts) => parts.at(-2) ?? parts[0])
        .filter((place): place is string => Boolean(place)),
    ),
  )
}
