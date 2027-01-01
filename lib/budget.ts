import { type Brief, type Tier } from './brief'
import type { Itinerary } from './itinerary-schema'

export const BUDGET_CATEGORIES = [
  'accommodation',
  'transport',
  'gastronomy',
  'activities',
  'other',
] as const

export const CONTINGENCY_BASIS_POINTS = 1000
export const MAX_UNIT_PRICE_CENTS = 10_000_000
export const MAX_LINE_COUNT = 1000
export type BudgetCategory = (typeof BUDGET_CATEGORIES)[number]
export type PriceStatus = 'estimated' | 'quoted' | 'confirmed'

type TierRates = {
  roomNightCents: number
  diningPersonDayCents: number
  ferryPersonCents: number
  privateBoatGroupCents: number
  flightPersonCents: number
  privateConnectionGroupCents: number
  localTransitPersonDayCents: number
  privateCarDayCents: number
  rentalCarDayCents: number
  culturalActivityPersonCents: number
  generalActivityPersonCents: number
  nauticalActivityPersonCents: number
  gastronomyActivityPersonCents: number
}

export const GUIDELINE_RATES: Record<Tier, TierRates> = {
  essential: {
    roomNightCents: 18000,
    diningPersonDayCents: 7000,
    ferryPersonCents: 4500,
    privateBoatGroupCents: 35000,
    flightPersonCents: 14000,
    privateConnectionGroupCents: 55000,
    localTransitPersonDayCents: 1600,
    privateCarDayCents: 18000,
    rentalCarDayCents: 8500,
    culturalActivityPersonCents: 2500,
    generalActivityPersonCents: 4500,
    nauticalActivityPersonCents: 15000,
    gastronomyActivityPersonCents: 6500,
  },
  refined: {
    roomNightCents: 42500,
    diningPersonDayCents: 12000,
    ferryPersonCents: 8000,
    privateBoatGroupCents: 90000,
    flightPersonCents: 18000,
    privateConnectionGroupCents: 95000,
    localTransitPersonDayCents: 2500,
    privateCarDayCents: 32000,
    rentalCarDayCents: 13000,
    culturalActivityPersonCents: 5000,
    generalActivityPersonCents: 9000,
    nauticalActivityPersonCents: 30000,
    gastronomyActivityPersonCents: 12000,
  },
  grand: {
    roomNightCents: 90000,
    diningPersonDayCents: 22000,
    ferryPersonCents: 14000,
    privateBoatGroupCents: 175000,
    flightPersonCents: 30000,
    privateConnectionGroupCents: 175000,
    localTransitPersonDayCents: 5000,
    privateCarDayCents: 65000,
    rentalCarDayCents: 22000,
    culturalActivityPersonCents: 12000,
    generalActivityPersonCents: 18000,
    nauticalActivityPersonCents: 60000,
    gastronomyActivityPersonCents: 25000,
  },
  ultra: {
    roomNightCents: 180000,
    diningPersonDayCents: 45000,
    ferryPersonCents: 25000,
    privateBoatGroupCents: 350000,
    flightPersonCents: 60000,
    privateConnectionGroupCents: 350000,
    localTransitPersonDayCents: 10000,
    privateCarDayCents: 120000,
    rentalCarDayCents: 45000,
    culturalActivityPersonCents: 25000,
    generalActivityPersonCents: 35000,
    nauticalActivityPersonCents: 120000,
    gastronomyActivityPersonCents: 50000,
  },
}

export type TransportOption = {
  id: string
  label: string
  unitPriceCents: number
  partySize: number
  partyLabel: string
  unitLabel: string
}

export type BudgetLine = {
  id: string
  category: BudgetCategory
  description: string
  destination: string | null
  day: number | null
  quantity: number
  unitLabel: string
  partySize: number
  partyLabel: string
  unitPriceCents: number
  currency: 'EUR'
  source: string
  status: PriceStatus
  optional: boolean
  removable: boolean
  transportOptions?: TransportOption[]
  selectedOptionId?: string
  manualModified?: boolean
}

