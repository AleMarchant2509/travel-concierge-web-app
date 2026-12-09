import Image from 'next/image'
import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'

const DESTINATIONS = [
  {
    name: 'Greece',
    sea: 'The Aegean',
    image: '/images/greece-table.png',
    alt: 'A candlelit dinner table on a stone terrace above a Greek island harbor',
    places: ['Santorini', 'Paros', 'Milos', 'Athens', 'Mani'],
    copy: 'Cycladic light, volcanic wines, and long tables above quiet harbors. Islands chosen for rhythm, not crowds.',
    query: 'destination=greece',
  },
  {
    name: 'Croatia',
    sea: 'The Adriatic',
    image: '/images/croatia-adriatic.png',
    alt: 'A classic wooden yacht anchored in a turquoise cove off the Croatian coast',
    places: ['Dubrovnik', 'Hvar', 'Vis', 'Korčula', 'Istria'],
    copy: 'Pine-scented coves, Venetian stone towns, and a thousand islands best seen from the deck of a crewed yacht.',
    query: 'destination=croatia',
  },
]

export function Destinations() {
  return (
    <section className="mx-auto w-full max-w-6xl px-5 py-20 md:px-8 md:py-28">
      <div className="flex flex-col gap-4 pb-12 md:flex-row md:items-end md:justify-between">
        <h2 className="max-w-xl font-serif text-4xl leading-tight text-balance md:text-5xl">
          Two coastlines we know stone by stone.
        </h2>
        <p className="max-w-sm leading-relaxed text-muted-foreground">
          Or let us weave both into a single crossing — from Athens to Dubrovnik in one effortless
          journey.
        </p>
      </div>
      <div className="grid gap-10 md:grid-cols-2 md:gap-8">
        {DESTINATIONS.map((d) => (
          <article key={d.name} className="group flex flex-col gap-5">
            <Link
              href={`/brief?${d.query}`}
              className="relative block aspect-[4/5] overflow-hidden rounded-sm"
            >
              <Image
                src={d.image}
                alt={d.alt}
                fill
                sizes="(min-width: 768px) 50vw, 100vw"
                className="object-cover transition-transform duration-700 group-hover:scale-105"
              />
              <span className="sr-only">Plan a journey to {d.name}</span>
            </Link>
            <div className="flex flex-col gap-3">
              <div className="flex items-baseline justify-between gap-4">
                <h3 className="font-serif text-3xl">
                  {d.name}{' '}
                  <span className="text-xl italic text-muted-foreground">— {d.sea}</span>
                </h3>
                <ArrowUpRight
                  className="size-5 text-brass transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </div>
              <p className="leading-relaxed text-pretty text-muted-foreground">{d.copy}</p>
              <p className="text-sm tracking-wide">{d.places.join('  ·  ')}</p>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}
