import { NextResponse, type NextRequest } from 'next/server'
import { createSupabaseServerClient } from '@/lib/supabase/server'

function safePath(value: string | null) {
  return value?.startsWith('/') && !value.startsWith('//') && !value.includes('\\')
    ? value
    : '/trips'
}

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get('code')
  const next = safePath(request.nextUrl.searchParams.get('next'))
  const client = await createSupabaseServerClient()
  if (!client || !code) {
    return NextResponse.redirect(new URL('/login?error=auth-callback', request.url))
  }

  const { error } = await client.auth.exchangeCodeForSession(code)
  if (error) {
    return NextResponse.redirect(new URL('/login?error=auth-callback', request.url))
  }
  return NextResponse.redirect(new URL(next, request.url))
}