export type BudgetLineOverride = Partial<
  Pick<
    BudgetLine,
    | 'description'
    | 'quantity'
    | 'partySize'
    | 'unitPriceCents'
    | 'selectedOptionId'
  >
>

export type BudgetEdits = {
  overrides: Record<string, BudgetLineOverride>
  removedItemIds: string[]
  customItems: BudgetLine[]
}

export const emptyBudgetEdits = (): BudgetEdits => ({
  overrides: {},
  removedItemIds: [],
  customItems: [],
})

const TIER_LABELS: Record<Tier, string> = {
  essential: 'Essential',
  refined: 'Refined',
  grand: 'Grand',
  ultra: 'Ultra',
}

function rateSource(tier: Tier) {
  return `Configurable ${TIER_LABELS[tier]} planning allowance; not a supplier quote.`
}

function destinationFromLocation(location: string) {
  const parts = location
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
  if (parts.length > 1) return parts.at(-2) ?? parts[0]
  return parts[0] || 'Destination not specified'
}

function countryFromLocation(location: string) {
  const country = location
    .split(',')
    .map((part) => part.trim().toLowerCase())
    .at(-1)
  return country === 'greece' || country === 'croatia' ? country : null
}

function slug(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}

function isIsland(destination: string) {
  const islandNames = new Set([
    'santorini',
    'milos',
    'paros',
    'mykonos',
    'naxos',
    'crete',
    'corfu',
    'hvar',
    'brac',
    'korcula',
    'vis',
  ])
  return islandNames.has(slug(destination))
}

function createLine(
  line: Omit<BudgetLine, 'currency' | 'status' | 'optional' | 'removable'> &
    Partial<Pick<BudgetLine, 'optional' | 'removable'>>,
): BudgetLine {
  return {
    currency: 'EUR',
    status: 'estimated',
    optional: false,
    removable: false,
    ...line,
  }
}

function transportLine(
  id: string,
  description: string,
  destination: string,
  quantity: number,
  unitLabel: string,
  options: TransportOption[],
  optional = true,
): BudgetLine {
  const selected = options[0]
  return createLine({
    id,
    category: 'transport',
    description,
    destination,
    day: null,
    quantity,
    unitLabel,
    partySize: selected.partySize,
    partyLabel: selected.partyLabel,
    unitPriceCents: selected.unitPriceCents,
    source: 'Configurable transport allowance; route, operator and availability are unverified.',
    transportOptions: options,
    selectedOptionId: selected.id,
    optional,
    removable: optional,
  })
}

function connectionOptions(
  from: string,
  to: string,
  brief: Brief,
  rates: TierRates,
): TransportOption[] {
  const fromCountry = countryFromLocation(from)
  const toCountry = countryFromLocation(to)
  if (fromCountry && toCountry && fromCountry !== toCountry) {
    return [
      {
        id: 'flight',
        label: 'Flight connection',
        unitPriceCents: rates.flightPersonCents,
        partySize: brief.travelers,
        partyLabel: 'travelers',
        unitLabel: 'per traveler',
      },
      {
        id: 'private-connection',
        label: 'Private connection',
        unitPriceCents: rates.privateConnectionGroupCents,
        partySize: 1,
        partyLabel: 'group',
        unitLabel: 'per group',
      },
    ]
  }

  if (isIsland(destinationFromLocation(from)) || isIsland(destinationFromLocation(to))) {
    return [
      {
        id: 'ferry',
        label: 'Ferry',
        unitPriceCents: rates.ferryPersonCents,
        partySize: brief.travelers,
        partyLabel: 'travelers',
        unitLabel: 'per traveler',
      },
      {
        id: 'private-boat',
        label: 'Private boat',
        unitPriceCents: rates.privateBoatGroupCents,
        partySize: 1,
        partyLabel: 'group',
        unitLabel: 'per group',
      },
    ]
  }

  return [
    {
      id: 'public-transit',
      label: 'Public ground transport',
      unitPriceCents: rates.localTransitPersonDayCents,
      partySize: brief.travelers,
      partyLabel: 'travelers',
      unitLabel: 'per traveler',
    },
    {
      id: 'private-transfer',
      label: 'Private transfer',
      unitPriceCents: rates.privateConnectionGroupCents,
      partySize: 1,
      partyLabel: 'group',
      unitLabel: 'per group',
    },
  ]
}

