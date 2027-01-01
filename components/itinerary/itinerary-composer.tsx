'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { experimental_useObject as useObject } from '@ai-sdk/react'
import { BedDouble, Loader2, MessageCircle, RefreshCw, Sparkles, Wallet } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { type Brief, planningQuery } from '@/lib/brief'
import { itinerarySchema } from '@/lib/itinerary-schema'
import { saveTripItinerary } from '@/app/trips/actions'
import {
  readStoredItinerary,
  saveStoredItinerary,
  travelPlanKey,
  type StoredItinerary,
} from '@/lib/travel-session'

const PARTS = [
  ['morning', 'Morning'],
  ['afternoon', 'Afternoon'],
  ['evening', 'Evening'],
] as const

export function ItineraryComposer({
  brief,
  tripId,
  initialItinerary,
  initialItineraryId,
  initialVersion = 0,
}: {
  brief: Brief
  tripId?: string
  initialItinerary?: StoredItinerary['itinerary'] | null
  initialItineraryId?: string | null
  initialVersion?: number
}) {
  const { object, submit, isLoading, error, stop } = useObject({
    api: '/api/itinerary',
    schema: itinerarySchema,
  })
  const [savedItinerary, setSavedItinerary] = useState<StoredItinerary | null>(() =>
    initialItinerary
      ? {
          id: initialItineraryId ?? 'saved-trip-itinerary',
          tripKey: travelPlanKey(brief),
          brief,
          itinerary: initialItinerary,
          savedAt: new Date().toISOString(),
        }
      : null,
  )
  const [storageError, setStorageError] = useState<string | null>(null)
  const [cloudSaving, setCloudSaving] = useState(false)
  const [cloudSaveError, setCloudSaveError] = useState<string | null>(null)
  const [itineraryVersion, setItineraryVersion] = useState(initialVersion)
  const generationRef = useRef(0)
  const savedGenerationRef = useRef(0)
  const planKey = travelPlanKey(brief)
  const query = planningQuery(brief, tripId)
  const currentObject =
    object ?? (savedItinerary?.tripKey === planKey ? savedItinerary.itinerary : undefined)
  const days = currentObject?.days ?? []

  useEffect(() => {
    if (tripId) {
      setSavedItinerary(
        initialItinerary
          ? {
              id: initialItineraryId ?? 'saved-trip-itinerary',
              tripKey: planKey,
              brief,
              itinerary: initialItinerary,
              savedAt: new Date().toISOString(),
            }
          : null,
      )
      setItineraryVersion(initialVersion)
      return
    }
    const result = readStoredItinerary()
    if (!result.ok) {
      setStorageError(result.error)
      return
    }
    setSavedItinerary(result.value?.tripKey === planKey ? result.value : null)
  }, [brief, initialItinerary, initialItineraryId, initialVersion, planKey, tripId])

  useEffect(() => {
    if (isLoading || !object || generationRef.current === 0) return
    if (savedGenerationRef.current === generationRef.current) return
    const parsed = itinerarySchema.safeParse(object)
    if (!parsed.success) return

    savedGenerationRef.current = generationRef.current
    const record: StoredItinerary = {
      id: crypto.randomUUID(),
      tripKey: planKey,
      brief,
      itinerary: parsed.data,
      savedAt: new Date().toISOString(),
    }
    const result = saveStoredItinerary(record)
    if (!result.ok) setStorageError(result.error)
    setSavedItinerary(record)
    if (result.ok) setStorageError(null)
    if (!tripId) return

    setCloudSaving(true)
    setCloudSaveError(null)
    void saveTripItinerary({
      tripId,
      expectedVersion: itineraryVersion,
      itinerary: parsed.data,
    })
      .then((saveResult) => {
        if (!saveResult.ok) {
          setCloudSaveError(saveResult.error)
          return
        }
        setItineraryVersion(saveResult.value.version)
        const cloudRecord = { ...record, id: saveResult.value.itineraryId }
        setSavedItinerary(cloudRecord)
        const localSave = saveStoredItinerary(cloudRecord)
        if (!localSave.ok) setStorageError(localSave.error)
      })
      .catch(() => {
        setCloudSaveError(
          'The itinerary could not be saved to your trip. Your browser copy is still available.',
        )
      })
      .finally(() => setCloudSaving(false))
  }, [brief, isLoading, itineraryVersion, object, planKey, tripId])

  const compose = () => {
    generationRef.current += 1
    setSavedItinerary(null)
    setCloudSaveError(null)
    submit(brief)
  }

  if (!currentObject && !isLoading) {
    return (
      <div className="flex flex-col items-start gap-6 py-16">
        <p className="max-w-xl font-serif text-2xl leading-snug text-pretty md:text-3xl">
          Your brief is ready. We&apos;ll draft a day-by-day journey with stays, tables and
          crossings chosen to match it.
        </p>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            We couldn&apos;t compose the itinerary just now. Please try again.
          </p>
        )}
        {storageError && (
          <p role="alert" className="text-sm text-destructive">
            {storageError} The itinerary can still be viewed, but may not be available after
            navigation.
          </p>
        )}
        <Button size="lg" className="h-12 rounded-sm px-6" onClick={compose} disabled={cloudSaving}>
          <Sparkles aria-hidden="true" />
          Compose itinerary
        </Button>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-12 py-12" aria-busy={isLoading || cloudSaving}>
      <div className="flex flex-col gap-4">
        <h2 className="font-serif text-4xl leading-tight text-balance md:text-5xl">
          {currentObject?.title ?? 'Composing your journey…'}
        </h2>
        {currentObject?.summary && (
          <p className="max-w-2xl text-lg leading-relaxed text-pretty text-muted-foreground">
            {currentObject.summary}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-3 pt-2">
          {isLoading || cloudSaving ? (
            <>
              <span className="inline-flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                {isLoading
                  ? `Writing day ${Math.max(days.length, 1)} of ${brief.days}`
                  : 'Saving your itinerary…'}
              </span>
              {isLoading && (
                <Button variant="ghost" size="sm" onClick={stop}>
                  Stop
                </Button>
              )}
            </>
          ) : (
            <>
              <Button
                variant="outline"
                className="rounded-sm"
                onClick={compose}
                disabled={cloudSaving}
              >
                <RefreshCw aria-hidden="true" />
                Recompose
              </Button>
              <Button
                variant="outline"
                className="rounded-sm"
                render={<Link href={`/budget?${query}`} />}
                nativeButton={false}
              >
                <Wallet aria-hidden="true" />
                View budget
              </Button>
              <Button
                className="rounded-sm"
                render={<Link href={`/chat?${query}`} />}
                nativeButton={false}
              >
                <MessageCircle aria-hidden="true" />
                Refine with concierge
              </Button>
            </>
          )}
        </div>
      </div>

      <ol className="flex flex-col">
        {days.map((day, index) => (
          <li
            key={index}
            className="grid gap-6 border-t py-10 animate-in fade-in slide-in-from-bottom-2 duration-500 md:grid-cols-12"
          >
            <div className="flex flex-col gap-1 md:col-span-4">
              <span className="text-xs uppercase tracking-[0.3em] text-brass">
                Day {day?.day ?? index + 1}
              </span>
              <h3 className="font-serif text-3xl leading-tight">{day?.theme}</h3>
              <p className="text-muted-foreground">{day?.location}</p>
            </div>
            <dl className="grid gap-5 md:col-span-8 md:grid-cols-3">
              {PARTS.map(([key, label]) => (
                <div key={key} className="flex flex-col gap-1.5">
                  <dt className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
                    {label}
                  </dt>
                  <dd className="leading-relaxed">{day?.[key]}</dd>
                </div>
              ))}
              {day?.stay && (
                <div className="flex items-center gap-2 border-t pt-4 text-sm md:col-span-3">
                  <dt>
                    <BedDouble className="size-4 text-brass" aria-hidden="true" />
                    <span className="sr-only">Stay</span>
                  </dt>
                  <dd className="text-muted-foreground">{day.stay}</dd>
                </div>
              )}
            </dl>
          </li>
        ))}
      </ol>

      {currentObject?.insiderNotes && currentObject.insiderNotes.length > 0 && (
        <aside className="flex flex-col gap-5 rounded-sm bg-primary p-8 text-primary-foreground md:p-10">
          <h3 className="font-serif text-3xl">From your concierge</h3>
          <ul className="grid gap-5 md:grid-cols-3">
            {currentObject.insiderNotes.map((note, index) => (
              <li key={index} className="border-t border-primary-foreground/20 pt-4 leading-relaxed">
                {note}
              </li>
            ))}
          </ul>
        </aside>
      )}

      {error && (
        <p role="alert" className="text-sm text-destructive">
          We couldn&apos;t generate your itinerary. Please try again; if the issue persists, check
          your connection or contact support.
        </p>
      )}
      {cloudSaveError && (
        <p role="alert" className="text-sm text-destructive">
          {cloudSaveError}
        </p>
      )}
      {storageError && (
        <p role="alert" className="text-sm text-destructive">
          {storageError} The itinerary can still be viewed, but may not be available after
          navigation.
        </p>
      )}
    </div>
  )
}
