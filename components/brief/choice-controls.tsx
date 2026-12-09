'use client'

import { cn } from '@/lib/utils'

type Option = { value: string; label: string; note?: string }

export function Field({
  legend,
  hint,
  children,
}: {
  legend: string
  hint?: string
  children: React.ReactNode
}) {
  return (
    <fieldset className="grid gap-4 border-t py-8 md:grid-cols-3 md:gap-8">
      <div className="flex flex-col gap-1">
        <legend className="font-serif text-2xl">{legend}</legend>
        {hint && <p className="text-sm leading-relaxed text-muted-foreground">{hint}</p>}
      </div>
      <div className="md:col-span-2">{children}</div>
    </fieldset>
  )
}

export function ChoiceCards({
  name,
  options,
  value,
  onChange,
  columns = 3,
}: {
  name: string
  options: readonly Option[]
  value: string
  onChange: (value: string) => void
  columns?: 2 | 3
}) {
  return (
    <div className={cn('grid gap-3 sm:grid-cols-2', columns === 3 && 'lg:grid-cols-3')}>
      {options.map((option) => (
        <label
          key={option.value}
          className="flex cursor-pointer flex-col gap-1 rounded-sm border bg-card p-4 transition-colors hover:border-foreground/40 has-checked:border-foreground has-checked:bg-primary has-checked:text-primary-foreground has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
        >
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={value === option.value}
            onChange={() => onChange(option.value)}
            className="sr-only"
          />
          <span className="font-serif text-xl">{option.label}</span>
          {option.note && <span className="text-sm leading-relaxed opacity-75">{option.note}</span>}
        </label>
      ))}
    </div>
  )
}

export function ChipGroup({
  name,
  options,
  selected,
  onToggle,
  type,
}: {
  name: string
  options: readonly string[]
  selected: readonly string[]
  onToggle: (value: string) => void
  type: 'radio' | 'checkbox'
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((option) => (
        <label
          key={option}
          className="cursor-pointer rounded-full border bg-card px-4 py-2 text-sm transition-colors hover:border-foreground/40 has-checked:border-foreground has-checked:bg-primary has-checked:text-primary-foreground has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
        >
          <input
            type={type}
            name={name}
            value={option}
            checked={selected.includes(option)}
            onChange={() => onToggle(option)}
            className="sr-only"
          />
          {option}
        </label>
      ))}
    </div>
  )
}
