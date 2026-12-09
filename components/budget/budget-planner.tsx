'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Slider } from '@/components/ui/slider'
import { ChoiceCards, ChipGroup } from '@/components/brief/choice-controls'
import { type Brief, briefToQuery, DESTINATIONS, MONTHS, TIERS } from '@/lib/brief'
import { estimateBudget, formatEuro } from '@/lib/budget'

function sliderValue(value: number | readonly number[]) {
  return Array.isArray(value) ? value[0] : (value as number)
}

export function BudgetPlanner({ initial }: { initial: Brief }) {
  const [brief, setBrief] = useState<Brief>(initial)
  const update = <K extends keyof Brief>(key: K, value: Brief[K]) =>
    setBrief((prev) => ({ ...prev, [key]: value }))
  const estimate = useMemo(() => estimateBudget(brief), [brief])
  const query = briefToQuery(brief)

  return (
    <div className="grid gap-12 py-12 lg:grid-cols-12">
      <section aria-labelledby="adjust-heading" className="flex flex-col gap-10 lg:col-span-5">
        <h2 id="adjust-heading" className="font-serif text-3xl">
          Adjust the journey
        </h2>

        <div className="flex flex-col gap-3">
          <p className="text-sm text-muted-foreground">Destination</p>
          <ChoiceCards
            name="budget-destination"
            columns={2}
            options={DESTINATIONS}
            value={brief.destination}
            onChange={(v) => update('destination', v as Brief['destination'])}
          />
        </div>

        <div className="flex flex-col gap-3">
          <p className="text-sm text-muted-foreground">Level of service</p>
          <ChoiceCards
            name="budget-tier"
            columns={2}
            options={TIERS}
            value={brief.tier}
            onChange={(v) => update('tier', v as Brief['tier'])}
          />
        </div>

        <div className="flex flex-col gap-3">
          <p className="text-sm text-muted-foreground">Month</p>
          <ChipGroup
            name="budget-month"
            type="radio"
            options={MONTHS}
            selected={[brief.month]}
            onToggle={(v) => update('month', v as Brief['month'])}
          />
        </div>

        {(
          [
            ['days', 'Days', 3, 21],
            ['travelers', 'Travelers', 1, 12],
          ] as const
        ).map(([key, label, min, max]) => (
          <div key={key} className="flex flex-col gap-4">
            <div className="flex items-baseline justify-between">
              <span id={`budget-${key}`} className="text-sm text-muted-foreground">
                {label}
              </span>
              <span className="font-serif text-3xl">{brief[key]}</span>
            </div>
            <Slider
              aria-labelledby={`budget-${key}`}
              min={min}
              max={max}
              step={1}
              value={[brief[key]]}
              onValueChange={(v) => update(key, sliderValue(v))}
            />
          </div>
        ))}
      </section>

      <section
        aria-labelledby="estimate-heading"
        className="flex flex-col gap-8 rounded-sm bg-card p-6 ring-1 ring-border md:p-10 lg:col-span-7 lg:self-start lg:sticky lg:top-24"
      >
        <div className="flex flex-col gap-2">
          <h2
            id="estimate-heading"
            className="text-xs uppercase tracking-[0.3em] text-muted-foreground"
          >
            Indicative journey total
          </h2>
          <p className="font-serif text-6xl leading-none md:text-7xl" aria-live="polite">
            {formatEuro(estimate.total)}
          </p>
          <p className="text-muted-foreground">
            {formatEuro(estimate.perPerson)} per guest · {formatEuro(estimate.perDay)} per day
          </p>
        </div>

        <ul className="flex flex-col gap-5">
          {estimate.lines.map((line) => {
            const share = Math.round((line.amount / estimate.total) * 100)
            return (
              <li key={line.key} className="flex flex-col gap-2">
                <div className="flex items-baseline justify-between gap-4">
                  <div className="flex flex-col">
                    <span className="font-medium">{line.label}</span>
                    <span className="text-sm text-muted-foreground">{line.detail}</span>
                  </div>
                  <span className="font-serif text-xl tabular-nums">{formatEuro(line.amount)}</span>
                </div>
                <Progress value={share} aria-label={`${line.label}: ${share}% of total`} />
              </li>
            )
          })}
        </ul>

        <p className="text-sm leading-relaxed text-muted-foreground">
          Based on {brief.month} pricing. July and August carry peak-season rates; April and October
          are typically 15% lower. International flights to the region are not included.
        </p>

        <div className="flex flex-col gap-3 border-t pt-6 sm:flex-row">
          <Button
            className="h-11 rounded-sm px-5"
            render={<Link href={`/itinerary?${query}`} />}
            nativeButton={false}
          >
            See the itinerary
            <ArrowRight aria-hidden="true" />
          </Button>
          <Button
            variant="outline"
            className="h-11 rounded-sm px-5"
            render={<Link href={`/chat?${query}`} />}
            nativeButton={false}
          >
            Discuss with concierge
          </Button>
        </div>
      </section>
    </div>
  )
}
