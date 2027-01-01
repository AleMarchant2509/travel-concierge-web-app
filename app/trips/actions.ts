'use server'

import { z } from 'zod'
import { briefSchema } from '@/lib/brief'
import { BUDGET_CATEGORIES, type BudgetLine } from '@/lib/budget'
import { buildBudgetLines, applyBudgetEdits } from '@/lib/budget'
import { itinerarySchema } from '@/lib/itinerary-schema'
import {
  budgetEditsSchema,
  travelPlanKey,
  type StoredChatMessage,
} from '@/lib/travel-session'
import { getCurrentUser } from '@/lib/supabase/server'
import type { Json } from '@/lib/supabase/database.types'

const uuidSchema = z.string().uuid()
const budgetLineSchema = z.object({
  id: z.string().min(1).max(200),
  category: z.enum(BUDGET_CATEGORIES),
  description: z.string().min(1).max(240),
  destination: z.string().max(200).nullable(),
  day: z.number().int().min(1).max(1000).nullable(),
  quantity: z.number().int().min(0).max(1000),
  unitLabel: z.string().min(1).max(80),
  partySize: z.number().int().min(0).max(1000),
  partyLabel: z.string().min(1).max(80),
  unitPriceCents: z.number().int().min(0).max(10_000_000),
  currency: z.literal('EUR'),
  source: z.string().min(1).max(1000),
  status: z.enum(['estimated', 'quoted', 'confirmed']),
  optional: z.boolean(),
  removable: z.boolean(),
  transportOptions: z.array(z.object({
    id: z.string().max(100),
    label: z.string().max(120),
    unitPriceCents: z.number().int().min(0).max(10_000_000),
    partySize: z.number().int().min(0).max(1000),
    partyLabel: z.string().max(80),
    unitLabel: z.string().max(80),
  })).max(10).optional(),
  selectedOptionId: z.string().max(100).optional(),
})

const chatMessageSchema = z.object({
  id: z.string().min(1).max(200),
  role: z.enum(['user', 'assistant']),
  content: z.string().max(12000),
})

type ActionResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: string; conflict?: boolean }

async function authenticatedClient() {
  const { client, user, error } = await getCurrentUser()
  if (!client) return { ok: false as const, error: 'Supabase is not configured.' }
  if (error || !user) return { ok: false as const, error: 'Sign in to save this trip.' }
  return { ok: true as const, client, user }
}

function serializeBudgetLine(
  line: BudgetLine,
  itineraryId: string | null,
  removed = false,
): Json {
  return {
    itinerary_id: itineraryId,
    line_key: line.id,
    category: line.category,
    description: line.description,
    destination: line.destination,
    day: line.day,
    quantity: line.quantity,
    unit_label: line.unitLabel,
    party_size: line.partySize,
    party_label: line.partyLabel,
    unit_price: (line.unitPriceCents / 100).toFixed(2),
    currency: line.currency,
    source: line.source,
    price_status: line.status,
    is_optional: line.optional,
    is_removable: line.removable,
    is_custom: line.id.startsWith('custom-'),
    is_removed: removed,
    manual_modified: line.manualModified ?? false,
    transport_options: line.transportOptions ?? [],
    selected_option_id: line.selectedOptionId ?? null,
  }
}

export async function createTrip(input: {
  name: string
  brief: unknown
}): Promise<ActionResult<{ tripId: string }>> {
  const auth = await authenticatedClient()
  if (!auth.ok) return auth
  const name = z.string().trim().min(1).max(100).safeParse(input.name)
  const brief = briefSchema.safeParse(input.brief)
  if (!name.success || !brief.success) {
    return { ok: false, error: 'Enter a trip name and complete travel brief.' }
  }

  const { data, error } = await auth.client.rpc('create_trip_with_brief', {
    p_name: name.data,
    p_brief: brief.data,
  })
  if (error || !data) return { ok: false, error: 'The trip could not be created.' }
  return { ok: true, value: { tripId: data } }
}

