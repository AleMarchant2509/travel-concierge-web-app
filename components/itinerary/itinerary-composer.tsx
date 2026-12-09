'use client'

import Link from 'next/link'
import { experimental_useObject as useObject } from '@ai-sdk/react'
import { BedDouble, Loader2, MessageCircle, RefreshCw, Sparkles, Wallet } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { type Brief, briefToQuery } from '@/lib/brief'
import { itinerarySchema } from '@/lib/itinerary-schema'

const PARTS = [
  ['morning', 'Morning'],
  ['afternoon', 'Afternoon'],
  ['evening', 'Evening'],
] as const

export function ItineraryComposer({ brief }: { brief: Brief }) {
  const { object, submit, isLoading, error, stop } = useObject({
    api: '/api/itinerary',
    schema: itinerarySchema,
  })
  const query = briefToQuery(brief)
  const days = object?.days ?? []

  if (!object && !isLoading) {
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
        <Button size="lg" className="h-12 rounded-sm px-6" onClick={() => submit(brief)}>
          <Sparkles aria-hidden="true" />
          Compose itinerary
        </Button>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-12 py-12" aria-busy={isLoading}>
      <div className="flex flex-col gap-4">
        <h2 className="font-serif text-4xl leading-tight text-balance md:text-5xl">
          {object?.title ?? 'Composing your journey…'}
        </h2>
        {object?.summary && (
          <p className="max-w-2xl text-lg leading-relaxed text-pretty text-muted-foreground">
            {object.summary}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-3 pt-2">
          {isLoading ? (
            <>
              <span className="inline-flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                Writing day {Math.max(days.length, 1)} of {brief.days}
              </span>
              <Button variant="ghost" size="sm" onClick={stop}>
                Stop
              </Button>
            </>
          ) : (
            <>
              <Button
                variant="outline"
                className="rounded-sm"
                onClick={() => submit(brief)}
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

      {object?.insiderNotes && object.insiderNotes.length > 0 && (
        <aside className="flex flex-col gap-5 rounded-sm bg-primary p-8 text-primary-foreground md:p-10">
          <h3 className="font-serif text-3xl">From your concierge</h3>
          <ul className="grid gap-5 md:grid-cols-3">
            {object.insiderNotes.map((note, index) => (
              <li key={index} className="border-t border-primary-foreground/20 pt-4 leading-relaxed">
                {note}
              </li>
            ))}
          </ul>
        </aside>
      )}
    </div>
  )
}
