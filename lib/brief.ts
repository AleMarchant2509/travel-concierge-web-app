import { z } from 'zod'

export const DESTINATIONS = [
  { value: 'greece', label: 'Greece', note: 'Cyclades, Peloponnese, Athens' },
  { value: 'croatia', label: 'Croatia', note: 'Dalmatia, Istria, Dubrovnik' },
  { value: 'both', label: 'Both', note: 'An Aegean & Adriatic crossing' },
] as const

export const TIERS = [
  { value: 'essential', label: 'Essential', note: 'Comfortable stays, practical transport' },
  { value: 'refined', label: 'Refined', note: 'Boutique hotels, private guides' },
  { value: 'grand', label: 'Grand', note: 'Iconic suites, crewed day yachts' },
  { value: 'ultra', label: 'Ultra', note: 'Private villas, helicopters, full crew' },
] as const

export const PACES = [
  { value: 'slow', label: 'Unhurried' },
  { value: 'balanced', label: 'Balanced' },
  { value: 'full', label: 'Full' },
] as const

export const STYLES = [
  'Island hopping',
  'Private yachting',
  'Gastronomy & wine',
  'Ancient history',
  'Wellness',
  'Old towns & architecture',
  'Beaches & coves',
  'Family',
] as const

export const MONTHS = [
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
] as const

export const briefSchema = z.object({
  destination: z.enum(['greece', 'croatia', 'both']),
  days: z.number().int().min(3).max(21),
  travelers: z.number().int().min(1).max(12),
  month: z.enum(MONTHS),
  tier: z.enum(['essential', 'refined', 'grand', 'ultra']),
  pace: z.enum(['slow', 'balanced', 'full']),
  styles: z.array(z.enum(STYLES)).max(STYLES.length),
  notes: z.string().max(600),
})

export type Brief = z.infer<typeof briefSchema>
export type Destination = Brief['destination']
export type Tier = Brief['tier']

export const defaultBrief: Brief = {
  destination: 'both',
  days: 10,
  travelers: 2,
  month: 'June',
  tier: 'grand',
  pace: 'balanced',
  styles: ['Private yachting', 'Gastronomy & wine'],
  notes: '',
}

type SearchParams = Record<string, string | string[] | undefined>

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value
}

export function hasBrief(params: SearchParams) {
  return typeof first(params.destination) === 'string'
}

export function parseBrief(params: SearchParams): Brief {
  const styles = first(params.styles)
  const candidate = {
    destination: first(params.destination) ?? defaultBrief.destination,
    days: Number(first(params.days) ?? defaultBrief.days),
    travelers: Number(first(params.travelers) ?? defaultBrief.travelers),
    month: first(params.month) ?? defaultBrief.month,
    tier: first(params.tier) ?? defaultBrief.tier,
    pace: first(params.pace) ?? defaultBrief.pace,
    styles: styles === undefined ? defaultBrief.styles : styles.split(',').filter(Boolean),
    notes: first(params.notes) ?? '',
  }
  const result = briefSchema.safeParse(candidate)
  return result.success ? result.data : defaultBrief
}

export function briefToQuery(brief: Brief) {
  const params = new URLSearchParams({
    destination: brief.destination,
    days: String(brief.days),
    travelers: String(brief.travelers),
    month: brief.month,
    tier: brief.tier,
    pace: brief.pace,
    styles: brief.styles.join(','),
  })
  if (brief.notes.trim()) params.set('notes', brief.notes.trim())
  return params.toString()
}

export function planningQuery(brief: Brief, tripId?: string) {
  return tripId
    ? new URLSearchParams({ tripId }).toString()
    : briefToQuery(brief)
}

export function destinationLabel(destination: Destination) {
  if (destination === 'both') return 'Greece & Croatia'
  return destination === 'greece' ? 'Greece' : 'Croatia'
}

export function describeBrief(brief: Brief) {
  const tier = TIERS.find((t) => t.value === brief.tier)
  const pace = PACES.find((p) => p.value === brief.pace)
  return [
    `Destination: ${destinationLabel(brief.destination)}`,
    `Length: ${brief.days} days in ${brief.month}`,
    `Party: ${brief.travelers} traveler${brief.travelers > 1 ? 's' : ''}`,
    `Level: ${tier?.label} (${tier?.note})`,
    `Pace: ${pace?.label}`,
    `Interests: ${brief.styles.length ? brief.styles.join(', ') : 'open to suggestions'}`,
    brief.notes.trim() ? `Notes from the traveler: ${brief.notes.trim()}` : null,
  ]
    .filter(Boolean)
    .join('\n')
}
