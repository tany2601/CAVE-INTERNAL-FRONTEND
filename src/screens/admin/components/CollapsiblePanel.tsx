import { useId, useState, type ReactNode } from "react"
import { ChevronDown } from "lucide-react"

/**
 * A Settings card that opens and closes. The whole heading is the button (an arrow on the right shows which way it
 * goes); it starts closed, so the page stays short. The always-open cards (checklist, PINs) do not use this.
 */
export function CollapsiblePanel({
  className = "",
  title,
  summary,
  badge,
  defaultOpen = false,
  children,
}: {
  className?: string
  title: string
  summary?: string
  /** Shown before the arrow, e.g. "Connected". */
  badge?: ReactNode
  defaultOpen?: boolean
  children: ReactNode
}) {
  const [open, setOpen] = useState(defaultOpen)
  const id = useId()
  return (
    <section className={`settings-panel ${className}`}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        className="flex w-full items-center gap-3 text-left"
        onClick={() => setOpen((v) => !v)}
      >
        <span className="min-w-0 flex-1">
          <span className="block font-display font-800 text-2xl tracking-wider uppercase">{title}</span>
          {summary && <span className="mt-1 block text-xs text-[var(--text-muted)]">{summary}</span>}
        </span>
        {badge}
        <ChevronDown
          size={22}
          aria-hidden
          className={`shrink-0 text-[var(--text-muted)] transition-transform duration-200 ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open && (
        <div id={id} className="mt-5">
          {children}
        </div>
      )}
    </section>
  )
}