function localTransportOptions(brief: Brief, rates: TierRates): TransportOption[] {
  return [
    {
      id: 'local-transit',
      label: 'Shared / local transport',
      unitPriceCents: rates.localTransitPersonDayCents,
      partySize: brief.travelers,
      partyLabel: 'travelers',
      unitLabel: 'per traveler',
    },
    {
      id: 'private-car',
      label: 'Private car and driver',
      unitPriceCents: rates.privateCarDayCents,
      partySize: 1,
      partyLabel: 'vehicle',
      unitLabel: 'per vehicle',
    },
    {
      id: 'rental-car',
      label: 'Rental car',
      unitPriceCents: rates.rentalCarDayCents,
      partySize: 1,
      partyLabel: 'vehicle',
      unitLabel: 'per vehicle',
    },
  ]
}

function classifyActivity(text: string, slot: string, rates: TierRates) {
  if (/yacht|sail|boat|cruise|snorkel|dive|kayak/i.test(text)) {
    return {
      category: 'activities' as const,
      unitPriceCents: rates.nauticalActivityPersonCents,
      source: 'Configurable nautical experience allowance; not a supplier quote.',
    }
  }
  if (/wine|tast|winery|cook|food tour|chef|gastronom|private dinner/i.test(text)) {
    return {
      category: 'gastronomy' as const,
      unitPriceCents: rates.gastronomyActivityPersonCents,
      source: 'Configurable gastronomy experience allowance; not a supplier quote.',
    }
  }
  if (/museum|archaeolog|historic|guided tour|guide|palace|monastery/i.test(text)) {
    return {
      category: 'activities' as const,
      unitPriceCents: rates.culturalActivityPersonCents,
      source: 'Configurable cultural experience allowance; not a supplier quote.',
    }
  }
  if (/beach|sunset|stroll|walk|swim|old town|explor|viewpoint|free/i.test(text)) {
    return {
      category: 'activities' as const,
      unitPriceCents: 0,
      source: 'No ticket cost assumed; self-guided or complimentary activity.',
    }
  }
  if (slot === 'evening' || /dinner|restaurant|meal/i.test(text)) {
    return {
      category: 'gastronomy' as const,
      unitPriceCents: 0,
      source: 'Ordinary meals are covered by the daily dining allowance.',
    }
  }
  return {
    category: 'activities' as const,
    unitPriceCents: rates.generalActivityPersonCents,
    source: 'Configurable general activity allowance; not a supplier quote.',
  }
}

function addContingency(lines: BudgetLine[]) {
  const eligibleCents = lines.reduce(
    (total, line) => total + getLineSubtotalCents(line),
    0,
  )
  const contingencyCents = Math.round(
    (eligibleCents * CONTINGENCY_BASIS_POINTS) / 10000,
  )
  lines.push(
    createLine({
      id: 'contingency',
      category: 'other',
      description: 'Contingency allowance',
      destination: null,
      day: null,
      quantity: 1,
      unitLabel: 'allowance',
      partySize: 1,
      partyLabel: 'trip',
      unitPriceCents: contingencyCents,
      source: `Configurable assumption: ${CONTINGENCY_BASIS_POINTS / 100}% of the current non-contingency estimate.`,
      optional: true,
      removable: true,
    }),
  )
}

