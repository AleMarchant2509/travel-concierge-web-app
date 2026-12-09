import type { Brief, Tier } from './brief'

const RATES: Record<
  Tier,
  { roomNight: number; dining: number; experiences: number; transport: number; crossing: number }
> = {
  refined: { roomNight: 650, dining: 180, experiences: 150, transport: 450, crossing: 450 },
  grand: { roomNight: 1400, dining: 320, experiences: 350, transport: 1300, crossing: 900 },
  ultra: { roomNight: 3200, dining: 600, experiences: 800, transport: 4500, crossing: 2600 },
}

const DESTINATION_FACTOR = { greece: 1.05, croatia: 0.95, both: 1 } as const

function seasonFactor(month: Brief['month']) {
  if (month === 'July' || month === 'August') return 1.2
  if (month === 'April' || month === 'October') return 0.85
  return 1
}

export type BudgetLine = { key: string; label: string; detail: string; amount: number }

export function estimateBudget(
  brief: Pick<Brief, 'destination' | 'days' | 'travelers' | 'month' | 'tier'>,
) {
  const rate = RATES[brief.tier]
  const nights = Math.max(brief.days - 1, 1)
  const rooms = Math.ceil(brief.travelers / 2)
  const factor = DESTINATION_FACTOR[brief.destination] * seasonFactor(brief.month)

  const lines: BudgetLine[] = [
    {
      key: 'stays',
      label: 'Accommodation',
      detail: `${rooms} room${rooms > 1 ? 's' : ''} × ${nights} nights`,
      amount: rate.roomNight * rooms * nights * factor,
    },
    {
      key: 'transport',
      label: 'Yachts, drivers & transfers',
      detail: `Private, ${brief.days} days`,
      amount: rate.transport * brief.days * factor,
    },
    {
      key: 'experiences',
      label: 'Guides & experiences',
      detail: `${brief.travelers} guests × ${brief.days} days`,
      amount: rate.experiences * brief.travelers * brief.days * factor,
    },
    {
      key: 'dining',
      label: 'Dining & wine',
      detail: `${brief.travelers} guests × ${brief.days} days`,
      amount: rate.dining * brief.travelers * brief.days * factor,
    },
  ]

  if (brief.destination === 'both') {
    lines.push({
      key: 'crossing',
      label: 'Greece–Croatia crossing',
      detail: 'Private or business-class connection',
      amount: rate.crossing * brief.travelers,
    })
  }

  const subtotal = lines.reduce((sum, line) => sum + line.amount, 0)
  const concierge = subtotal * 0.08
  lines.push({
    key: 'concierge',
    label: 'Concierge & 24/7 support',
    detail: '8% of journey costs',
    amount: concierge,
  })

  const total = subtotal + concierge
  return {
    lines: lines.map((line) => ({ ...line, amount: Math.round(line.amount / 10) * 10 })),
    total: Math.round(total / 10) * 10,
    perPerson: Math.round(total / brief.travelers / 10) * 10,
    perDay: Math.round(total / brief.days / 10) * 10,
  }
}

export const formatEuro = (value: number) =>
  new Intl.NumberFormat('en-IE', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  }).format(value)
