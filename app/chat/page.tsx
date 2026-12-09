import type { Metadata } from 'next'
import { BriefSummary } from '@/components/brief-summary'
import { ConciergeChat } from '@/components/chat/concierge-chat'
import { PageIntro } from '@/components/page-intro'
import { hasBrief, parseBrief } from '@/lib/brief'

export const metadata: Metadata = { title: 'AI concierge' }

export default async function ChatPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const brief = parseBrief(params)
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-10 px-5 py-12 md:px-8 md:py-20">
      <PageIntro
        eyebrow="Step four · Concierge"
        title="At your service, at any hour."
        description="Ask anything about Greece and Croatia. Your concierge already knows your brief."
      >
        <BriefSummary brief={brief} isDefault={!hasBrief(params)} />
      </PageIntro>
      <ConciergeChat brief={brief} />
    </main>
  )
}
