import { requestPasswordReset } from '@/app/auth/actions'
import {
  AuthForm,
  AuthInput,
  AuthLink,
  AuthNotice,
  AuthShell,
} from '@/components/auth/auth-form'

export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; message?: string }>
}) {
  const params = await searchParams
  return (
    <AuthShell eyebrow="Account access" title="Reset your password">
      {params.error && (
        <AuthNotice>
          {params.error === 'configuration'
            ? 'Account storage is not configured yet.'
            : 'We could not send a reset link. Check the email and try again.'}
        </AuthNotice>
      )}
      {params.message === 'sent' && (
        <p className="mb-5 text-sm leading-relaxed">If that account exists, a password reset email is on its way.</p>
      )}
      <AuthForm action={requestPasswordReset} submitLabel="Send reset link">
        <AuthInput label="Email" name="email" type="email" autoComplete="email" />
      </AuthForm>
      <p className="mt-6 text-sm"><AuthLink href="/login">Return to sign in</AuthLink></p>
    </AuthShell>
  )
}
