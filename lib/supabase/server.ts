import 'server-only'

import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import type { SupabaseClient, User } from '@supabase/supabase-js'
import { getSupabaseConfig } from './config'
import type { Database } from './database.types'

export async function createSupabaseServerClient(): Promise<SupabaseClient<Database> | null> {
  const config = getSupabaseConfig()
  if (!config) return null

  const cookieStore = await cookies()
  return createServerClient<Database>(config.url, config.key, {
    cookies: {
      getAll() {
        return cookieStore.getAll()
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options)
          })
        } catch {
          // Server components cannot write cookies; proxy.ts refreshes the session.
        }
      },
    },
  })
}

export async function getCurrentUser(): Promise<{
  client: SupabaseClient<Database> | null
  user: User | null
  error: string | null
}> {
  const client = await createSupabaseServerClient()
  if (!client) return { client: null, user: null, error: null }

  const { data, error } = await client.auth.getUser()
  return {
    client,
    user: data.user,
    error: error?.message ?? null,
  }
}
