import { redirect } from 'next/navigation'
import { signOut } from '@/app/auth/actions'
import { AuthShell } from '@/components/auth/auth-form'
import { Button } from '@/components/ui/button'
import { getCurrentUser } from '@/lib/supabase/server'

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; message?: string }>
}) {
  const { client, user, error } = await getCurrentUser()
  if (!client) {
    return (
      <AuthShell eyebrow="Account" title="Account storage is not configured">
        <p className="text-sm leading-relaxed text-muted-foreground">
          You can keep planning in this browser. Add the Supabase settings from .env.example to enable accounts.
        </p>
      </AuthShell>
    )
  }
  if (error || !user) redirect('/login')

  const params = await searchParams
  const { data: profile, error: profileError } = await client
    .from('profiles')
    .select('full_name,email')
    .eq('id', user.id)
    .maybeSingle()

  return (
    <AuthShell eyebrow="Account" title="Your account">
      {profileError && (
        <p role="alert" className="mb-5 text-sm text-destructive">
          Account details could not be loaded. Please refresh to try again.
        </p>
      )}
      {params.error === 'signout' && (
        <p role="alert" className="mb-5 text-sm text-destructive">
          We could not end the session. Please try again.
        </p>
      )}
      {params.message === 'password-updated' && (
        <p className="mb-5 text-sm">Your password has been updated.</p>
      )}
      <dl className="grid gap-4 text-sm">
        <div>
          <dt className="text-muted-foreground">Name</dt>
          <dd className="mt-1">{profile?.full_name ?? 'Not provided'}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Email</dt>
          <dd className="mt-1">{profile?.email ?? user.email}</dd>
        </div>
      </dl>
      <form action={signOut} className="mt-8">
        <Button type="submit" variant="outline" className="rounded-sm">Sign out</Button>
      </form>
    </AuthShell>
  )
}
