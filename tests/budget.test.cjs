const assert = require('node:assert/strict')
const test = require('node:test')
const { readFileSync } = require('node:fs')
const ts = require('typescript')

require.extensions['.ts'] = (module, filename) => {
  const source = readFileSync(filename, 'utf8')
  const compiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  })
  module._compile(compiled.outputText, filename)
}

const {
  applyBudgetEdits,
  buildBudgetLines,
  CONTINGENCY_BASIS_POINTS,
  emptyBudgetEdits,
  getLineSubtotalCents,
  GUIDELINE_RATES,
  summarizeBudget,
} = require('../lib/budget.ts')
const { defaultBrief } = require('../lib/brief.ts')
const { budgetInsightsSchema } = require('../lib/budget-insights.ts')
const {
  readStoredChatMessages,
  saveStoredChatMessages,
  travelPlanKey,
} = require('../lib/travel-session.ts')

function makeItinerary(locations) {
  return {
    title: 'Aegean and Adriatic',
    summary: 'A sample itinerary for budget tests. It has several destinations.',
    days: locations.map((location, index) => ({
      day: index + 1,
      location,
      theme: `Day ${index + 1}`,
      morning: 'Visit the archaeological museum with a local guide.',
      afternoon: 'Walk along the beach and explore the old town.',
      evening: 'Dinner at a local restaurant.',
      stay: `Hotel ${location.split(',')[0]}`,
    })),
    insiderNotes: ['Tip one', 'Tip two', 'Tip three'],
  }
}

const sevenDayGreekLocations = [
  'Santorini, Greece',
  'Santorini, Greece',
  'Milos, Greece',
  'Milos, Greece',
  'Paros, Greece',
  'Paros, Greece',
  'Paros, Greece',
]

test('seven-day Greek itinerary produces six destination-specific hotel nights and crossings', () => {
  const brief = { ...defaultBrief, destination: 'greece', days: 7, travelers: 2, tier: 'refined' }
  const lines = buildBudgetLines(brief, makeItinerary(sevenDayGreekLocations))
  const stays = lines
    .filter((line) => line.category === 'accommodation')
    .map(({ destination, quantity, partySize }) => ({ destination, quantity, partySize }))

  assert.deepEqual(stays, [
    { destination: 'Santorini', quantity: 2, partySize: 1 },
    { destination: 'Milos', quantity: 2, partySize: 1 },
    { destination: 'Paros', quantity: 2, partySize: 1 },
  ])
  assert.equal(stays.reduce((sum, stay) => sum + stay.quantity, 0), 6)
  assert.equal(lines.filter((line) => line.id.startsWith('connection-')).length, 2)
  assert.equal(lines.find((line) => line.id === 'daily-meals')?.quantity, 7)
  assert.equal(lines.filter((line) => line.id.startsWith('activity-')).length, 21)
})

test('room counts, meal quantities and per-person totals follow party size', () => {
  const itinerary = makeItinerary(sevenDayGreekLocations)
  const oneGuestBrief = { ...defaultBrief, days: 7, travelers: 1 }
  const threeGuestBrief = { ...defaultBrief, days: 7, travelers: 3 }
  const oneGuestLines = buildBudgetLines(oneGuestBrief, itinerary)
  const threeGuestLines = buildBudgetLines(threeGuestBrief, itinerary)

  assert.equal(
    oneGuestLines.find((line) => line.category === 'accommodation')?.partySize,
    1,
  )
  assert.equal(
    threeGuestLines.find((line) => line.category === 'accommodation')?.partySize,
    2,
  )
  assert.equal(threeGuestLines.find((line) => line.id === 'daily-meals')?.partySize, 3)
  assert.ok(
    summarizeBudget(threeGuestLines, 3, 7).totalCents >
      summarizeBudget(oneGuestLines, 1, 7).totalCents,
  )
})

test('a different duration uses the actual itinerary and stays provisional without one', () => {
  const brief = { ...defaultBrief, days: 5, travelers: 2 }
  const provisional = buildBudgetLines(brief)
  const generated = buildBudgetLines(
    brief,
    makeItinerary(['Athens, Greece', 'Athens, Greece', 'Naxos, Greece', 'Naxos, Greece', 'Naxos, Greece']),
  )

  assert.equal(provisional.find((line) => line.id === 'provisional-accommodation')?.quantity, 4)
  assert.equal(generated.filter((line) => line.category === 'accommodation').reduce(
    (sum, line) => sum + line.quantity,
    0,
  ), 4)
  assert.equal(generated.some((line) => line.id.startsWith('provisional-')), false)
})

test('multi-country changes propose an estimated flight and ground alternatives', () => {
  const brief = { ...defaultBrief, destination: 'both', days: 3 }
  const lines = buildBudgetLines(
    brief,
    makeItinerary(['Athens, Greece', 'Dubrovnik, Croatia', 'Split, Croatia']),
  )
  const international = lines.find((line) => line.description === 'Athens to Dubrovnik connection')
  const domestic = lines.find((line) => line.description === 'Dubrovnik to Split connection')

  assert.equal(international?.selectedOptionId, 'flight')
  assert.deepEqual(
    international?.transportOptions?.map((option) => option.id),
    ['flight', 'private-connection'],
  )
  assert.equal(domestic?.selectedOptionId, 'public-transit')
  assert.ok(domestic?.transportOptions?.some((option) => option.id === 'private-transfer'))
})

