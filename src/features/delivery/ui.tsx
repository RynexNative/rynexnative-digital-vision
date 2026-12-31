import { useEffect, useRef } from "react"
import { Check, Minus } from "lucide-react"
import { Pill } from "@/features/dashboard/ui"
import { cn } from "@/lib/utils"
import { HEALTH, type Health, type Phase } from "./types"

export function Progress({ value, className, tone }: { value: number; className?: string; tone?: Health }) {
  return (
    <div className={cn("h-2 rounded-full bg-foreground/10 overflow-hidden", className)} role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}>
      <div
        className={cn("h-full rounded-full transition-all", tone === "off_track" ? "bg-red-500" : tone === "at_risk" ? "bg-amber-500" : "bg-primary")}
        style={{ width: `${Math.max(0, Math.min(100, value))}%` }}
      />
    </div>
  )
}

export function HealthPill({ health }: { health: Health }) {
  const h = HEALTH[health]
  return (
    <Pill className={h.className}>
      <span className={cn("h-1.5 w-1.5 rounded-full mr-1.5", h.dot)} />
      {h.label}
    </Pill>
  )
}

/** The seven phases as steps: signed off, in progress, not needed, to come */
export function PhaseStepper({ phases, onPick, active }: { phases: Phase[]; onPick?: (phase: Phase) => void; active?: number }) {
  const list = useRef<HTMLOListElement>(null)
  const focus = active ?? phases.find((p) => p.status === "in_progress")?.id
  // On a phone only a few steps fit: bring the current one into view
  useEffect(() => {
    const el = list.current?.querySelector<HTMLElement>(`[data-phase="${focus}"]`)
    if (el && list.current) list.current.scrollTo({ left: el.offsetLeft - list.current.offsetLeft - 8, behavior: "smooth" })
  }, [focus])
  return (
    <ol ref={list} className="flex gap-1 overflow-x-auto pb-1">
      {phases.map((p, i) => {
        const done = p.status === "completed"
        const now = p.status === "in_progress"
        const skipped = p.status === "skipped"
        return (
          <li key={p.id} data-phase={p.id} className="flex-1 min-w-[8.5rem] lg:min-w-[6.5rem]">
            <button
              type="button"
              onClick={() => onPick?.(p)}
              className={cn(
                "w-full text-left rounded-xl border p-2.5 transition-colors",
                active === p.id ? "border-primary ring-2 ring-primary/30" : "border-border hover:border-primary/40",
                now && "bg-primary/5",
              )}
            >
              <span className="flex items-center gap-1.5">
                <span
                  className={cn(
                    "h-6 w-6 rounded-full flex items-center justify-center text-[11px] font-bold flex-shrink-0",
                    done ? "bg-emerald-500 text-white" : now ? "bg-primary text-white" : skipped ? "bg-foreground/10 text-foreground/40" : "bg-foreground/10 text-foreground/60",
                  )}
                >
                  {done ? <Check className="h-3.5 w-3.5" /> : skipped ? <Minus className="h-3.5 w-3.5" /> : i + 1}
                </span>
                <span className={cn("text-xs font-semibold leading-tight", skipped && "line-through text-foreground/40")}>{p.label}</span>
              </span>
              <span className="mt-2 block h-1 rounded-full bg-foreground/10 overflow-hidden">
                <span className={cn("block h-full", done ? "bg-emerald-500" : "bg-primary")} style={{ width: `${p.progress}%` }} />
              </span>
            </button>
          </li>
        )
      })}
    </ol>
  )
}

export function Lines({ text, empty = "—" }: { text: string; empty?: string }) {
  const items = text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
  if (!items.length) return <p className="text-sm text-foreground/50">{empty}</p>
  return (
    <ul className="list-disc pl-5 space-y-0.5 text-sm">
      {items.map((l, i) => (
        <li key={i}>{l}</li>
      ))}
    </ul>
  )
}
