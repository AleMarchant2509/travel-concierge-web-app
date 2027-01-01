'use server'

import { redirect } from 'next/navigation'
import { createSupabaseServerClient } from '@/lib/supabase/server'

function getSiteUrl() {
  const configuredUrl = process.env.NEXT_PUBLIC_SITE_URL
  if (configuredUrl) return configuredUrl.replace(/\/+$/, '')
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`
  return 'http://localhost:3000'
}

function field(formData: FormData, name: string) {
  const value = formData.get(name)
  return typeof value === 'string' ? value.trim() : ''
}

export async function signIn(formData: FormData) {
  const client = await createSupabaseServerClient()
  if (!client) redirect('/login?error=configuration')

  const email = field(formData, 'email')
  const password = String(formData.get('password') ?? '')
  if (!email || !password) redirect('/login?error=credentials')

  const { error } = await client.auth.signInWithPassword({ email, password })
  if (error) redirect('/login?error=credentials')
  redirect('/trips')
}

export async function signUp(formData: FormData) {
  const client = await createSupabaseServerClient()
  if (!client) redirect('/signup?error=configuration')

  const fullName = field(formData, 'fullName')
  const email = field(formData, 'email')
  const password = String(formData.get('password') ?? '')
  if (!fullName || !email || password.length < 10) {
    redirect('/signup?error=invalid')
  }

  const { data, error } = await client.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: fullName },
      emailRedirectTo: `${getSiteUrl()}/auth/callback?next=/trips`,
    },
  })
  if (error) redirect('/signup?error=signup')
  if (!data.session) redirect('/login?message=check-email')
  redirect('/trips')
}

export async function requestPasswordReset(formData: FormData) {
  const client = await createSupabaseServerClient()
  if (!client) redirect('/login?error=configuration')

  const email = field(formData, 'email')
  if (!email) redirect('/forgot-password?error=invalid')
  const { error } = await client.auth.resetPasswordForEmail(email, {
    redirectTo: `${getSiteUrl()}/auth/callback?next=/update-password`,
  })
  if (error) redirect('/forgot-password?error=reset')
  redirect('/forgot-password?message=sent')
}

export async function updatePassword(formData: FormData) {
  const client = await createSupabaseServerClient()
  if (!client) redirect('/login?error=configuration')

  const password = String(formData.get('password') ?? '')
  if (password.length < 10) redirect('/update-password?error=invalid')
  const { error } = await client.auth.updateUser({ password })
  if (error) redirect('/update-password?error=update')
  redirect('/account?message=password-updated')
}

export async function signOut() {
  const client = await createSupabaseServerClient()
  if (client) {
    const { error } = await client.auth.signOut()
    if (error) redirect('/account?error=signout')
  }
  redirect('/login')
}
