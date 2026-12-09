import type { Metadata } from 'next'
import { BriefForm } from '@/components/brief/brief-form'
import { PageIntro } from '@/components/page-intro'
import { parseBrief } from '@/lib/brief'

export const metadata: Metadata = { title: 'Travel brief' }

export default async function BriefPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const brief = parseBrief(await searchParams)
  return (
    <main className="mx-auto w-full max-w-5xl px-5 py-12 md:px-8 md:py-20">
      <PageIntro
        eyebrow="Step one · Travel brief"
        title="Tell us how you'd like to feel."
        description="A few preferences are all we need to compose a first draft. Everything can be refined later with your concierge."
      />
      <BriefForm initial={brief} />
    </main>
  )
}