function buildProvisionalLines(brief: Brief) {
  const rates = GUIDELINE_RATES[brief.tier]
  const rooms = Math.ceil(brief.travelers / 2)
  const nights = Math.max(brief.days - 1, 0)
  const destination =
    brief.destination === 'both'
      ? 'Greece & Croatia'
      : brief.destination === 'greece'
        ? 'Greece'
        : 'Croatia'
  const lines = [
    createLine({
      id: 'provisional-accommodation',
      category: 'accommodation',
      description: 'Accommodation allowance — no itinerary or hotel selected',
      destination,
      day: null,
      quantity: nights,
      unitLabel: 'nights',
      partySize: rooms,
      partyLabel: 'rooms',
      unitPriceCents: rates.roomNightCents,
      source: `${rateSource(brief.tier)} Provisional until stays are defined.`,
    }),
    createLine({
      id: 'provisional-transport',
      category: 'transport',
      description: 'Local and inter-destination transport allowance',
      destination,
      day: null,
      quantity: Math.max(brief.days - 1, 0),
      unitLabel: 'travel days',
      partySize: brief.travelers,
      partyLabel: 'travelers',
      unitPriceCents: rates.localTransitPersonDayCents,
      source: 'Provisional transport allowance; destinations and connections are not known.',
      optional: true,
      removable: true,
    }),
    createLine({
      id: 'provisional-dining',
      category: 'gastronomy',
      description: 'Daily meals allowance',
      destination: null,
      day: null,
      quantity: brief.days,
      unitLabel: 'days',
      partySize: brief.travelers,
      partyLabel: 'travelers',
      unitPriceCents: rates.diningPersonDayCents,
      source: `${rateSource(brief.tier)} Covers ordinary meals only.`,
    }),
    createLine({
      id: 'provisional-activities',
      category: 'activities',
      description: 'Activities and experiences allowance',
      destination: null,
      day: null,
      quantity: brief.days,
      unitLabel: 'days',
      partySize: brief.travelers,
      partyLabel: 'travelers',
      unitPriceCents: rates.generalActivityPersonCents,
      source: 'Provisional configurable allowance; specific activities are not known.',
      optional: true,
      removable: true,
    }),
  ]
  addContingency(lines)
  return lines
}

export function buildBudgetLines(brief: Brief, itinerary?: Itinerary | null): BudgetLine[] {
  if (!itinerary || itinerary.days.length === 0) return buildProvisionalLines(brief)

  const rates = GUIDELINE_RATES[brief.tier]
  const rooms = Math.ceil(brief.travelers / 2)
  const stayGroups = new Map<string, { destination: string; hotel: string; nights: number }>()

  itinerary.days.slice(0, -1).forEach((day) => {
    const destination = destinationFromLocation(day.location)
    const hotel = day.stay.trim() || 'Hotel recommendation not specified'
    const id = `${slug(destination)}-${slug(hotel)}`
    const existing = stayGroups.get(id)
    if (existing) existing.nights += 1
    else stayGroups.set(id, { destination, hotel, nights: 1 })
  })

  const lines: BudgetLine[] = []
  for (const [id, stay] of stayGroups) {
    lines.push(
      createLine({
        id: `stay-${id}`,
        category: 'accommodation',
        description: stay.hotel,
        destination: stay.destination,
        day: null,
        quantity: stay.nights,
        unitLabel: 'nights',
        partySize: rooms,
        partyLabel: 'rooms',
        unitPriceCents: rates.roomNightCents,
        source: `${rateSource(brief.tier)} Hotel names come from the itinerary; rates are not verified.`,
      }),
    )
  }

  const destinationNights = new Map<string, number>()
  for (const stay of stayGroups.values()) {
    destinationNights.set(
      stay.destination,
      (destinationNights.get(stay.destination) ?? 0) + stay.nights,
    )
  }

  const destinationChanges: Array<{ from: string; to: string; day: number }> = []
  for (let index = 1; index < itinerary.days.length; index += 1) {
    const previous = itinerary.days[index - 1]
    const current = itinerary.days[index]
    const from = destinationFromLocation(previous.location)
    const to = destinationFromLocation(current.location)
    if (slug(from) !== slug(to)) {
      destinationChanges.push({ from: previous.location, to: current.location, day: current.day })
    }
  }

  for (const [index, route] of destinationChanges.entries()) {
    const from = destinationFromLocation(route.from)
    const to = destinationFromLocation(route.to)
    lines.push(
      transportLine(
        `connection-${index + 1}-${slug(from)}-${slug(to)}`,
        `${from} to ${to} connection`,
        `${from} → ${to}`,
        1,
        'connection',
        connectionOptions(route.from, route.to, brief, rates),
        false,
      ),
    )
  }

  for (const [destination, nights] of destinationNights) {
    const options = localTransportOptions(brief, rates)
    lines.push(
      transportLine(
        `local-transport-${slug(destination)}`,
        `Local transport in ${destination}`,
        destination,
        nights,
        'days',
        options,
      ),
    )
  }

  lines.push(
    createLine({
      id: 'daily-meals',
      category: 'gastronomy',
      description: 'Daily meals allowance',
      destination: null,
      day: null,
      quantity: itinerary.days.length,
      unitLabel: 'days',
      partySize: brief.travelers,
      partyLabel: 'travelers',
      unitPriceCents: rates.diningPersonDayCents,
      source: `${rateSource(brief.tier)} Covers ordinary meals; named special tastings are listed separately.`,
    }),
  )

  itinerary.days.forEach((day, index) => {
    const destination = destinationFromLocation(day.location)
    const activities = [
      ['morning', day.morning],
      ['afternoon', day.afternoon],
      ['evening', day.evening],
    ] as const
    for (const [slot, description] of activities) {
      const estimate = classifyActivity(description, slot, rates)
      lines.push(
        createLine({
          id: `activity-${index + 1}-${slot}`,
          category: estimate.category,
          description: description.trim() || `${slot} activity not specified`,
          destination,
          day: day.day,
          quantity: 1,
          unitLabel: 'activity',
          partySize: brief.travelers,
          partyLabel: 'travelers',
          unitPriceCents: estimate.unitPriceCents,
          source: estimate.source,
          optional: true,
          removable: true,
        }),
      )
    }
  })

  addContingency(lines)
  return lines
}