test('incomplete itinerary fields receive explicit fallbacks instead of throwing', () => {
  const incomplete = makeItinerary(['', '', ''])
  incomplete.days[0].stay = ''
  incomplete.days[0].morning = ''
  const brief = { ...defaultBrief, days: 3 }
  const lines = buildBudgetLines(brief, incomplete)

  const stay = lines.find((line) => line.category === 'accommodation')
  assert.equal(stay?.destination, 'Destination not specified')
  assert.equal(stay?.description, 'Hotel recommendation not specified')
  assert.ok(lines.some((line) => line.description === 'morning activity not specified'))
})

test('transport alternatives and edited unit prices recalculate deterministically in cents', () => {
  const brief = { ...defaultBrief, days: 7, travelers: 2 }
  const base = buildBudgetLines(brief, makeItinerary(sevenDayGreekLocations))
  const crossing = base.find((line) => line.id.startsWith('connection-'))
  assert.ok(crossing)
  const ferrySubtotal = getLineSubtotalCents(crossing)
  const privateBoat = applyBudgetEdits(base, {
    ...emptyBudgetEdits(),
    overrides: { [crossing.id]: { selectedOptionId: 'private-boat' } },
  }).find((line) => line.id === crossing.id)

  assert.equal(privateBoat?.partySize, 1)
  assert.equal(privateBoat?.unitPriceCents, GUIDELINE_RATES[brief.tier].privateBoatGroupCents)
  assert.ok(getLineSubtotalCents(privateBoat) > ferrySubtotal)

  const manual = applyBudgetEdits(base, {
    ...emptyBudgetEdits(),
    overrides: { [crossing.id]: { selectedOptionId: 'private-boat', unitPriceCents: 12345 } },
  }).find((line) => line.id === crossing.id)
  assert.equal(getLineSubtotalCents(manual), 12345)
})

test('contingency recalculates from edited line items unless the user overrides it', () => {
  const brief = { ...defaultBrief, days: 7, travelers: 2 }
  const base = buildBudgetLines(brief, makeItinerary(sevenDayGreekLocations))
  const stay = base.find((line) => line.id.startsWith('stay-santorini'))
  const initialContingency = base.find((line) => line.id === 'contingency')
  assert.ok(stay)
  assert.ok(initialContingency)

  const edited = applyBudgetEdits(base, {
    ...emptyBudgetEdits(),
    overrides: { [stay.id]: { unitPriceCents: stay.unitPriceCents + 10000 } },
  })

  test('a manually adjusted contingency remains fixed while cloud budget lines change', () => {
    const brief = { ...defaultBrief, destination: 'greece', days: 7, tier: 'refined' }
    const lines = buildBudgetLines(brief, makeItinerary(sevenDayGreekLocations))
    const contingency = lines.find((line) => line.id === 'contingency')
    const manuallySet = lines.map((line) =>
      line.id === 'contingency'
        ? { ...line, unitPriceCents: 12345, manualModified: true }
        : line,
    )
    const changed = manuallySet.map((line) =>
      line.id === 'daily-meals' ? { ...line, unitPriceCents: line.unitPriceCents + 1000 } : line,
    )
    const recalculated = applyBudgetEdits(changed, emptyBudgetEdits())
    assert.notEqual(contingency?.unitPriceCents, 12345)
    assert.equal(recalculated.find((line) => line.id === 'contingency')?.unitPriceCents, 12345)
  })
  const updatedContingency = edited.find((line) => line.id === 'contingency')
  assert.equal(
    updatedContingency?.unitPriceCents,
    initialContingency.unitPriceCents +
      Math.round((stay.quantity * stay.partySize * 10000 * CONTINGENCY_BASIS_POINTS) / 10000),
  )

  const manuallySet = applyBudgetEdits(base, {
    ...emptyBudgetEdits(),
    overrides: {
      [stay.id]: { unitPriceCents: stay.unitPriceCents + 10000 },
      contingency: { unitPriceCents: 500 },
    },
  })
  assert.equal(manuallySet.find((line) => line.id === 'contingency')?.unitPriceCents, 500)
})

