'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Slider } from '@/components/ui/slider'
import { Textarea } from '@/components/ui/textarea'
import { saveTripBrief } from '@/app/trips/actions'
import {
  type Brief,
  planningQuery,
  DESTINATIONS,
  MONTHS,
  PACES,
  STYLES,
  TIERS,
} from '@/lib/brief'
import { ChipGroup, ChoiceCards, Field } from './choice-controls'

function sliderValue(value: number | readonly number[]) {
  return Array.isArray(value) ? value[0] : (value as number)
}

export function BriefForm({
  initial,
  tripId,
  initialRevision = 1,
}: {
  initial: Brief
  tripId?: string
  initialRevision?: number
}) {
  const router = useRouter()
  const [brief, setBrief] = useState<Brief>(initial)
  const [briefRevision, setBriefRevision] = useState(initialRevision)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [saveConflict, setSaveConflict] = useState(false)
  const update = <K extends keyof Brief>(key: K, value: Brief[K]) =>
    saving ? undefined : setBrief((prev) => ({ ...prev, [key]: value }))

  const toggleStyle = (style: string) =>
    saving ? undefined : setBrief((prev) => {
      const value = style as Brief['styles'][number]
      return {
        ...prev,
        styles: prev.styles.includes(value)
          ? prev.styles.filter((s) => s !== value)
          : [...prev.styles, value],
      }
    })

  const go = async (path: string) => {
    setSaveError(null)
    setSaveConflict(false)
    if (tripId) {
      setSaving(true)
      try {
        const result = await saveTripBrief(tripId, brief, undefined, briefRevision)
        if (!result.ok) {
          setSaving(false)
          setSaveError(result.error)
          setSaveConflict(Boolean(result.conflict))
          return
        }
        setBriefRevision(result.value.revision)
      } catch {
        setSaving(false)
        setSaveError('The travel brief could not be saved. Please try again.')
        return
      }
    }
    router.push(`${path}?${planningQuery(brief, tripId)}`)
  }

  return (
    <form
      className="flex flex-col"
      onSubmit={(event) => {
        event.preventDefault()
        void go('/itinerary')
      }}
      aria-busy={saving}
    >
      <Field legend="Where" hint="One coastline, or both in a single crossing.">
        <ChoiceCards
          name="destination"
          options={DESTINATIONS}
          value={brief.destination}
          onChange={(v) => update('destination', v as Brief['destination'])}
        />
      </Field>

      <Field legend="When" hint="Shoulder months bring warm seas and quieter islands.">
        <ChipGroup
          name="month"
          type="radio"
          options={MONTHS}
          selected={[brief.month]}
          onToggle={(v) => update('month', v as Brief['month'])}
        />
      </Field>

      <Field legend="Length & party">
        <div className="flex flex-col gap-8">
          <div className="flex flex-col gap-4">
            <div className="flex items-baseline justify-between">
              <span id="days-label" className="text-sm text-muted-foreground">
                Days
              </span>
              <span className="font-serif text-3xl">{brief.days}</span>
            </div>
            <Slider
              aria-labelledby="days-label"
              min={3}
              max={21}
              step={1}
              value={[brief.days]}
              onValueChange={(v) => update('days', sliderValue(v))}
            />
          </div>
          <div className="flex flex-col gap-4">
            <div className="flex items-baseline justify-between">
              <span id="travelers-label" className="text-sm text-muted-foreground">
                Travelers
              </span>
              <span className="font-serif text-3xl">{brief.travelers}</span>
            </div>
            <Slider
              aria-labelledby="travelers-label"
              min={1}
              max={12}
              step={1}
              value={[brief.travelers]}
              onValueChange={(v) => update('travelers', sliderValue(v))}
            />
          </div>
        </div>
      </Field>

      <Field legend="Level of service">
        <ChoiceCards
          name="tier"
          options={TIERS}
          value={brief.tier}
          onChange={(v) => update('tier', v as Brief['tier'])}
        />
      </Field>

      <Field legend="Pace">
        <ChipGroup
          name="pace"
          type="radio"
          options={PACES.map((p) => p.label)}
          selected={[PACES.find((p) => p.value === brief.pace)?.label ?? '']}
          onToggle={(label) =>
            update('pace', PACES.find((p) => p.label === label)?.value ?? 'balanced')
          }
        />
      </Field>

      <Field legend="Interests" hint="Choose as many as you like.">
        <ChipGroup
          name="styles"
          type="checkbox"
          options={STYLES}
          selected={brief.styles}
          onToggle={toggleStyle}
        />
      </Field>

      <Field legend="Anything else" hint="Celebrations, dietary needs, mobility, must-sees.">
        <Textarea
          aria-label="Additional notes"
          value={brief.notes}
          maxLength={600}
          rows={4}
          placeholder="Our tenth anniversary falls on the 14th — we'd love a quiet dinner by the sea."
          className="rounded-sm bg-card leading-relaxed"
          onChange={(e) => update('notes', e.target.value)}
        />
      </Field>

      <div className="flex flex-col gap-3 border-t pt-8 sm:flex-row sm:justify-end">
        <Button
          type="button"
          variant="outline"
          size="lg"
          className="h-12 rounded-sm px-6"
          onClick={() => void go('/budget')}
          disabled={saving}
        >
          Estimate budget
        </Button>
        <Button type="submit" size="lg" className="h-12 rounded-sm px-6" disabled={saving}>
          Compose my itinerary
          <ArrowRight aria-hidden="true" />
        </Button>
      </div>
      {saveError && (
        <div role="alert" className="mt-4 flex flex-wrap items-center gap-3 text-sm text-destructive">
          <span>{saveError}</span>
          {saveConflict && (
            <Button type="button" variant="outline" size="sm" onClick={() => router.refresh()}>
              Load latest brief
            </Button>
          )}
        </div>
      )}
    </form>
  )
}
