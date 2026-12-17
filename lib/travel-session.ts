import { z } from 'zod'
import {
  BUDGET_CATEGORIES,
  MAX_LINE_COUNT,
  MAX_UNIT_PRICE_CENTS,
  type BudgetEdits,
  type BudgetLineOverride,
  type BudgetCategory,
} from './budget'
import { briefSchema, type Brief } from './brief'
import { itinerarySchema, type Itinerary } from './itinerary-schema'

const ITINERARY_STORAGE_KEY = 'thalassa:itinerary:v1'
const BUDGET_STORAGE_KEY = 'thalassa:budget:v1'
const CHAT_STORAGE_KEY = 'thalassa:chat:v1:'

const transportOptionSchema = z.object({
  id: z.string(),
  label: z.string(),
  unitPriceCents: z.number().int().min(0).max(MAX_UNIT_PRICE_CENTS),
  partySize: z.number().int().min(0).max(MAX_LINE_COUNT),
  partyLabel: z.string(),
  unitLabel: z.string(),
})

const budgetLineSchema = z.object({
  id: z.string(),
  category: z.enum(BUDGET_CATEGORIES),
  description: z.string(),
  destination: z.string().nullable(),
  day: z.number().int().min(1).max(MAX_LINE_COUNT).nullable(),
  quantity: z.number().int().min(0).max(MAX_LINE_COUNT),
  unitLabel: z.string(),
  partySize: z.number().int().min(0).max(MAX_LINE_COUNT),
  partyLabel: z.string(),
  unitPriceCents: z.number().int().min(0).max(MAX_UNIT_PRICE_CENTS),
  currency: z.literal('EUR'),
  source: z.string(),
  status: z.enum(['estimated', 'quoted', 'confirmed']),
  optional: z.boolean(),
  removable: z.boolean(),
  transportOptions: z.array(transportOptionSchema).optional(),
  selectedOptionId: z.string().optional(),
})

const budgetLineOverrideSchema: z.ZodType<BudgetLineOverride> = z.object({
  description: z.string().optional(),
  quantity: z.number().int().min(0).max(MAX_LINE_COUNT).optional(),
  partySize: z.number().int().min(0).max(MAX_LINE_COUNT).optional(),
  unitPriceCents: z.number().int().min(0).max(MAX_UNIT_PRICE_CENTS).optional(),
  selectedOptionId: z.string().optional(),
})

export const budgetEditsSchema: z.ZodType<BudgetEdits> = z.object({
  overrides: z.record(z.string(), budgetLineOverrideSchema),
  removedItemIds: z.array(z.string()),
  customItems: z.array(budgetLineSchema),
})

const storedChatMessageSchema = z.object({
  id: z.string().min(1).max(200),
  role: z.enum(['user', 'assistant']),
  content: z.string().max(12000),
})

const storedItinerarySchema = z.object({
  id: z.string().min(1),
  tripKey: z.string().min(1),
  brief: briefSchema,
  itinerary: itinerarySchema,
  savedAt: z.string().datetime(),
})

const storedBudgetDraftSchema = z.object({
  tripKey: z.string().min(1),
  sourceItineraryId: z.string().nullable(),
  edits: budgetEditsSchema,
})

export type StoredItinerary = z.infer<typeof storedItinerarySchema>
export type StoredBudgetDraft = z.infer<typeof storedBudgetDraftSchema>
export type StoredChatMessage = z.infer<typeof storedChatMessageSchema>

export type StorageResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: string }

export function travelPlanKey(brief: Brief) {
  const identity = JSON.stringify({
    destination: brief.destination,
    days: brief.days,
    month: brief.month,
    styles: brief.styles,
    notes: brief.notes.trim(),
  })
  let first = 2166136261
  let second = 5381
  for (let index = 0; index < identity.length; index += 1) {
    const code = identity.charCodeAt(index)
    first = Math.imul(first ^ code, 16777619) >>> 0
    second = (Math.imul(second, 33) ^ code) >>> 0
  }
  return `plan-${first.toString(36)}-${second.toString(36)}`
}

function readStored<T>(
  key: string,
  schema: z.ZodType<T>,
  label: string,
): StorageResult<T | null> {
  try {
    const raw = window.sessionStorage.getItem(key)
    if (raw === null) return { ok: true, value: null }
    const parsed: unknown = JSON.parse(raw)
    const result = schema.safeParse(parsed)
    if (!result.success) {
      return { ok: false, error: `Saved ${label} is invalid and could not be restored.` }
    }
    return { ok: true, value: result.data }
  } catch {
    return { ok: false, error: `Saved ${label} could not be read in this browser session.` }
  }
}

function writeStored<T>(key: string, value: T, schema: z.ZodType<T>, label: string) {
  const parsed = schema.safeParse(value)
  if (!parsed.success) {
    return { ok: false as const, error: `${label} could not be saved because its data is invalid.` }
  }
  try {
    window.sessionStorage.setItem(key, JSON.stringify(parsed.data))
    return { ok: true as const, value: true }
  } catch {
    return { ok: false as const, error: `${label} could not be saved in this browser session.` }
  }
}

export function readStoredItinerary() {
  return readStored(ITINERARY_STORAGE_KEY, storedItinerarySchema, 'itinerary')
}

export function saveStoredItinerary(record: StoredItinerary) {
  return writeStored(ITINERARY_STORAGE_KEY, record, storedItinerarySchema, 'Itinerary')
}

export function readStoredBudgetDraft() {
  return readStored(BUDGET_STORAGE_KEY, storedBudgetDraftSchema, 'budget edits')
}

export function saveStoredBudgetDraft(draft: StoredBudgetDraft) {
  return writeStored(BUDGET_STORAGE_KEY, draft, storedBudgetDraftSchema, 'Budget edits')
}

export function readStoredChatMessages(brief: Brief) {
  return readStored(
    `${CHAT_STORAGE_KEY}${travelPlanKey(brief)}`,
    z.array(storedChatMessageSchema).max(200),
    'concierge conversation',
  )
}

export function saveStoredChatMessages(brief: Brief, messages: StoredChatMessage[]) {
  return writeStored(
    `${CHAT_STORAGE_KEY}${travelPlanKey(brief)}`,
    messages,
    z.array(storedChatMessageSchema).max(200),
    'Concierge conversation',
  )
}

export function isBudgetCategory(value: string): value is BudgetCategory {
  return BUDGET_CATEGORIES.some((category) => category === value)
}

export type { BudgetEdits }
export type { Itinerary }
