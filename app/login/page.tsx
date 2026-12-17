import { signIn } from '@/app/auth/actions'
import {
  AuthFooter,
  AuthForm,
  AuthInput,
  AuthLink,
  AuthNotice,
  AuthShell,
} from '@/components/auth/auth-form'

const errors: Record<string, string> = {
  configuration: 'Account storage is not configured yet. You can continue planning in this browser.',
  credentials: 'Those sign-in details could not be verified. Please try again.',
  'auth-callback': 'We could not verify that link. Request a new email and try again.',
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; message?: string }>
}) {
  const params = await searchParams
  return (
    <AuthShell eyebrow="Your journeys" title="Welcome back">
      {params.error && <AuthNotice>{errors[params.error] ?? 'Please try again.'}</AuthNotice>}
      {params.message === 'check-email' && (
        <p className="mb-5 text-sm leading-relaxed">Check your inbox to confirm your email before signing in.</p>
      )}
      {params.message === 'trip-signin' && (
        <p className="mb-5 text-sm leading-relaxed">Sign in, then open the saved trip from My trips.</p>
      )}
      <AuthForm action={signIn} submitLabel="Sign in">
        <AuthInput label="Email" name="email" type="email" autoComplete="email" />
        <AuthInput label="Password" name="password" type="password" autoComplete="current-password" />
      </AuthForm>
      <AuthFooter><AuthLink href="/forgot-password">Forgot your password?</AuthLink></AuthFooter>
      <AuthFooter>New to Thalassa? <AuthLink href="/signup">Create an account</AuthLink></AuthFooter>
    </AuthShell>
  )
}
