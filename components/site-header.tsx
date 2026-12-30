'use client'

import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import { cn } from '@/lib/utils'

const NAV = [
  { href: '/brief', label: 'Travel brief' },
  { href: '/itinerary', label: 'Itinerary' },
  { href: '/budget', label: 'Budget' },
  { href: '/chat', label: 'Concierge' },
  { href: '/trips', label: 'My trips' },
]

export function SiteHeader({ isAuthenticated }: { isAuthenticated: boolean }) {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const query = searchParams.toString()
  const isHome = pathname === '/'

  return (
    <header
      className={cn(
        'z-30 w-full',
        isHome
          ? 'absolute inset-x-0 top-0 text-primary-foreground'
          : 'sticky top-0 border-b bg-background/90 text-foreground backdrop-blur',
      )}
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between px-5 pb-3 pt-[calc(0.75rem+env(safe-area-inset-top))] md:px-8 md:py-4">
        <Link href="/" className="flex items-baseline gap-2">
          <span className="font-serif text-2xl font-medium tracking-wide">Thalassa</span>
          <span
            className={cn(
              'text-[11px] uppercase tracking-[0.3em]',
              isHome ? 'text-primary-foreground/75' : 'text-muted-foreground',
            )}
          >
            Concierge
          </span>
        </Link>
        <nav aria-label="Primary" className="hidden md:block">
          <ul className="flex items-center gap-1 whitespace-nowrap text-sm">
            {[...NAV, { href: isAuthenticated ? '/account' : '/login', label: isAuthenticated ? 'Account' : 'Sign in' }].map((item) => {
              const active = pathname === item.href
              return (
                <li key={item.href}>
                  <Link
                    href={query ? `${item.href}?${query}` : item.href}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'inline-flex rounded-sm px-3 py-2 transition-colors',
                      isHome
                        ? 'hover:bg-primary-foreground/10'
                        : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                      active && 'bg-muted text-foreground',
                    )}
                  >
                    {item.label}
                  </Link>
                </li>
              )
            })}
          </ul>
        </nav>
        <Link
          href={query ? `${isAuthenticated ? '/account' : '/login'}?${query}` : isAuthenticated ? '/account' : '/login'}
          className="ml-3 text-xs text-muted-foreground underline-offset-4 hover:underline md:hidden"
        >
          {isAuthenticated ? 'Account' : 'Sign in'}
        </Link>
      </div>
    </header>
  )
}
