export function PageIntro({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: string
  title: string
  description: string
  children?: React.ReactNode
}) {
  return (
    <div className="flex flex-col gap-6 border-b pb-10 md:flex-row md:items-end md:justify-between">
      <div className="flex max-w-2xl flex-col gap-4">
        <p className="text-xs font-medium uppercase tracking-[0.3em] text-brass">{eyebrow}</p>
        <h1 className="font-serif text-4xl leading-tight text-balance md:text-6xl">{title}</h1>
        <p className="leading-relaxed text-pretty text-muted-foreground">{description}</p>
      </div>
      {children}
    </div>
  )
}