test('custom expenses, removals and matching edits survive a regenerated itinerary', () => {
  const brief = { ...defaultBrief, days: 7 }
  const first = buildBudgetLines(brief, makeItinerary(sevenDayGreekLocations))
  const revised = buildBudgetLines(brief, makeItinerary(sevenDayGreekLocations))
  const removedId = first.find((line) => line.id.startsWith('activity-'))?.id
  const custom = {
    id: 'custom-test',
    category: 'other',
    description: 'Custom transfer',
    destination: null,
    day: null,
    quantity: 1,
    unitLabel: 'item',
    partySize: 1,
    partyLabel: 'trip',
    unitPriceCents: 5000,
    currency: 'EUR',
    source: 'Traveler-entered planning value; no supplier quote.',
    status: 'estimated',
    optional: true,
    removable: true,
  }
  const edits = {
    ...emptyBudgetEdits(),
    overrides: { 'stay-santorini-hotel-santorini': { unitPriceCents: 60000 } },
    removedItemIds: [removedId],
    customItems: [custom],
  }
  const updated = applyBudgetEdits(revised, edits)

  assert.equal(updated.some((line) => line.id === removedId), false)
  assert.equal(updated.find((line) => line.id === custom.id)?.unitPriceCents, 5000)
  assert.equal(
    updated.find((line) => line.id === 'stay-santorini-hotel-santorini')?.unitPriceCents,
    60000,
  )
})

test('rounded totals and per-person averages are deterministic to the cent', () => {
  const line = {
    id: 'rounding',
    category: 'other',
    description: 'Rounding case',
    destination: null,
    day: null,
    quantity: 3,
    unitLabel: 'units',
    partySize: 1,
    partyLabel: 'trip',
    unitPriceCents: 199,
    currency: 'EUR',
    source: 'Test allowance.',
    status: 'estimated',
    optional: false,
    removable: false,
  }
  const first = summarizeBudget([line], 2, 3)
  const second = summarizeBudget([line], 2, 3)

  assert.equal(first.totalCents, 597)
  assert.equal(first.perPersonCents, 299)
  assert.equal(first.perDayCents, 199)
  assert.deepEqual(first, second)
})

test('trip identity remains stable for budget edits but changes when the itinerary scope changes', () => {
  const brief = { ...defaultBrief, days: 7, travelers: 2, tier: 'refined' }
  const editedBudgetBrief = { ...brief, travelers: 4, tier: 'grand' }
  const differentDuration = { ...brief, days: 8 }
  const differentDestination = { ...brief, destination: 'croatia' }

  assert.equal(travelPlanKey(brief), travelPlanKey(editedBudgetBrief))
  assert.notEqual(travelPlanKey(brief), travelPlanKey(differentDuration))
  assert.notEqual(travelPlanKey(brief), travelPlanKey(differentDestination))
})

test('local concierge messages persist for the matching travel brief only', () => {
  const store = new Map()
  const previousWindow = global.window
  global.window = {
    sessionStorage: {
      getItem: (key) => store.get(key) ?? null,
      setItem: (key, value) => store.set(key, value),
    },
  }
  try {
    const brief = { ...defaultBrief, destination: 'greece', days: 7 }
    const messages = [
      { id: 'user-1', role: 'user', content: 'Plan an island crossing.' },
      { id: 'assistant-1', role: 'assistant', content: 'Consider the ferry timetable.' },
    ]
    assert.equal(saveStoredChatMessages(brief, messages).ok, true)
    assert.deepEqual(readStoredChatMessages(brief), { ok: true, value: messages })
    assert.deepEqual(
      readStoredChatMessages({ ...brief, days: 8 }),
      { ok: true, value: null },
    )
  } finally {
    if (previousWindow === undefined) delete global.window
    else global.window = previousWindow
  }
})

test('invalid saved concierge messages are reported instead of restored silently', () => {
  const store = new Map([['thalassa:chat:v1:plan-invalid', '{"messages":[]}']])
  const previousWindow = global.window
  global.window = {
    sessionStorage: {
      getItem: (key) => store.get(key) ?? null,
      setItem: (key, value) => store.set(key, value),
    },
  }
  try {
    const brief = { ...defaultBrief, destination: 'greece', days: 7 }
    const key = `thalassa:chat:v1:${travelPlanKey(brief)}`
    store.set(key, JSON.stringify([{ id: '', role: 'system', content: '' }]))
    const result = readStoredChatMessages(brief)
    assert.equal(result.ok, false)
    assert.match(result.error, /invalid/)
  } finally {
    if (previousWindow === undefined) delete global.window
    else global.window = previousWindow
  }
})

test('AI budget guidance schema rejects numeric or monetary claims', () => {
  const guidance = {
    activitySuggestions: [
      {
        day: 1,
        period: 'morning',
        category: 'activities',
        possibleExpense: 'A guided visit may need a separate ticket.',
        lowerCostAlternative: 'Use a self-guided visit instead.',
      },
    ],
    otherPotentialExpenses: ['Local transfers may need a separate allowance.'],
    serviceLevels: {
      essential: 'Comfortable stays and practical shared transport.',
      refined: 'Boutique stays and selected private experiences.',
      grand: 'Luxury stays and more exclusive private services.',
    },
  }

  assert.equal(budgetInsightsSchema.safeParse(guidance).success, true)
  const withPrice = structuredClone(guidance)
  withPrice.activitySuggestions[0].lowerCostAlternative = 'Choose a €20 ferry.'
  assert.equal(budgetInsightsSchema.safeParse(withPrice).success, false)
})
