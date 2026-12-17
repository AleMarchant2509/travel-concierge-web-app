'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowRight, Copy, MapPinned, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { AuthLink } from '@/components/auth/auth-form'
import { defaultBrief, destinationLabel, briefToQuery, planningQuery, type Brief } from '@/lib/brief'
import { emptyBudgetEdits } from '@/lib/budget'
import {
  readStoredBudgetDraft,
  readStoredChatMessages,
  readStoredItinerary,
  type StoredItinerary,
  type StoredChatMessage,
} from '@/lib/travel-session'
import { formatEuro } from '@/lib/budget'
import {
  createTrip,
  deleteTrip,
  duplicateTrip,
  importLocalTrip,
  renameTrip,
} from '@/app/trips/actions'
import type { TripCardData } from '@/app/trips/page'

type LocalTrip = {
  record: StoredItinerary
  edits: ReturnType<typeof emptyBudgetEdits>
  messages: StoredChatMessage[]
}

export function TripList({
  isConfigured,
  isAuthenticated,
  trips,
  loadError,
  userEmail,
}: {
  isConfigured: boolean
  isAuthenticated: boolean
  trips: TripCardData[]
  loadError: string | null
  userEmail?: string
}) {
  const router = useRouter()
  const [localTrip, setLocalTrip] = useState<LocalTrip | null>(null)
  const [storageError, setStorageError] = useState<string | null>(null)
  const [tripName, setTripName] = useState('')
  const [creating, setCreating] = useState(false)
  const [pendingId, setPendingId] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const itineraryResult = readStoredItinerary()
    if (!itineraryResult.ok) {
      setStorageError(itineraryResult.error)
      return
    }
    const record = itineraryResult.value
    if (!record) return
    const draftResult = readStoredBudgetDraft()
    const chatResult = readStoredChatMessages(record.brief)
    if (!draftResult.ok) setStorageError(draftResult.error)
    if (!chatResult.ok) setStorageError(chatResult.error)
    setLocalTrip({
      record,
      edits:
        draftResult.ok && draftResult.value?.tripKey === record.tripKey
          ? draftResult.value.edits
          : emptyBudgetEdits(),
      messages: chatResult.ok ? chatResult.value ?? [] : [],
    })
  }, [])

  const openTrip = (tripId: string, brief: Brief) => {
    router.push(`/itinerary?${planningQuery(brief, tripId)}`)
  }

  const startTrip = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError(null)
    setMessage(null)
    setCreating(true)
    try {
      const result = await createTrip({
        name: tripName.trim() || `New ${destinationLabel(defaultBrief.destination)} journey`,
        brief: defaultBrief,
      })
      if (!result.ok) {
        setError(result.error)
        return
      }
      openTrip(result.value.tripId, defaultBrief)
    } catch {
      setError('The trip could not be created. Please try again.')
    } finally {
      setCreating(false)
    }
  }

  const runTripAction = async (
    tripId: string,
    action: 'rename' | 'duplicate' | 'delete',
  ) => {
    setError(null)
    setMessage(null)
    setPendingId(tripId)
    try {
      if (action === 'delete') {
        if (!window.confirm('Delete this trip and all of its saved planning data? This cannot be undone.')) {
          return
        }
        const result = await deleteTrip(tripId)
        if (!result.ok) setError(result.error)
        else {
          setMessage('Trip deleted.')
          router.refresh()
        }
      }
      if (action === 'rename') {
        const current = trips.find((trip) => trip.id === tripId)?.name ?? ''
        const nextName = window.prompt('New trip name', current)?.trim()
        if (!nextName) return
        const result = await renameTrip(tripId, nextName)
        if (!result.ok) setError(result.error)
        else {
          setMessage('Trip renamed.')
          router.refresh()
        }
      }
      if (action === 'duplicate') {
        const result = await duplicateTrip(tripId)
        if (!result.ok) setError(result.error)
        else {
          setMessage('Trip duplicated. Your original remains unchanged.')
          router.refresh()
        }
      }
    } catch {
      setError('The trip could not be updated. Please try again.')
    } finally {
      setPendingId(null)
    }
  }

  const importTrip = async () => {
    if (!localTrip) return
    setError(null)
    setMessage(null)
    setPendingId('local')
    try {
      const result = await importLocalTrip({
        name: localTrip.record.itinerary.title,
        brief: localTrip.record.brief,
        itinerary: localTrip.record.itinerary,
        edits: localTrip.edits,
        messages: localTrip.messages,
      })
      if (!result.ok) {
        setError(result.error)
      } else {
        setMessage(
          result.value.imported
            ? 'Your local trip and its conversation were imported.'
            : 'This local trip was already imported; its saved cloud copy was not overwritten.',
        )
        router.refresh()
      }
    } catch {
      setError('The local trip could not be imported. Your browser copy is unchanged.')
    } finally {
      setPendingId(null)
    }
  }

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-12 md:px-8 md:py-20">
      <div className="max-w-3xl">
        <p className="text-xs uppercase tracking-[0.3em] text-brass">Your journeys</p>
        <h1 className="mt-4 font-serif text-5xl leading-tight md:text-6xl">My trips</h1>
        <p className="mt-4 text-lg leading-relaxed text-muted-foreground">
          Keep each travel brief, itinerary, budget and concierge conversation together.
        </p>
        {userEmail && <p className="mt-3 text-sm text-muted-foreground">{userEmail}</p>}
      </div>

      {(loadError || error || storageError) && (
        <p role="alert" className="mt-8 border-l-2 border-destructive bg-card p-4 text-sm text-destructive">
          {error ?? loadError ?? storageError}
        </p>
      )}
      {message && <p role="status" className="mt-6 text-sm text-muted-foreground">{message}</p>}

      {isAuthenticated && (
        <form onSubmit={startTrip} className="mt-10 flex flex-col gap-3 border-y py-6 sm:flex-row">
          <label className="flex flex-1 flex-col gap-2 text-sm">
            Trip name
            <input
              value={tripName}
              onChange={(event) => setTripName(event.target.value)}
              maxLength={100}
              placeholder="A week in the Cyclades"
              className="h-11 rounded-sm border bg-background px-3"
            />
          </label>
          <Button type="submit" className="h-11 self-end rounded-sm" disabled={creating}>
            <Plus aria-hidden="true" />
            Start a new trip
          </Button>
        </form>
      )}

      {!isConfigured && (
        <section className="mt-10 border-l-2 border-brass bg-card p-5 text-sm leading-relaxed">
          <h2 className="font-serif text-2xl">Cloud trips are not configured</h2>
          <p className="mt-2 text-muted-foreground">
            Planning continues locally in this browser session. Add the public Supabase URL and
            anon key from <code>.env.example</code>, then apply the included migration to enable
            accounts and secure multi-device trips.
          </p>
        </section>
      )}

      {isConfigured && !isAuthenticated && (
        <section className="mt-10 border-l-2 border-brass bg-card p-5 text-sm leading-relaxed">
          <h2 className="font-serif text-2xl">Sign in to manage saved trips</h2>
          <p className="mt-2 text-muted-foreground">
            Local planning remains available without an account. A local journey is only copied
            to your account when you choose to import it.
          </p>
          <p className="mt-4"><AuthLink href="/login">Sign in</AuthLink> · <AuthLink href="/signup">Create an account</AuthLink></p>
        </section>
      )}

      <section className="mt-12" aria-labelledby="saved-trips">
        <h2 id="saved-trips" className="font-serif text-3xl">Saved journeys</h2>
        {trips.length > 0 ? (
          <ul className="mt-5 grid gap-4 md:grid-cols-2">
            {trips.map((trip) => (
              <li key={trip.id} className="flex flex-col border bg-card p-5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs uppercase tracking-[0.2em] text-brass">{trip.status}</p>
                    <h3 className="mt-2 font-serif text-2xl">{trip.name}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {trip.destinations.join(' · ') || 'Destination not set'}
                      {trip.days ? ` · ${trip.days} days` : ''}
                      {trip.month ? ` · ${trip.month}` : ''}
                    </p>
                  </div>
                  <MapPinned className="mt-1 size-5 shrink-0 text-brass" aria-hidden="true" />
                </div>
                {trip.itineraryTitle && (
                  <p className="mt-4 font-serif text-lg">{trip.itineraryTitle}</p>
                )}
                <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 border-t pt-4 text-sm text-muted-foreground">
                  {trip.budgetTotalCents !== null && (
                    <span>Current estimate · {formatEuro(trip.budgetTotalCents)}</span>
                  )}
                  <span>Updated · {new Date(trip.updatedAt).toLocaleDateString('en-GB')}</span>
                </div>
                <div className="mt-auto flex flex-wrap items-center gap-2 pt-5">
                  <Button
                    type="button"
                    className="rounded-sm"
                    onClick={() => openTrip(trip.id, trip.brief ?? defaultBrief)}
                  >
                    Open trip <ArrowRight aria-hidden="true" />
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={() => runTripAction(trip.id, 'rename')} disabled={pendingId === trip.id}>
                    Rename
                  </Button>
                  <Button type="button" variant="outline" size="icon" aria-label={`Duplicate ${trip.name}`} onClick={() => runTripAction(trip.id, 'duplicate')} disabled={pendingId === trip.id}>
                    <Copy aria-hidden="true" />
                  </Button>
                  <Button type="button" variant="ghost" size="icon" aria-label={`Delete ${trip.name}`} onClick={() => runTripAction(trip.id, 'delete')} disabled={pendingId === trip.id}>
                    <Trash2 aria-hidden="true" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          !loadError && <p className="mt-5 text-sm text-muted-foreground">No saved trips yet.</p>
        )}
      </section>

      {localTrip && (
        <section className="mt-12 border-t pt-8" aria-labelledby="local-trip">
          <h2 id="local-trip" className="font-serif text-3xl">This browser session</h2>
          <article className="mt-5 flex flex-col gap-4 border bg-card p-5 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-brass">Local · not yet saved</p>
              <h3 className="mt-2 font-serif text-2xl">{localTrip.record.itinerary.title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                {destinationLabel(localTrip.record.brief.destination)} · {localTrip.record.itinerary.days.length} days ·
                {' '}{localTrip.messages.length} concierge messages
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant={isAuthenticated ? 'default' : 'outline'}
                className="rounded-sm"
                onClick={isAuthenticated ? importTrip : undefined}
                disabled={pendingId === 'local' || !isAuthenticated}
              >
                {isAuthenticated ? 'Import local trip' : 'Sign in to import'}
              </Button>
              {!isAuthenticated && isConfigured && (
                <Button type="button" variant="outline" className="rounded-sm" render={<Link href="/login" />}>
                  Sign in
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                className="rounded-sm"
                render={<Link href={`/itinerary?${briefToQuery(localTrip.record.brief)}`} />}
                nativeButton={false}
              >
                View local itinerary
              </Button>
            </div>
          </article>
        </section>
      )}

      <p className="mt-12 max-w-3xl text-xs leading-relaxed text-muted-foreground">
        Browser-session data is temporary and may be cleared when this session ends. It is never
        attached to an account automatically. Import copies the current itinerary, budget edits
        and concierge messages; an existing import is not overwritten.
      </p>
    </main>
  )
}
