import Link from 'next/link'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'

export function AuthShell({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string
  title: string
  children: ReactNode
}) {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-5 py-16 md:px-8">
      <p className="text-xs uppercase tracking-[0.3em] text-brass">{eyebrow}</p>
      <h1 className="mt-4 font-serif text-5xl leading-tight">{title}</h1>
      <div className="mt-8 rounded-sm border bg-card p-6 md:p-8">{children}</div>
    </main>
  )
}

export function AuthNotice({ children }: { children: ReactNode }) {
  return <p role="alert" className="mb-5 text-sm leading-relaxed text-destructive">{children}</p>
}

export function AuthInput({
  label,
  name,
  type = 'text',
  minLength,
  autoComplete,
}: {
  label: string
  name: string
  type?: string
  minLength?: number
  autoComplete?: string
}) {
  return (
    <label className="flex flex-col gap-2 text-sm">
      <span>{label}</span>
      <input
        className="h-11 rounded-sm border bg-background px-3 outline-none focus-visible:ring-2 focus-visible:ring-ring"
        name={name}
        type={type}
        minLength={minLength}
        autoComplete={autoComplete}
        required
      />
    </label>
  )
}

export function AuthFooter({ children }: { children: ReactNode }) {
  return <p className="mt-6 text-sm text-muted-foreground">{children}</p>
}

export function AuthLink({ href, children }: { href: string; children: ReactNode }) {
  return <Link href={href} className="underline underline-offset-4 hover:text-foreground">{children}</Link>
}

export function AuthForm({
  action,
  submitLabel,
  children,
}: {
  action: (formData: FormData) => void | Promise<void>
  submitLabel: string
  children: ReactNode
}) {
  return (
    <form action={action} className="flex flex-col gap-5">
      {children}
      <Button type="submit" className="mt-1 h-11 rounded-sm">{submitLabel}</Button>
    </form>
  )
}
