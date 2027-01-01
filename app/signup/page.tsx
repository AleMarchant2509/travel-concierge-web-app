import { signUp } from '@/app/auth/actions'
import {
  AuthForm,
  AuthFooter,
  AuthInput,
  AuthLink,
  AuthNotice,
  AuthShell,
} from '@/components/auth/auth-form'

const errors: Record<string, string> = {
  configuration: 'Account storage is not configured yet. You can continue planning in this browser.',
  invalid: 'Enter your name, a valid email address, and a password of at least 10 characters.',
  signup: 'We could not create your account. Please check the details and try again.',
}

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>
}) {
  const params = await searchParams
  return (
    <AuthShell eyebrow="Your journeys" title="Create your account">
      {params.error && <AuthNotice>{errors[params.error] ?? 'Please try again.'}</AuthNotice>}
      <AuthForm action={signUp} submitLabel="Create account">
        <AuthInput label="Full name" name="fullName" autoComplete="name" />
        <AuthInput label="Email" name="email" type="email" autoComplete="email" />
        <AuthInput label="Password (10 characters minimum)" name="password" type="password" minLength={10} autoComplete="new-password" />
      </AuthForm>
      <AuthFooter>Already have an account? <AuthLink href="/login">Sign in</AuthLink></AuthFooter>
    </AuthShell>
  )
}
