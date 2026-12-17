import { updatePassword } from '@/app/auth/actions'
import {
  AuthForm,
  AuthInput,
  AuthLink,
  AuthNotice,
  AuthShell,
} from '@/components/auth/auth-form'

export default async function UpdatePasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>
}) {
  const params = await searchParams
  return (
    <AuthShell eyebrow="Account access" title="Choose a new password">
      {params.error && (
        <AuthNotice>
          {params.error === 'invalid'
            ? 'Use a password with at least 10 characters.'
            : 'The password could not be updated. Open a fresh reset link and try again.'}
        </AuthNotice>
      )}
      <AuthForm action={updatePassword} submitLabel="Update password">
        <AuthInput label="New password" name="password" type="password" minLength={10} autoComplete="new-password" />
      </AuthForm>
      <p className="mt-6 text-sm"><AuthLink href="/login">Return to sign in</AuthLink></p>
    </AuthShell>
  )
}