export async function saveTripBrief(
  tripIdValue: string,
  briefValue: unknown,
  name?: string,
  expectedRevision = 1,
): Promise<ActionResult<{ revision: number }>> {
  const auth = await authenticatedClient()
  if (!auth.ok) return auth
  const tripId = uuidSchema.safeParse(tripIdValue)
  const brief = briefSchema.safeParse(briefValue)
  const revision = z.number().int().min(1).max(Number.MAX_SAFE_INTEGER).safeParse(expectedRevision)
  const validName = name === undefined ? null : z.string().trim().max(100).safeParse(name)
  if (
    !tripId.success ||
    !brief.success ||
    !revision.success ||
    (validName !== null && !validName.success)
  ) {
    return { ok: false, error: 'The travel brief is invalid.' }
  }

  const { data, error } = await auth.client.rpc('save_trip_brief', {
    p_trip_id: tripId.data,
    p_name: validName?.success ? validName.data || null : null,
    p_brief: brief.data,
    p_expected_revision: revision.data,
  })
  if (error) {
    const conflict = error.code === '40001'
    return {
      ok: false,
      conflict,
      error: conflict
        ? 'The travel brief changed in another session. Refresh before saving again.'
        : 'The travel brief could not be saved.',
    }
  }
  if (data === null) return { ok: false, error: 'The travel brief could not be saved.' }
  return { ok: true, value: { revision: data } }
}

export async function saveTripItinerary(input: {
  tripId: string
  expectedVersion: number
  itinerary: unknown
}): Promise<ActionResult<{ itineraryId: string; version: number }>> {
  const auth = await authenticatedClient()
  if (!auth.ok) return auth
  const tripId = uuidSchema.safeParse(input.tripId)
  const version = z.number().int().min(0).max(10000).safeParse(input.expectedVersion)
  const itinerary = itinerarySchema.safeParse(input.itinerary)
  if (!tripId.success || !version.success || !itinerary.success) {
    return { ok: false, error: 'The itinerary data is invalid.' }
  }

  const { data, error } = await auth.client.rpc('save_trip_itinerary', {
    p_trip_id: tripId.data,
    p_expected_version: version.data,
    p_title: itinerary.data.title,
    p_summary: itinerary.data.summary,
    p_content: itinerary.data,
  })
  if (error) {
    const conflict = error.code === '40001'
    return {
      ok: false,
      conflict,
      error: conflict
        ? 'This itinerary changed in another session. Refresh before saving again.'
        : 'The itinerary could not be saved.',
    }
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return { ok: false, error: 'The itinerary save returned an invalid response.' }
  }
  const result = z.object({
    id: uuidSchema,
    version: z.number().int().positive(),
  }).safeParse(data)
  if (!result.success) {
    return { ok: false, error: 'The itinerary save returned an invalid response.' }
  }
  return {
    ok: true,
    value: { itineraryId: result.data.id, version: result.data.version },
  }
}

export async function saveTripBudget(input: {
  tripId: string
  expectedRevision: number
  itineraryId: string | null
  lines: unknown
}): Promise<ActionResult<{ revision: number }>> {
  const auth = await authenticatedClient()
  if (!auth.ok) return auth
  const tripId = uuidSchema.safeParse(input.tripId)
  const revision = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER).safeParse(input.expectedRevision)
  const itineraryId = input.itineraryId === null
    ? { success: true as const, data: null }
    : uuidSchema.safeParse(input.itineraryId)
  const lines = z.array(budgetLineSchema).max(250).safeParse(input.lines)
  if (!tripId.success || !revision.success || !itineraryId.success || !lines.success) {
    return { ok: false, error: 'The budget data is invalid.' }
  }

  const lineData = lines.data.map((line) => serializeBudgetLine(
    line,
    itineraryId.data,
  ))
  const { data, error } = await auth.client.rpc('save_trip_budget', {
    p_trip_id: tripId.data,
    p_expected_revision: revision.data,
    p_items: lineData,
    p_active_keys: lines.data.map((line) => line.id),
  })
  if (error || data === null) {
    const conflict = error?.code === '40001'
    return {
      ok: false,
      conflict,
      error: conflict
        ? 'The budget changed in another session. Refresh to load the latest version.'
        : 'The budget could not be saved.',
    }
  }
  return { ok: true, value: { revision: data } }
}

export async function saveConciergeMessages(
  tripIdValue: string,
  messagesValue: unknown,
): Promise<ActionResult<{ count: number }>> {
  const auth = await authenticatedClient()
  if (!auth.ok) return auth
  const tripId = uuidSchema.safeParse(tripIdValue)
  const messages = z.array(chatMessageSchema).max(200).safeParse(messagesValue)
  if (
    !tripId.success ||
    !messages.success ||
    JSON.stringify(messages.data ?? []).length > 250_000
  ) {
    return { ok: false, error: 'The conversation could not be saved because its data is invalid.' }
  }

  const rows = messages.data.map((message, sequence) => ({
    trip_id: tripId.data,
    message_id: message.id,
    sequence,
    role: message.role,
    content: message.content,
  }))
  if (rows.length === 0) return { ok: true, value: { count: 0 } }

  const { error } = await auth.client
    .from('concierge_messages')
    .upsert(rows, { onConflict: 'trip_id,message_id' })
  if (error) return { ok: false, error: 'The conversation could not be saved. Please retry.' }
  return { ok: true, value: { count: rows.length } }
}

