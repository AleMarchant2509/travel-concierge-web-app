import Image from 'next/image'
import Link from 'next/link'

const STEPS = [
  {
    href: '/brief',
    title: 'Travel brief',
    copy: 'Tell us when, with whom, and how you like to travel. Two minutes, no forms to print.',
  },
  {
    href: '/itinerary',
    title: 'AI itinerary',
    copy: 'A day-by-day draft — islands, tables, yachts and stays — composed from your brief.',
  },
  {
    href: '/budget',
    title: 'Budget',
    copy: 'A transparent estimate by category, adjusted live as you refine the journey.',
  },
  {
    href: '/chat',
    title: 'Concierge chat',
    copy: 'Ask anything, at any hour: the quietest beach on Milos, the best konoba on Vis.',
  },
]

export function Process() {
  return (
    <section className="bg-primary text-primary-foreground">
      <div className="mx-auto grid w-full max-w-6xl gap-12 px-5 py-20 md:grid-cols-5 md:px-8 md:py-28">
        <div className="flex flex-col gap-8 md:col-span-2">
          <h2 className="font-serif text-4xl leading-tight text-balance md:text-5xl">
            How a journey takes shape.
          </h2>
          <div className="relative hidden aspect-[3/4] overflow-hidden rounded-sm md:block">
            <Image
              src="/images/dubrovnik-walls.png"
              alt="The old town walls of Dubrovnik above the Adriatic in early light"
              fill
              sizes="40vw"
              className="object-cover"
            />
          </div>
        </div>
        <ol className="flex flex-col md:col-span-3">
          {STEPS.map((step, index) => (
            <li key={step.href} className="border-t border-primary-foreground/20 last:border-b">
              <Link
                href={step.href}
                className="group flex gap-6 py-8 transition-colors hover:bg-primary-foreground/5 md:px-4"
              >
                <span className="pt-1 font-serif text-lg italic text-primary-foreground/60">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <span className="flex flex-col gap-2">
                  <span className="font-serif text-2xl md:text-3xl">{step.title}</span>
                  <span className="max-w-md leading-relaxed text-primary-foreground/75">
                    {step.copy}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