export function getLineSubtotalCents(line: BudgetLine) {
  return Math.round(line.quantity * line.partySize * line.unitPriceCents)
}

export function applyBudgetEdits(lines: BudgetLine[], edits: BudgetEdits) {
  const removed = new Set(edits.removedItemIds)
  const editedLines = lines
    .map((line) => {
      const override = edits.overrides[line.id] ?? {}
      const merged = { ...line, ...override }
      const option = merged.transportOptions?.find(
        (candidate) => candidate.id === merged.selectedOptionId,
      )
      if (!option) return merged
      return {
        ...merged,
        unitPriceCents: override.unitPriceCents ?? option.unitPriceCents,
        partySize: override.partySize ?? option.partySize,
        partyLabel: option.partyLabel,
      }
    })
    .filter((line) => !removed.has(line.id))
  const customItems = edits.customItems.filter((line) => !removed.has(line.id))
  const result = [...editedLines, ...customItems]
  const contingency = result.find((line) => line.id === 'contingency')
  if (
    contingency &&
    !contingency.manualModified &&
    edits.overrides.contingency?.unitPriceCents === undefined
  ) {
    const eligibleCents = result
      .filter((line) => line.id !== 'contingency')
      .reduce((total, line) => total + getLineSubtotalCents(line), 0)
    contingency.unitPriceCents = Math.round(
      (eligibleCents * CONTINGENCY_BASIS_POINTS) / 10000,
    )
  }
  return result
}

export function summarizeBudget(
  lines: BudgetLine[],
  travelers: number,
  days: number,
) {
  const categoryTotals = Object.fromEntries(
    BUDGET_CATEGORIES.map((category) => [
      category,
      lines
        .filter((line) => line.category === category)
        .reduce((sum, line) => sum + getLineSubtotalCents(line), 0),
    ]),
  ) as Record<BudgetCategory, number>
  const totalCents = Object.values(categoryTotals).reduce((sum, value) => sum + value, 0)
  return {
    categoryTotals,
    totalCents,
    perPersonCents: travelers > 0 ? Math.round(totalCents / travelers) : 0,
    perDayCents: days > 0 ? Math.round(totalCents / days) : 0,
  }
}

export function formatEuro(cents: number) {
  return new Intl.NumberFormat('en-IE', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(cents / 100)
}

export const BUDGET_CATEGORY_LABELS: Record<BudgetCategory, string> = {
  accommodation: 'Accommodation',
  transport: 'Transport',
  gastronomy: 'Restaurants & gastronomy',
  activities: 'Activities',
  other: 'Other',
}
