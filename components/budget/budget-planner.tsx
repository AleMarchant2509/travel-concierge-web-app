'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRight, Loader2, Plus, Sparkles, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Slider } from '@/components/ui/slider'
import { ChoiceCards, ChipGroup } from '@/components/brief/choice-controls'
import {
  type Brief,
  planningQuery,
  DESTINATIONS,
  MONTHS,
  TIERS,
} from '@/lib/brief'
import {
  applyBudgetEdits,
  BUDGET_CATEGORIES,
  BUDGET_CATEGORY_LABELS,
  buildBudgetLines,
  emptyBudgetEdits,
  formatEuro,
  getLineSubtotalCents,
  MAX_LINE_COUNT,
  MAX_UNIT_PRICE_CENTS,
  summarizeBudget,
  type BudgetCategory,
  type BudgetEdits,
  type BudgetLine,
  type BudgetLineOverride,
} from '@/lib/budget'
import { budgetInsightsSchema, type BudgetInsights } from '@/lib/budget-insights'
import { saveTripBudget, saveTripBrief } from '@/app/trips/actions'
import type { Itinerary } from '@/lib/itinerary-schema'
import {
  readStoredBudgetDraft,
  readStoredItinerary,
  saveStoredBudgetDraft,
  travelPlanKey,
  type StoredItinerary,
} from '@/lib/travel-session'

function sliderValue(value: number | readonly number[]) {
  return Array.isArray(value) ? value[0] : (value as number)
}

function hasEdits(edits: BudgetEdits) {
  return (
    Object.keys(edits.overrides).length > 0 ||
    edits.removedItemIds.length > 0 ||
    edits.customItems.length > 0
  )
}

function numberValue(value: string) {
  if (!value) return 0
  const parsed = Number(value)
  return Number.isFinite(parsed)
    ? Math.min(MAX_LINE_COUNT, Math.max(0, Math.floor(parsed)))
    : 0
}

type LinePatch = Partial<
  Pick<BudgetLine, 'description' | 'quantity' | 'partySize' | 'unitPriceCents' | 'selectedOptionId'>
>

