import Link from 'next/link'
import { Hero } from '@/components/landing/hero'
import { Destinations } from '@/components/landing/destinations'
import { Process } from '@/components/landing/process'
import { Button } from '@/components/ui/button'

export default function HomePage() {
  return (
    <main>
      <Hero />
      <Destinations />
      <Process />
      <section className="mx-auto flex w-full max-w-3xl flex-col items-center gap-6 px-5 py-24 text-center md:py-32">
        <p className="text-xs uppercase tracking-[0.3em] text-brass">Summer 2027 now open</p>
        <h2 className="font-serif text-4xl leading-tight text-balance md:text-5xl">
          The best villas and yachts are held a season ahead.
        </h2>
        <p className="max-w-lg leading-relaxed text-muted-foreground">
          Begin with a brief. Your first itinerary is ready before you finish your coffee.
        </p>
        <Button
          size="lg"
          className="h-12 rounded-sm px-8"
          render={<Link href="/brief" />}
          nativeButton={false}
        >
          Begin your travel brief
        </Button>
      </section>
    </main>
  )
}
