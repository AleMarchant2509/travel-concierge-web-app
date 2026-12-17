import type { Metadata } from 'next'
import { TripList } from '@/components/trips/trip-list'
import { getCurrentUser } from '@/lib/supabase/server'
import type { TripRow } from '@/lib/supabase/database.types'
import { itineraryDestinationLabels } from '@/lib/trips/server'
import { briefSchema, type Brief } from '@/lib/brief'
import { itinerarySchema } from '@/lib/itinerary-schema'

export const metadata: Metadata = { title: 'My trips' }

export type TripCardData = {
  id: string
  name: string
  brief: Brief | null
  destinations: string[]
  days: number | null
  month: string | null
  itineraryTitle: string | null
  budgetTotalCents: number | null
  status: TripRow['status']
  updatedAt: string
}

export default async function TripsPage() {
  const { client, user, error: authError } = await getCurrentUser()
  if (!client) {
    return (
      <TripList
        isConfigured={false}
        isAuthenticated={false}
        trips={[]}
        loadError={null}
      />
    )
  }
  if (!user) {
    return (
      <TripList
        isConfigured
        isAuthenticated={false}
        trips={[]}
        loadError={authError ? 'Your account could not be verified. Please sign in again.' : null}
      />
    )
  }

  const { data: trips, error: tripsError } = await client
    .from('trips')
    .select('*')
    .order('updated_at', { ascending: false })

  if (tripsError || !trips) {
    return (
      <TripList
        isConfigured
        isAuthenticated
        trips={[]}
        loadError="Your trips could not be loaded. Please refresh to try again."
      />
    )
  }

  const ids = trips.map((trip) => trip.id)
  let briefs: Array<{ trip_id: string; data: unknown }> = []
  let itineraries: Array<{
    trip_id: string
    version: number
    title: string
    content: unknown
  }> = []
  let budgetRows: Array<{
    trip_id: string
    quantity: number
    party_size: number
    unit_price: number
  }> = []

  if (ids.length > 0) {
    const [briefResult, itineraryResult, budgetResult] = await Promise.all([
      client.from('travel_briefs').select('trip_id,data').in('trip_id', ids),
      client
        .from('itineraries')
        .select('trip_id,version,title,content')
        .in('trip_id', ids)
        .order('version', { ascending: false }),
      client
        .from('budget_items')
        .select('trip_id,quantity,party_size,unit_price')
        .in('trip_id', ids)
        .eq('is_removed', false),
    ])
    if (briefResult.error || itineraryResult.error || budgetResult.error) {
      return (
        <TripList
          isConfigured
          isAuthenticated
          trips={[]}
          loadError="Trip details could not be loaded. Please refresh to try again."
        />
      )
    }
    briefs = briefResult.data ?? []
    itineraries = itineraryResult.data ?? []
    budgetRows = budgetResult.data ?? []
  }

  const briefByTrip = new Map(briefs.map((row) => [row.trip_id, row.data]))
  const itineraryByTrip = new Map<string, (typeof itineraries)[number]>()
  for (const row of itineraries) {
    if (!itineraryByTrip.has(row.trip_id)) itineraryByTrip.set(row.trip_id, row)
  }
  const totals = new Map<string, number>()
  for (const row of budgetRows) {
    const lineCents = Math.round(Number(row.unit_price) * 100) * row.quantity * row.party_size
    totals.set(row.trip_id, (totals.get(row.trip_id) ?? 0) + lineCents)
  }

  const cards: TripCardData[] = trips.map((trip) => {
    const briefResult = briefSchema.safeParse(briefByTrip.get(trip.id))
    const itineraryRow = itineraryByTrip.get(trip.id)
    const itinerary = itinerarySchema.safeParse(itineraryRow?.content)
    return {
      id: trip.id,
      name: trip.name,
      brief: briefResult.success ? briefResult.data : null,
      destinations: itinerary.success
        ? itineraryDestinationLabels(itinerary.data)
        : trip.destinations,
      days: briefResult.success ? briefResult.data.days : null,
      month: briefResult.success ? briefResult.data.month : null,
      itineraryTitle: itineraryRow?.title ?? null,
      budgetTotalCents: totals.get(trip.id) ?? null,
      status: trip.status,
      updatedAt: trip.updated_at,
    }
  })

  return (
    <TripList
      isConfigured
      isAuthenticated
      trips={cards}
      loadError={null}
      userEmail={user.email ?? undefined}
    />
  )
}
