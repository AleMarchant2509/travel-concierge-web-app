'use client'

import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import { Compass, Map, MessageCircle, NotebookPen, Wallet, Waypoints } from 'lucide-react'
import { cn } from '@/lib/utils'

const TABS = [
  { href: '/', label: 'Discover', icon: Compass },
  { href: '/brief', label: 'Brief', icon: NotebookPen },
  { href: '/itinerary', label: 'Itinerary', icon: Map },
  { href: '/budget', label: 'Budget', icon: Wallet },
  { href: '/chat', label: 'Concierge', icon: MessageCircle },
  { href: '/trips', label: 'My trips', icon: Waypoints },
]

export function MobileTabBar() {
  const pathname = usePathname()
  const query = useSearchParams().toString()

  return (
    <nav
      aria-label="App"
      className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      <ul className="mx-auto grid max-w-lg grid-cols-6">
        {TABS.map(({ href, label, icon: Icon }) => {
          const active = pathname === href
          return (
            <li key={href}>
              <Link
                href={query && href !== '/' ? `${href}?${query}` : href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex h-16 flex-col items-center justify-center gap-1 text-[11px] tracking-wide transition-colors',
                  active ? 'text-foreground' : 'text-muted-foreground',
                )}
              >
                <span
                  className={cn(
                    'flex h-7 w-12 items-center justify-center rounded-full transition-colors',
                    active && 'bg-primary text-primary-foreground',
                  )}
                >
                  <Icon className="size-[18px]" aria-hidden="true" strokeWidth={1.75} />
                </span>
                {label}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
