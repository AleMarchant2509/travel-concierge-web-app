'use client'

import { useEffect, useRef, useState } from 'react'
import { useChat } from '@ai-sdk/react'
import { ArrowUp, Square } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import type { Brief } from '@/lib/brief'
import { cn } from '@/lib/utils'

const SUGGESTIONS = [
  'Which Cycladic island is quietest in late June?',
  'Plan a 3-day crewed yacht route from Split.',
  'Where should we dine in Dubrovnik for an anniversary?',
  'How do we travel from Santorini to Hvar?',
]

export function ConciergeChat({ brief }: { brief: Brief }) {
  const { messages, sendMessage, status, stop, error } = useChat()
  const [input, setInput] = useState('')
  const endRef = useRef<HTMLDivElement>(null)
  const busy = status === 'submitted' || status === 'streaming'

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages])

  const send = (text: string) => {
    const trimmed = text.trim()
    if (!trimmed || busy) return
    sendMessage({ text: trimmed }, { body: { brief } })
    setInput('')
  }

  return (
    <div className="flex min-h-[60dvh] flex-col rounded-sm bg-card ring-1 ring-border">
      <div className="flex flex-1 flex-col gap-6 p-5 md:p-8" aria-live="polite">
        {messages.length === 0 ? (
          <div className="flex flex-1 flex-col justify-center gap-6">
            <p className="max-w-lg font-serif text-3xl leading-snug text-pretty">
              Good day. How may I help shape your time on the Aegean or Adriatic?
            </p>
            <ul className="flex flex-wrap gap-2">
              {SUGGESTIONS.map((s) => (
                <li key={s}>
                  <button
                    type="button"
                    onClick={() => send(s)}
                    className="rounded-full border bg-background px-4 py-2 text-left text-sm transition-colors hover:border-foreground/40"
                  >
                    {s}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          messages.map((message) => {
            const text = message.parts
              .map((part) => (part.type === 'text' ? part.text : ''))
              .join('')
            const isUser = message.role === 'user'
            return (
              <div
                key={message.id}
                className={cn('flex flex-col gap-1.5', isUser ? 'items-end' : 'items-start')}
              >
                <span className="text-xs uppercase tracking-[0.25em] text-muted-foreground">
                  {isUser ? 'You' : 'Thalassa'}
                </span>
                <p
                  className={cn(
                    'max-w-[85%] whitespace-pre-wrap leading-relaxed md:max-w-[75%]',
                    isUser
                      ? 'rounded-sm bg-primary px-4 py-3 text-primary-foreground'
                      : 'font-serif text-lg',
                  )}
                >
                  {text}
                </p>
              </div>
            )
          })
        )}
        {status === 'submitted' && (
          <p className="text-sm text-muted-foreground">Thalassa is considering…</p>
        )}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            Something interrupted the conversation. Please try again.
          </p>
        )}
        <div ref={endRef} />
      </div>

      <form
        className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] flex items-end gap-2 rounded-b-sm border-t bg-card p-3 md:static md:p-4"
        onSubmit={(e) => {
          e.preventDefault()
          send(input)
        }}
      >
        <Textarea
          aria-label="Message the concierge"
          value={input}
          rows={1}
          maxLength={2000}
          placeholder="Ask about islands, yachts, tables, or timing…"
          className="max-h-40 min-h-11 resize-none rounded-sm border-0 bg-transparent leading-relaxed shadow-none focus-visible:ring-0"
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              if (e.nativeEvent.isComposing || e.keyCode === 229) return
              e.preventDefault()
              send(input)
            }
          }}
        />
        {busy ? (
          <Button type="button" size="icon" variant="outline" className="size-11 rounded-sm" onClick={stop}>
            <Square aria-hidden="true" />
            <span className="sr-only">Stop response</span>
          </Button>
        ) : (
          <Button type="submit" size="icon" className="size-11 rounded-sm" disabled={!input.trim()}>
            <ArrowUp aria-hidden="true" />
            <span className="sr-only">Send message</span>
          </Button>
        )}
      </form>
    </div>
  )
}