export async function renameTrip(
  tripIdValue: string,
  nameValue: string,
): Promise<ActionResult<null>> {
  const auth = await authenticatedClient()
  if (!auth.ok) return auth
  const tripId = uuidSchema.safeParse(tripIdValue)
  const name = z.string().trim().min(1).max(100).safeParse(nameValue)
  if (!tripId.success || !name.success) {
    return { ok: false, error: 'Trip names must be between 1 and 100 characters.' }
  }
  const { data, error } = await auth.client
    .from('trips')
    .update({ name: name.data })
    .eq('id', tripId.data)
    .select('id')
    .maybeSingle()
  if (error || !data) return { ok: false, error: 'The trip could not be renamed.' }
  return { ok: true, value: null }
}

export async function duplicateTrip(tripIdValue: string): Promise<ActionResult<{ tripId: string }>> {
  const auth = await authenticatedClient()
  if (!auth.ok) return auth
  const tripId = uuidSchema.safeParse(tripIdValue)
  if (!tripId.success) return { ok: false, error: 'The trip could not be duplicated.' }

  const { data, error } = await auth.client.rpc('duplicate_trip', { p_trip_id: tripId.data })
  if (error || !data) return { ok: false, error: 'The trip could not be duplicated.' }
  return { ok: true, value: { tripId: data } }
}

export async function deleteTrip(tripIdValue: string): Promise<ActionResult<null>> {
  const auth = await authenticatedClient()
  if (!auth.ok) return auth
  const tripId = uuidSchema.safeParse(tripIdValue)
  if (!tripId.success) return { ok: false, error: 'The trip could not be deleted.' }

  const { data, error } = await auth.client
    .from('trips')
    .delete()
    .eq('id', tripId.data)
    .select('id')
    .maybeSingle()
  if (error || !data) return { ok: false, error: 'The trip could not be deleted.' }
  return { ok: true, value: null }
}

export async function importLocalTrip(input: {
  name: string
  brief: unknown
  itinerary: unknown
  edits: unknown
  messages: unknown
}): Promise<ActionResult<{ tripId: string; imported: boolean }>> {
  const auth = await authenticatedClient()
  if (!auth.ok) return auth
  const name = z.string().trim().min(1).max(100).safeParse(input.name)
  const brief = briefSchema.safeParse(input.brief)
  const itinerary = itinerarySchema.safeParse(input.itinerary)
  const edits = budgetEditsSchema.safeParse(input.edits)
  const messages = z.array(chatMessageSchema).max(200).safeParse(input.messages)
  if (
    !name.success ||
    !brief.success ||
    !itinerary.success ||
    !edits.success ||
    !messages.success ||
    JSON.stringify(messages.data ?? []).length > 250_000
  ) {
    return { ok: false, error: 'The local trip is incomplete or invalid and was not imported.' }
  }

  const budgetLines = applyBudgetEdits(
    buildBudgetLines(brief.data, itinerary.data),
    edits.data,
  )
  const manuallyEditedIds = new Set([
    ...Object.keys(edits.data.overrides),
    ...edits.data.customItems.map((line) => line.id),
  ])
  const payload = budgetLines.map((line) =>
    serializeBudgetLine(
      manuallyEditedIds.has(line.id) ? { ...line, manualModified: true } : line,
      null,
    ),
  )
  const savedMessages: StoredChatMessage[] = messages.data
  const { data, error } = await auth.client.rpc('import_local_trip', {
    p_import_key: `local:${travelPlanKey(brief.data)}`,
    p_name: name.data,
    p_brief: brief.data,
    p_itinerary: itinerary.data,
    p_budget_items: payload,
    p_messages: savedMessages.map((message, sequence) => ({
      message_id: message.id,
      sequence,
      role: message.role,
      content: message.content,
    })),
  })
  if (error || !data || typeof data !== 'object' || Array.isArray(data)) {
    return { ok: false, error: 'The local trip could not be imported. Your browser copy is unchanged.' }
  }
  const result = data as { trip_id?: unknown; imported?: unknown }
  if (typeof result.trip_id !== 'string' || typeof result.imported !== 'boolean') {
    return { ok: false, error: 'The import returned an invalid response.' }
  }
  return {
    ok: true,
    value: { tripId: result.trip_id, imported: result.imported },
  }
}
