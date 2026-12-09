import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/button'

export function Hero() {
  return (
    <section className="relative flex min-h-[92dvh] items-end overflow-hidden">
      <Image
        src="/images/hero-aegean.png"
        alt="A private cliffside pool terrace above the Aegean Sea at golden hour"
        fill
        priority
        sizes="100vw"
        className="object-cover"
      />
      <div aria-hidden="true" className="absolute inset-0 bg-foreground/40" />
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-2/3 bg-linear-to-t from-foreground/80 to-transparent"
      />
      <div className="relative mx-auto flex w-full max-w-6xl flex-col gap-10 px-5 pt-40 pb-14 text-primary-foreground md:px-8 md:pb-20">
        <div className="flex max-w-3xl flex-col gap-6 animate-in fade-in slide-in-from-bottom-4 duration-1000">
          <p className="text-xs uppercase tracking-[0.35em] text-primary-foreground/80">
            Private concierge · Aegean & Adriatic
          </p>
          <h1 className="font-serif text-5xl leading-[1.02] font-medium text-balance md:text-7xl lg:text-8xl">
            Two seas, <em className="font-normal">composed</em> around you.
          </h1>
          <p className="max-w-xl text-lg leading-relaxed text-pretty text-primary-foreground/85">
            From the Cyclades to the Dalmatian coast, Thalassa designs unhurried, impeccably
            arranged journeys — drafted in minutes, perfected by your concierge.
          </p>
        </div>
        <div className="flex flex-col gap-3 animate-in fade-in slide-in-from-bottom-4 fill-mode-both delay-300 duration-1000 sm:flex-row">
          <Button
            size="lg"
            className="h-12 rounded-sm bg-primary-foreground px-6 text-primary hover:bg-primary-foreground/90"
            render={<Link href="/brief" />}
            nativeButton={false}
          >
            Begin your travel brief
            <ArrowRight aria-hidden="true" />
          </Button>
          <Button
            size="lg"
            variant="outline"
            className="h-12 rounded-sm border-primary-foreground/40 bg-transparent px-6 text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"
            render={<Link href="/chat" />}
            nativeButton={false}
          >
            Speak with the concierge
          </Button>
        </div>
      </div>
    </section>
  )
}