function BudgetLineEditor({
  line,
  onChange,
  onCategoryChange,
  onRemove,
}: {
  line: BudgetLine
  onChange: (patch: LinePatch) => void
  onCategoryChange: (category: BudgetCategory) => void
  onRemove: () => void
}) {
  const [priceInput, setPriceInput] = useState((line.unitPriceCents / 100).toFixed(2))
  const isCustom = line.id.startsWith('custom-')

  useEffect(() => {
    setPriceInput((line.unitPriceCents / 100).toFixed(2))
  }, [line.unitPriceCents])

  const commitPrice = () => {
    const amount = Number(priceInput)
    if (!Number.isFinite(amount) || amount < 0) {
      setPriceInput((line.unitPriceCents / 100).toFixed(2))
      return
    }
    const cents = Math.min(MAX_UNIT_PRICE_CENTS, Math.round(amount * 100))
    setPriceInput((cents / 100).toFixed(2))
    onChange({ unitPriceCents: cents })
  }

  return (
    <li className="flex flex-col gap-5 border-t py-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="flex min-w-0 flex-col gap-1">
          {isCustom ? (
            <label className="flex flex-col gap-1 text-xs uppercase tracking-[0.15em] text-muted-foreground">
              Expense description
              <input
                value={line.description}
                maxLength={120}
                onChange={(event) => onChange({ description: event.target.value })}
                className="h-9 w-full max-w-lg rounded-sm border bg-background px-3 text-sm normal-case tracking-normal text-foreground"
              />
            </label>
          ) : (
            <span className="font-medium">{line.description}</span>
          )}
          <span className="text-sm text-muted-foreground">
            {[line.destination, line.day ? `Day ${line.day}` : null].filter(Boolean).join(' · ') ||
              'Trip-wide'}
          </span>
        </div>
        <span className="w-fit rounded-full border px-2.5 py-1 text-xs uppercase tracking-[0.15em] text-muted-foreground">
          {line.status}
        </span>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="flex flex-col gap-1 text-xs text-muted-foreground">
          Quantity · {line.unitLabel}
          <input
            type="number"
            min={0}
            max={MAX_LINE_COUNT}
            step={1}
            value={line.quantity}
            onChange={(event) => onChange({ quantity: numberValue(event.target.value) })}
            className="h-9 rounded-sm border bg-background px-3 text-sm text-foreground"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs text-muted-foreground">
          {line.partyLabel}
          <input
            type="number"
            min={0}
            max={MAX_LINE_COUNT}
            step={1}
            value={line.partySize}
            onChange={(event) => onChange({ partySize: numberValue(event.target.value) })}
            className="h-9 rounded-sm border bg-background px-3 text-sm text-foreground"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs text-muted-foreground">
          Unit price · EUR
          <input
            type="number"
            min={0}
            max={MAX_UNIT_PRICE_CENTS / 100}
            step="0.01"
            value={priceInput}
            onChange={(event) => setPriceInput(event.target.value)}
            onBlur={commitPrice}
            onKeyDown={(event) => {
              if (event.key === 'Enter') event.currentTarget.blur()
            }}
            className="h-9 rounded-sm border bg-background px-3 text-sm text-foreground"
          />
        </label>
        {line.transportOptions && (
          <label className="flex flex-col gap-1 text-xs text-muted-foreground">
            Transport option
            <select
              value={line.selectedOptionId}
              onChange={(event) => onChange({ selectedOptionId: event.target.value })}
              className="h-9 rounded-sm border bg-background px-3 text-sm text-foreground"
            >
              {line.transportOptions.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        )}
        {isCustom && (
          <label className="flex flex-col gap-1 text-xs text-muted-foreground">
            Category
            <select
              value={line.category}
              onChange={(event) => onCategoryChange(event.target.value as BudgetCategory)}
              className="h-9 rounded-sm border bg-background px-3 text-sm text-foreground"
            >
              {BUDGET_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {BUDGET_CATEGORY_LABELS[category]}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      <div className="flex flex-col gap-3 border-t pt-3 sm:flex-row sm:items-end sm:justify-between">
        <p className="max-w-2xl text-xs leading-relaxed text-muted-foreground">
          {line.source}
        </p>
        <div className="flex items-center justify-between gap-4 sm:justify-end">
          {line.removable && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-muted-foreground"
              aria-label={`Remove ${line.description}`}
              onClick={onRemove}
            >
              <Trash2 aria-hidden="true" />
              Remove
            </Button>
          )}
          <div className="min-w-32 text-right">
            <span className="block text-xs uppercase tracking-[0.15em] text-muted-foreground">
              Subtotal
            </span>
            <span className="font-serif text-xl tabular-nums">
              {formatEuro(getLineSubtotalCents(line))}
            </span>
          </div>
        </div>
      </div>
    </li>
  )
}

export function BudgetPlanner({
  initial,
  tripId,
  initialItinerary,
  initialItineraryId,
  initialBudgetLines,
  budgetRevision: initialBudgetRevision = 0,
  briefRevision: initialBriefRevision = 1,
  budgetSourceItineraryId,
  hasStoredBudget = false,
}: {
  initial: Brief
  tripId?: string
  initialItinerary?: Itinerary | null
  initialItineraryId?: string | null
  initialBudgetLines?: BudgetLine[]
  budgetRevision?: number
  briefRevision?: number
  budgetSourceItineraryId?: string | null
  hasStoredBudget?: boolean
}) {
  const [brief, setBrief] = useState<Brief>(initial)
  const [itineraryRecord, setItineraryRecord] = useState<StoredItinerary | null>(() =>
    initialItinerary
      ? {
          id: initialItineraryId ?? 'saved-trip-itinerary',
          tripKey: travelPlanKey(initial),
          brief: initial,
          itinerary: initialItinerary,
          savedAt: new Date().toISOString(),
        }
      : null,
  )
  const [edits, setEdits] = useState<BudgetEdits>(emptyBudgetEdits)
  const [cloudLines, setCloudLines] = useState<BudgetLine[] | null>(() =>
    tripId ? initialBudgetLines ?? [] : null,
  )
  const [sourceItineraryId, setSourceItineraryId] = useState<string | null>(() =>
    tripId
      ? hasStoredBudget
        ? budgetSourceItineraryId ?? null
        : initialItineraryId ?? null
      : null,
  )
  const [budgetRevision, setBudgetRevision] = useState(initialBudgetRevision)
  const [needsReconciliation, setNeedsReconciliation] = useState(
    Boolean(
      tripId &&
        hasStoredBudget &&
        budgetSourceItineraryId !== (initialItineraryId ?? null),
    ),
  )
  const [storageError, setStorageError] = useState<string | null>(null)
  const [cloudSaveError, setCloudSaveError] = useState<string | null>(null)
  const [cloudSaveState, setCloudSaveState] = useState<'saved' | 'saving' | 'unsaved'>(
    hasStoredBudget ? 'saved' : 'unsaved',
  )
  const [budgetConflict, setBudgetConflict] = useState(false)
  const [briefSaveError, setBriefSaveError] = useState<string | null>(null)
  const [briefSaveState, setBriefSaveState] = useState<'saved' | 'saving' | 'unsaved'>('saved')
  const [briefConflict, setBriefConflict] = useState(false)
  const [briefRetryToken, setBriefRetryToken] = useState(0)
  const [insights, setInsights] = useState<BudgetInsights | null>(null)
  const [insightsLoading, setInsightsLoading] = useState(false)
  const [insightsError, setInsightsError] = useState<string | null>(null)
  const [hydrated, setHydrated] = useState(false)
  const planKey = travelPlanKey(brief)
  const previousPlanKey = useRef(planKey)
  const lastSavedBudgetRef = useRef<string | null>(tripId && hasStoredBudget
    ? JSON.stringify({
        itineraryId: budgetSourceItineraryId ?? null,
        lines: initialBudgetLines ?? [],
      })
    : null)
  const lastSavedBriefRef = useRef(tripId ? JSON.stringify(initial) : null)
  const briefRevisionRef = useRef(initialBriefRevision)
  const briefSaveQueueRef = useRef<Promise<void>>(Promise.resolve())
  const latestBriefRef = useRef(brief)
  latestBriefRef.current = brief
  const router = useRouter()
  const currentItinerary =
    itineraryRecord?.tripKey === planKey ? itineraryRecord : null
  const currentItineraryData = currentItinerary?.itinerary ?? null
  const query = planningQuery(brief, tripId)

  useEffect(() => {
    if (tripId) {
      setItineraryRecord(
        initialItinerary
          ? {
              id: initialItineraryId ?? 'saved-trip-itinerary',
              tripKey: travelPlanKey(initial),
              brief: initial,
              itinerary: initialItinerary,
              savedAt: new Date().toISOString(),
            }
          : null,
      )
      setHydrated(true)
      return
    }
    const itineraryResult = readStoredItinerary()
    const draftResult = readStoredBudgetDraft()
    const currentKey = travelPlanKey(initial)
    const savedItinerary =
      itineraryResult.ok && itineraryResult.value?.tripKey === currentKey
        ? itineraryResult.value
        : null

    if (!itineraryResult.ok) setStorageError(itineraryResult.error)
    if (!draftResult.ok) setStorageError(draftResult.error)
    setItineraryRecord(itineraryResult.ok ? itineraryResult.value : null)

    if (draftResult.ok && draftResult.value?.tripKey === currentKey) {
      setEdits(draftResult.value.edits)
      setSourceItineraryId(draftResult.value.sourceItineraryId)
      const savedEdits = draftResult.value.edits
      const sourceChanged =
        draftResult.value.sourceItineraryId !== (savedItinerary?.id ?? null)
      setNeedsReconciliation(hasEdits(savedEdits) && sourceChanged)
      if (!hasEdits(savedEdits)) setSourceItineraryId(savedItinerary?.id ?? null)
    } else {
      setEdits(emptyBudgetEdits())
      setSourceItineraryId(savedItinerary?.id ?? null)
      setNeedsReconciliation(false)
    }
    setHydrated(true)
  }, [initial, initialItinerary, initialItineraryId, tripId])

  useEffect(() => {
    if (tripId || !hydrated || previousPlanKey.current === planKey) return
    previousPlanKey.current = planKey

    const result = readStoredItinerary()
    if (!result.ok) {
      setStorageError(result.error)
      return
    }
    setItineraryRecord(result.value)
    const matching = result.value?.tripKey === planKey ? result.value : null
    const changedSource = sourceItineraryId !== (matching?.id ?? null)
    if (hasEdits(edits) && changedSource) {
      setNeedsReconciliation(true)
    } else {
      setSourceItineraryId(matching?.id ?? null)
      setNeedsReconciliation(false)
    }
  }, [edits, hydrated, planKey, sourceItineraryId, tripId])

  useEffect(() => {
    if (tripId || !hydrated || needsReconciliation) return
    const result = saveStoredBudgetDraft({
      tripKey: planKey,
      sourceItineraryId,
      edits,
    })
    if (!result.ok) setStorageError(result.error)
    else setStorageError(null)
  }, [edits, hydrated, needsReconciliation, planKey, sourceItineraryId, tripId])

  useEffect(() => {
    if (!tripId || !cloudLines || needsReconciliation) return
    const snapshot = JSON.stringify({
      itineraryId: currentItinerary?.id ?? null,
      lines: cloudLines,
    })
    if (lastSavedBudgetRef.current === snapshot) {
      setCloudSaveState('saved')
      setCloudSaveError(null)
      setBudgetConflict(false)
      return
    }
    const timeout = window.setTimeout(() => {
      setCloudSaveState('saving')
      setCloudSaveError(null)
      setBudgetConflict(false)
      void saveTripBudget({
        tripId,
        expectedRevision: budgetRevision,
        itineraryId: currentItinerary?.id ?? null,
        lines: cloudLines,
      })
        .then((result) => {
          if (!result.ok) {
            setCloudSaveState('unsaved')
            setCloudSaveError(result.error)
            setBudgetConflict(Boolean(result.conflict))
            return
          }
          lastSavedBudgetRef.current = snapshot
          setBudgetRevision(result.value.revision)
          setCloudSaveState('saved')
        })
        .catch(() => {
          setCloudSaveState('unsaved')
          setCloudSaveError('The budget could not be saved. Your current browser copy is still available.')
        })
    }, 500)
    return () => window.clearTimeout(timeout)
  }, [budgetRevision, cloudLines, currentItinerary?.id, needsReconciliation, tripId])

  const serializedBrief = JSON.stringify(brief)
  useEffect(() => {
    if (!tripId) return
    if (lastSavedBriefRef.current === serializedBrief) {
      setBriefSaveState('saved')
      setBriefSaveError(null)
      return
    }
    const timeout = window.setTimeout(() => {
      setBriefSaveError(null)
      const save = async () => {
        setBriefSaveState('saving')
        try {
          const result = await saveTripBrief(
            tripId,
            brief,
            undefined,
            briefRevisionRef.current,
          )
          if (!result.ok) {
            setBriefSaveError(result.error)
            setBriefSaveState('unsaved')
            setBriefConflict(Boolean(result.conflict))
            return
          }
          briefRevisionRef.current = result.value.revision
          lastSavedBriefRef.current = serializedBrief
          setBriefConflict(false)
          setBriefSaveState(
            JSON.stringify(latestBriefRef.current) === serializedBrief
              ? 'saved'
              : 'unsaved',
          )
        } catch {
          setBriefSaveError('The updated travel brief could not be saved.')
          setBriefSaveState('unsaved')
        }
      }
      const request = briefSaveQueueRef.current.then(save, save)
      briefSaveQueueRef.current = request.then(() => undefined, () => undefined)
    }, 500)
    return () => window.clearTimeout(timeout)
  }, [brief, briefRetryToken, serializedBrief, tripId])

  const updateCloudBudget = (
    update: (previous: BudgetLine[] | null) => BudgetLine[] | null,
  ) => {
    setCloudSaveState('unsaved')
    setCloudLines(update)
  }

  const updateBrief = <K extends keyof Brief>(key: K, value: Brief[K]) => {
    setBrief((previous) => ({ ...previous, [key]: value }))
    if (!tripId) return
    setBriefSaveState('unsaved')
    if (key === 'travelers' && typeof value === 'number') {
      updateCloudBudget((previous) =>
        previous
          ? applyBudgetEdits(
              previous.map((line) => ({
                ...line,
                partySize:
                  line.partyLabel === 'travelers'
                    ? value
                    : line.category === 'accommodation' && line.partyLabel === 'rooms'
                      ? Math.ceil(value / 2)
                      : line.partySize,
                transportOptions: line.transportOptions?.map((option) => ({
                  ...option,
                  partySize: option.partyLabel === 'travelers' ? value : option.partySize,
                })),
              })),
              emptyBudgetEdits(),
            )
          : null,
      )
    }
    if (key === 'tier' || key === 'destination' || key === 'days') {
      setNeedsReconciliation(true)
    }
  }

  const baseLines = useMemo(
    () => buildBudgetLines(brief, currentItineraryData),
    [brief, currentItineraryData],
  )
  const lines = useMemo(
    () => (tripId ? cloudLines ?? [] : applyBudgetEdits(baseLines, edits)),
    [baseLines, cloudLines, edits, tripId],
  )
  const days = currentItineraryData?.days.length ?? brief.days
  const estimate = useMemo(
    () => summarizeBudget(lines, brief.travelers, days),
    [brief.travelers, days, lines],
  )
  const destinations = Array.from(
    new Set(
      lines
        .filter((line) => line.category === 'accommodation' && line.destination)
        .map((line) => line.destination as string),
    ),
  )

  const updateLine = (line: BudgetLine, patch: LinePatch) => {
    if (tripId) {
      updateCloudBudget((previous) =>
        previous
          ? applyBudgetEdits(
              previous.map((item) => {
                if (item.id !== line.id) return item
                const override = { ...patch }
                if (patch.selectedOptionId !== undefined) delete override.unitPriceCents
                const updated =
                  applyBudgetEdits([item], {
                    overrides: { [item.id]: override },
                    removedItemIds: [],
                    customItems: [],
                  })[0] ?? item
                return { ...updated, manualModified: true }
              }),
              emptyBudgetEdits(),
            )
          : null,
      )
      return
    }
    if (line.id.startsWith('custom-')) {
      setEdits((previous) => ({
        ...previous,
        customItems: previous.customItems.map((item) =>
          item.id === line.id ? { ...item, ...patch } : item,
        ),
      }))
      return
    }
    setEdits((previous) => {
      const override = { ...previous.overrides[line.id], ...patch }
      if (patch.selectedOptionId !== undefined) delete override.unitPriceCents
      return {
        ...previous,
        overrides: { ...previous.overrides, [line.id]: override },
      }
    })
  }

  const changeCustomCategory = (line: BudgetLine, category: BudgetCategory) => {
    if (tripId) {
      updateCloudBudget((previous) =>
        previous
          ? applyBudgetEdits(
              previous.map((item) =>
                item.id === line.id
                  ? { ...item, category, manualModified: true }
                  : item,
              ),
              emptyBudgetEdits(),
            )
          : null,
      )
      return
    }
    setEdits((previous) => ({
      ...previous,
      customItems: previous.customItems.map((item) =>
        item.id === line.id ? { ...item, category } : item,
      ),
    }))
  }

  const removeLine = (line: BudgetLine) => {
    if (tripId) {
      updateCloudBudget((previous) =>
        previous
          ? applyBudgetEdits(
              previous.filter((item) => item.id !== line.id),
              emptyBudgetEdits(),
            )
          : null,
      )
      return
    }
    if (line.id.startsWith('custom-')) {
      setEdits((previous) => ({
        ...previous,
        customItems: previous.customItems.filter((item) => item.id !== line.id),
      }))
      return
    }
    setEdits((previous) => ({
      ...previous,
      removedItemIds: previous.removedItemIds.includes(line.id)
        ? previous.removedItemIds
        : [...previous.removedItemIds, line.id],
    }))
  }

  const addCustomExpense = () => {
    const id = `custom-${crypto.randomUUID()}`
    const newItem: BudgetLine = {
      id,
      category: 'other',
      description: 'Additional expense',
      destination: null,
      day: null,
      quantity: 1,
      unitLabel: 'item',
      partySize: 1,
      partyLabel: 'trip',
      unitPriceCents: 0,
      currency: 'EUR',
      source: 'Traveler-entered planning value; no supplier quote.',
      status: 'estimated',
      optional: true,
      removable: true,
    }
    if (tripId) {
      updateCloudBudget((previous) =>
        applyBudgetEdits(
          [...(previous ?? []), { ...newItem, manualModified: true }],
          emptyBudgetEdits(),
        ),
      )
      return
    }
    setEdits((previous) => ({
      ...previous,
      customItems: [...previous.customItems, newItem],
    }))
  }

  const requestBudgetInsights = async () => {
    if (!currentItineraryData) return
    setInsightsLoading(true)
    setInsightsError(null)
    try {
      const response = await fetch('/api/budget/assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ brief, itinerary: currentItineraryData }),
      })
      const payload: unknown = await response.json()
      if (!response.ok) {
        setInsightsError(
          'Budget ideas could not be generated just now. Your estimate has not changed.',
        )
        return
      }
      const parsed = budgetInsightsSchema.safeParse(payload)
      if (!parsed.success) {
        setInsightsError(
          'Budget ideas could not be validated. Your estimate has not changed.',
        )
        return
      }
      setInsights(parsed.data)
    } catch {
      setInsightsError(
        'Budget ideas could not be generated just now. Your estimate has not changed.',
      )
    } finally {
      setInsightsLoading(false)
    }
  }

  const keepEdits = () => {
    setSourceItineraryId(currentItinerary?.id ?? null)
    if (tripId) setCloudSaveState('unsaved')
    setNeedsReconciliation(false)
  }

  const recalculate = () => {
    if (tripId) {
      updateCloudBudget(() => buildBudgetLines(brief, currentItineraryData))
      setSourceItineraryId(currentItinerary?.id ?? null)
      setNeedsReconciliation(false)
      return
    }
    setEdits(emptyBudgetEdits())
    setSourceItineraryId(currentItinerary?.id ?? null)
    setNeedsReconciliation(false)
  }

  const destinationTotals = new Map<string, number>()
  for (const line of lines) {
    if (!line.destination || line.destination.includes('→')) continue
    destinationTotals.set(
      line.destination,
      (destinationTotals.get(line.destination) ?? 0) + getLineSubtotalCents(line),
    )
  }

  const numberOfTravelers = (value: number | readonly number[]) =>
    updateBrief('travelers', sliderValue(value))

  return (
    <div className="flex flex-col gap-10 py-12">
      {needsReconciliation && (
        <section
          aria-labelledby="reconcile-heading"
          className="flex flex-col gap-4 border-l-2 border-brass bg-card p-5 md:flex-row md:items-center md:justify-between md:p-6"
        >
          <div className="flex flex-col gap-1">
            <h2 id="reconcile-heading" className="font-serif text-2xl">
              Your trip assumptions have changed
            </h2>
            <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
              Keep the current line edits and custom expenses, or rebuild the estimate from the
              current trip details and service level. Recalculation replaces the current line
              amounts; choose carefully if you have edited prices.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={keepEdits}>
              Keep current amounts
            </Button>
            <Button type="button" onClick={recalculate}>
              Recalculate
            </Button>
          </div>
        </section>
      )}

      <div className="grid gap-12 lg:grid-cols-12">
        <section aria-labelledby="adjust-heading" className="flex flex-col gap-10 lg:col-span-5">
          <h2 id="adjust-heading" className="font-serif text-3xl">
            Adjust the journey
          </h2>
          {briefSaveError && (
            <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-destructive">
              <span>{briefSaveError}</span>
              {briefConflict ? (
                <Button type="button" variant="outline" size="sm" onClick={() => router.refresh()}>
                  Load latest brief
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setBriefRetryToken((current) => current + 1)}
                >
                  Retry save
                </Button>
              )}
            </div>
          )}

          {currentItineraryData ? (
            <div className="flex flex-col gap-2 border-t pt-6">
              <p className="text-sm text-muted-foreground">
                Destinations · {currentItineraryData.days.length} itinerary days
              </p>
              <p className="font-serif text-2xl">{destinations.join(' · ')}</p>
              <p className="text-sm text-muted-foreground">
                Change destinations or duration in your Travel Brief and compose a revised
                itinerary.
              </p>
            </div>
          ) : (
            <>
              <div className="flex flex-col gap-3">
                <p className="text-sm text-muted-foreground">Destination</p>
                <ChoiceCards
                  name="budget-destination"
                  columns={2}
                  options={DESTINATIONS}
                  value={brief.destination}
                  onChange={(value) =>
                    updateBrief('destination', value as Brief['destination'])
                  }
                />
              </div>
              <div className="flex flex-col gap-4">
                <div className="flex items-baseline justify-between">
                  <span id="budget-days" className="text-sm text-muted-foreground">
                    Days
                  </span>
                  <span className="font-serif text-3xl">{brief.days}</span>
                </div>
                <Slider
                  aria-labelledby="budget-days"
                  min={3}
                  max={21}
                  step={1}
                  value={[brief.days]}
                  onValueChange={(value) => updateBrief('days', sliderValue(value))}
                />
              </div>
            </>
          )}

          <div className="flex flex-col gap-3">
            <p className="text-sm text-muted-foreground">Level of service</p>
            <ChoiceCards
              name="budget-tier"
              columns={2}
              options={TIERS}
              value={brief.tier}
              onChange={(value) => updateBrief('tier', value as Brief['tier'])}
            />
          </div>

          <div className="flex flex-col gap-3">
            <p className="text-sm text-muted-foreground">Month</p>
            <ChipGroup
              name="budget-month"
              type="radio"
              options={MONTHS}
              selected={[brief.month]}
              onToggle={(value) => updateBrief('month', value as Brief['month'])}
            />
          </div>
          <p className="-mt-7 text-xs leading-relaxed text-muted-foreground">
            The month is included in your trip brief. These configurable baseline allowances do
            not apply a seasonal rate adjustment.
          </p>

          <div className="flex flex-col gap-4">
            <div className="flex items-baseline justify-between">
              <span id="budget-travelers" className="text-sm text-muted-foreground">
                Travelers
              </span>
              <span className="font-serif text-3xl">{brief.travelers}</span>
            </div>
            <Slider
              aria-labelledby="budget-travelers"
              min={1}
              max={12}
              step={1}
              value={[brief.travelers]}
              onValueChange={numberOfTravelers}
            />
          </div>

          {itineraryRecord && !currentItineraryData && (
            <p className="border-t pt-5 text-sm leading-relaxed text-muted-foreground">
              The saved itinerary does not match these trip details. This is a provisional estimate;
              compose an updated itinerary to restore destination-specific costs.
            </p>
          )}
          {!currentItineraryData && (
            <p className="border-t pt-5 text-sm leading-relaxed text-muted-foreground">
              No matching itinerary is saved in this tab yet. This provisional estimate uses only
              configurable trip allowances.
            </p>
          )}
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
              Indicative planning estimate
            </h2>
            <p className="font-serif text-6xl leading-none md:text-7xl" aria-live="polite">
              {formatEuro(estimate.totalCents)}
            </p>
            <p className="text-muted-foreground">
              {formatEuro(estimate.perPersonCents)} per person ·{' '}
              {formatEuro(estimate.perDayCents)} average per day
            </p>
            <p className="text-sm text-muted-foreground">
              {brief.travelers} traveler{brief.travelers === 1 ? '' : 's'} · {days} days ·{' '}
              {Math.max(days - 1, 0)} estimated nights
            </p>
            {tripId && (
              <p className="text-xs text-muted-foreground" role="status">
                {cloudSaveState === 'saving'
                  ? 'Saving changes to this trip…'
                  : cloudSaveState === 'saved'
                    ? 'Changes saved to this trip'
                    : 'Changes not yet saved'}
              </p>
            )}
            {cloudSaveError && (
              <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-destructive">
                <span>{cloudSaveError}</span>
                {budgetConflict ? (
                  <Button type="button" variant="outline" size="sm" onClick={() => router.refresh()}>
                    Load latest budget
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => updateCloudBudget((previous) => previous ? [...previous] : [])}
                  >
                    Retry save
                  </Button>
                )}
              </div>
            )}
          </div>

          <ul className="flex flex-col gap-4 border-t pt-5">
            {BUDGET_CATEGORIES.map((category) => {
              const amount = estimate.categoryTotals[category]
              const share =
                estimate.totalCents > 0
                  ? Math.round((amount / estimate.totalCents) * 100)
                  : 0
              return (
                <li key={category} className="flex flex-col gap-2">
                  <div className="flex items-baseline justify-between gap-4">
                    <span className="font-medium">{BUDGET_CATEGORY_LABELS[category]}</span>
                    <span className="font-serif text-xl tabular-nums">{formatEuro(amount)}</span>
                  </div>
                  <Progress
                    value={share}
                    aria-label={`${BUDGET_CATEGORY_LABELS[category]}: ${share}% of total`}
                  />
                </li>
              )
            })}
          </ul>

          <div className="border-t pt-5">
            <h3 className="mb-3 text-xs uppercase tracking-[0.25em] text-muted-foreground">
              By destination
            </h3>
            {destinationTotals.size > 0 ? (
              <ul className="flex flex-col gap-2">
                {Array.from(destinationTotals.entries()).map(([destination, amount]) => (
                  <li
                    key={destination}
                    className="flex justify-between gap-4 text-sm"
                  >
                    <span>{destination}</span>
                    <span className="tabular-nums">{formatEuro(amount)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">
                Destination totals will appear when an itinerary is available.
              </p>
            )}
          </div>

          <p className="border-t pt-5 text-sm leading-relaxed text-muted-foreground">
            All figures are configurable planning assumptions in EUR, not live supplier prices,
            negotiated partner rates, quotes or confirmed bookings. Availability and actual prices
            must be confirmed. Concierge service is not included unless you add it as an expense.
            {tripId
              ? ' Your edits are saved with this trip and protected by account-level access controls.'
              : ' Edits remain in this browser tab’s session storage; they are not synced to an account or another device and may be cleared when the tab closes.'}
          </p>
          <div className="flex flex-col gap-3 border-t pt-6 sm:flex-row">
            <Button
              type="button"
              className="h-11 rounded-sm px-5"
              disabled={Boolean(tripId && (cloudSaveState !== 'saved' || briefSaveState !== 'saved'))}
              onClick={() => router.push(`/itinerary?${query}`)}
            >
              {currentItineraryData ? 'See the itinerary' : 'Compose itinerary'}
              <ArrowRight aria-hidden="true" />
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-11 rounded-sm px-5"
              disabled={Boolean(tripId && (cloudSaveState !== 'saved' || briefSaveState !== 'saved'))}
              onClick={() => router.push(`/chat?${query}`)}
            >
              Discuss with concierge
            </Button>
          </div>
        </section>
      </div>

      {currentItineraryData && (
        <section
          aria-labelledby="insights-heading"
          className="flex flex-col gap-5 rounded-sm border bg-card p-6 md:p-8"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-col gap-1">
              <h2 id="insights-heading" className="font-serif text-2xl">
                Concierge budget notes
              </h2>
              <p className="text-sm text-muted-foreground">
                Qualitative activity classifications and lower-cost ideas. They never alter totals.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              disabled={insightsLoading}
              onClick={requestBudgetInsights}
            >
              {insightsLoading ? (
                <Loader2 className="animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles aria-hidden="true" />
              )}
              {insightsLoading ? 'Reviewing the itinerary…' : 'Ask concierge for ideas'}
            </Button>
          </div>

          {insightsError && (
            <p role="alert" className="text-sm text-destructive">
              {insightsError}
            </p>
          )}

          {insights && (
            <div className="grid gap-8 border-t pt-6 md:grid-cols-2">
              <div className="flex flex-col gap-4">
                <h3 className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
                  Possible expenses and alternatives
                </h3>
                <ul className="flex flex-col gap-4">
                  {insights.activitySuggestions.map((suggestion, index) => (
                    <li key={`${suggestion.day}-${suggestion.period}-${index}`} className="border-t pt-3">
                      <p className="text-xs uppercase tracking-[0.15em] text-muted-foreground">
                        Day {suggestion.day} · {suggestion.period} ·{' '}
                        {BUDGET_CATEGORY_LABELS[suggestion.category]}
                      </p>
                      <p className="mt-1 text-sm">{suggestion.possibleExpense}</p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        Alternative: {suggestion.lowerCostAlternative}
                      </p>
                    </li>
                  ))}
                </ul>
                {insights.otherPotentialExpenses.length > 0 && (
                  <ul className="flex list-disc flex-col gap-2 pl-5 text-sm text-muted-foreground">
                    {insights.otherPotentialExpenses.map((expense, index) => (
                      <li key={index}>{expense}</li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="flex flex-col gap-4">
                <h3 className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
                  Service-level differences
                </h3>
                {(
                  [
                    ['Essential', insights.serviceLevels.essential],
                    ['Refined', insights.serviceLevels.refined],
                    ['Grand', insights.serviceLevels.grand],
                  ] as const
                ).map(([level, description]) => (
                  <div key={level} className="border-t pt-3">
                    <p className="font-serif text-xl">{level}</p>
                    <p className="text-sm leading-relaxed text-muted-foreground">{description}</p>
                  </div>
                ))}
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground md:col-span-2">
                AI-generated planning guidance only. It contains no verified prices or
                availability and does not change the deterministic budget total.
              </p>
            </div>
          )}
        </section>
      )}

      {storageError && (
        <p role="alert" className="text-sm text-destructive">
          {storageError} Your changes are active on this page but may not survive navigation.
        </p>
      )}

      <section aria-labelledby="detail-heading" className="flex flex-col gap-8">
        <div className="flex flex-col gap-4 border-t pt-8 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-col gap-2">
            <h2 id="detail-heading" className="font-serif text-3xl">
              Budget detail
            </h2>
            <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
              Every subtotal is quantity × party size × unit price, rounded to the nearest cent.
              Change an amount, quantity or transport option to update the total immediately.
            </p>
          </div>
          <Button type="button" variant="outline" onClick={addCustomExpense}>
            <Plus aria-hidden="true" />
            Add expense
          </Button>
        </div>

        {BUDGET_CATEGORIES.map((category) => {
          const categoryLines = lines.filter((line) => line.category === category)
          return (
            <section
              key={category}
              aria-labelledby={`category-${category}`}
              className="flex flex-col"
            >
              <div className="flex items-baseline justify-between gap-4">
                <h3 id={`category-${category}`} className="font-serif text-2xl">
                  {BUDGET_CATEGORY_LABELS[category]}
                </h3>
                <span className="tabular-nums text-muted-foreground">
                  {formatEuro(estimate.categoryTotals[category])}
                </span>
              </div>
              {categoryLines.length > 0 ? (
                <ul className="flex flex-col">
                  {categoryLines.map((line) => (
                    <BudgetLineEditor
                      key={line.id}
                      line={line}
                      onChange={(patch) => updateLine(line, patch)}
                      onCategoryChange={(next) => changeCustomCategory(line, next)}
                      onRemove={() => removeLine(line)}
                    />
                  ))}
                </ul>
              ) : (
                <p className="border-t py-5 text-sm text-muted-foreground">
                  No items in this category.
                </p>
              )}
            </section>
          )
        })}
      </section>
    </div>
  )
}
