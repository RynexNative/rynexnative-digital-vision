import { useState } from "react"
import { Link } from "react-router-dom"
import { Check, ChevronDown, Clock, Loader2, Pencil, Plus, Ban, Undo2, X } from "lucide-react"
import { usePermissions } from "@/features/dashboard/access"
import { EmptyState, ErrorState, FilterTabs, ListSkeleton, Pill } from "@/features/dashboard/ui"
import { useToast } from "@/hooks/use-toast"
import { serverMessage } from "@/lib/api"
import { cn } from "@/lib/utils"
import { useDose, useStopTreatment, useTreatments } from "./api"
import { FarmSheet } from "./FarmSheet"
import { farmButton, toValues } from "./form"
import { treatmentDefaults, treatmentFields } from "./fields"
import { ReasonDialog } from "./ReasonDialog"
import { FARM } from "./ui"
import { TREATMENT_KINDS, TREATMENT_STATUS, dayMonth, num, shortDate, today, tzs, type DayTreatment, type DoseSlot, type Treatment } from "./types"

const time = (value: string | null) => (value ? value.slice(0, 5) : "")

/* ------------------------------------------------------------------ one dose */

/**
 * One dose of the day: a button to tick it off, or what was recorded (given at 07:10 by
 * Juma / not given, and why) with an undo.
 */
export function DoseButton({
  treatment,
  date,
  slot,
  canGive,
  future,
  givenDate,
}: {
  treatment: number
  date: string
  slot: DoseSlot
  canGive: boolean
  future: boolean
  /** A late vaccination is recorded as given today, not on the day it was due */
  givenDate?: string
}) {
  const { toast } = useToast()
  const dose = useDose()
  const [asking, setAsking] = useState(false)
  const send = (status: "given" | "missed" | "clear", note?: string) =>
    dose.mutate(
      { treatment, date: status === "given" && givenDate ? givenDate : date, slot: slot.slot, status, note },
      {
        onSuccess: () => setAsking(false),
        onError: (error) => toast({ variant: "destructive", title: "Not saved", description: serverMessage(error, "Please try again.") }),
      },
    )

  if (slot.status === "given" || slot.status === "missed") {
    const given = slot.status === "given"
    return (
      <div
        className={cn(
          "rounded-xl border px-3 py-2 text-sm flex items-start gap-2 min-w-0",
          given ? "border-emerald-500/40 bg-emerald-500/10" : "border-red-500/40 bg-red-500/10",
        )}
      >
        {given ? <Check className="h-4 w-4 text-emerald-600 mt-0.5 flex-shrink-0" /> : <X className="h-4 w-4 text-red-600 mt-0.5 flex-shrink-0" />}
        <div className="min-w-0 flex-1">
          <p className="font-semibold">
            {slot.label} · {given ? `Given${slot.given_at ? ` at ${time(slot.given_at)}` : ""}` : "Not given"}
          </p>
          <p className="text-xs text-foreground/65 break-words">
            {[slot.recorded_by?.name, slot.note].filter(Boolean).join(" · ")}
          </p>
        </div>
        {canGive && (
          <button
            type="button"
            onClick={() => send("clear")}
            disabled={dose.isPending}
            className="text-xs text-foreground/60 hover:text-foreground inline-flex items-center gap-1 py-1.5 -my-1"
            aria-label={`Undo ${slot.label}`}
          >
            {dose.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Undo2 className="h-3.5 w-3.5" />}
            Undo
          </button>
        )}
      </div>
    )
  }

  return (
    <div className="rounded-xl border border-dashed border-amber-500/50 px-3 py-2 text-sm flex flex-wrap items-center gap-2">
      <span className="font-semibold flex items-center gap-1.5 mr-auto">
        <Clock className="h-4 w-4 text-amber-600" />
        {slot.label}
        <span className="font-normal text-foreground/55">{future ? "· later" : "· not recorded"}</span>
      </span>
      {canGive && !future && (
        <>
          <button
            type="button"
            onClick={() => send("given")}
            disabled={dose.isPending}
            className="h-10 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            {dose.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
            {givenDate ? "Given today" : "Given"}
          </button>
          <button
            type="button"
            onClick={() => setAsking(true)}
            className="h-10 px-3 rounded-lg border border-border hover:bg-foreground/5 text-sm font-medium inline-flex items-center gap-1.5"
          >
            <X className="h-4 w-4" />
            Not given
          </button>
        </>
      )}
      {asking && (
        <ReasonDialog
          title={`${slot.label}: not given`}
          description="Why was this dose not given? It stays on the record and in the daily report."
          placeholder="e.g. Ran out of medicine, birds not drinking, vet said skip"
          confirmLabel="Save as not given"
          keepLabel="Back"
          pending={dose.isPending}
          onConfirm={(note) => send("missed", note)}
          onClose={() => setAsking(false)}
        />
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ the day's card */

export function DayCard({ item, date, future, late }: { item: DayTreatment; date: string; future: boolean; late?: string }) {
  const { can } = usePermissions()
  const kind = TREATMENT_KINDS[item.kind]
  return (
    <article className={cn("glass rounded-2xl p-4", late && "border-red-500/50")}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold text-base">
            {item.product}
            {item.reason && <span className="font-normal text-foreground/60"> · {item.reason}</span>}
          </p>
          <p className="text-sm text-foreground/65">
            <Link to={`${FARM}/batches/${item.batch}`} className="font-semibold text-foreground hover:text-amber-700">
              {item.batch_code}
            </Link>
            {item.batch_house && ` · ${item.batch_house}`} · {num(item.birds)} birds
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Pill className={kind.className}>{kind.label}</Pill>
          {item.days > 1 && (
            <Pill className="bg-foreground/5 text-foreground/70 border-foreground/15">
              Day {item.day_number} of {item.days}
            </Pill>
          )}
        </div>
      </div>
      <p className="text-sm text-foreground/70 mt-2">
        {[item.dose, item.route_label, item.given_by && `by ${item.given_by}`].filter(Boolean).join(" · ")}
      </p>
      {late && <p className="text-sm font-semibold text-red-600 mt-1">{late}</p>}
      <div className={cn("mt-3 grid gap-2", item.slots.length > 1 && "sm:grid-cols-2", item.slots.length > 2 && "lg:grid-cols-3")}>
        {item.slots.map((slot) => (
          <DoseButton
            key={slot.slot}
            treatment={item.id}
            date={date}
            slot={slot}
            canGive={can("cp_flocks.manage")}
            future={future}
            givenDate={late ? today() : undefined}
          />
        ))}
      </div>
      {item.withdrawal_until && <p className="text-xs text-amber-700 dark:text-amber-400 mt-2">Not for sale before {shortDate(item.withdrawal_until)} (withdrawal).</p>}
    </article>
  )
}

/* ------------------------------------------------------------------ a course */

/** Every day of the course and each of its doses: ✓ given, ✗ not given, — not recorded */
function DoseGrid({ t }: { t: Treatment }) {
  const records = new Map(t.doses.map((d) => [`${d.date}#${d.slot}`, d]))
  const now = today()
  const days: string[] = []
  const start = new Date(`${t.start_date}T00:00:00`)
  for (let i = 0; ; i++) {
    const d = new Date(start)
    d.setDate(start.getDate() + i)
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
    if (iso > t.last_day) break
    days.push(iso)
  }
  if (days.length === 0) return <p className="text-xs text-foreground/55">No doses are due (stopped before it started).</p>
  return (
    <div className="overflow-x-auto">
      <table className="text-xs tabular-nums">
        <thead>
          <tr className="text-foreground/50">
            <th className="text-left font-semibold pr-3 pb-1">Day</th>
            {t.times.map((label) => (
              <th key={label} className="font-semibold px-2 pb-1 whitespace-nowrap">
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {days.map((d, i) => (
            <tr key={d} className="border-t border-border">
              <td className="pr-3 py-1 whitespace-nowrap">
                {i + 1}. {dayMonth(d)}
              </td>
              {t.times.map((label, s) => {
                const dose = records.get(`${d}#${s + 1}`)
                const title = dose ? `${dose.status === "given" ? "Given" : "Not given"}${dose.given_at ? ` at ${time(dose.given_at)}` : ""}${dose.recorded_by ? ` by ${dose.recorded_by.name}` : ""}${dose.note ? `: ${dose.note}` : ""}` : d > now ? "Later" : "Not recorded"
                return (
                  <td key={label} className="px-2 py-1 text-center" title={title}>
                    {dose?.status === "given" ? (
                      <span className="text-emerald-600 font-bold">✓{dose.given_at ? ` ${time(dose.given_at)}` : ""}</span>
                    ) : dose?.status === "missed" ? (
                      <span className="text-red-600 font-bold">✗</span>
                    ) : d < now ? (
                      <span className="text-red-600">—</span>
                    ) : (
                      <span className="text-foreground/35">·</span>
                    )}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-[11px] text-foreground/50 mt-1">✓ given · ✗ not given · red — not recorded · · later</p>
    </div>
  )
}

export function CourseCard({ t, showBatch, onEdit, onStop }: { t: Treatment; showBatch: boolean; onEdit?: () => void; onStop?: () => void }) {
  const [open, setOpen] = useState(false)
  const kind = TREATMENT_KINDS[t.kind]
  const status = TREATMENT_STATUS[t.status]
  const p = t.progress
  const single = t.days === 1 && t.times_per_day === 1
  const done = p.given >= p.planned && p.planned > 0
  return (
    <article className="glass rounded-2xl p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold">
            {t.product}
            {t.reason && <span className="font-normal text-foreground/60"> · {t.reason}</span>}
          </p>
          <p className="text-sm text-foreground/65">
            {showBatch && (
              <>
                <Link to={`${FARM}/batches/${t.batch}`} className="font-semibold text-foreground hover:text-amber-700">
                  {t.batch_code}
                </Link>
                {" · "}
              </>
            )}
            {single ? shortDate(t.start_date) : `${dayMonth(t.start_date)} → ${shortDate(t.end_date)} (${t.days} days)`}
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Pill className={kind.className}>{kind.label}</Pill>
          <Pill className={status.className}>{single && t.status === "finished" ? (done ? "Given" : "Not recorded") : status.label}</Pill>
        </div>
      </div>
      <p className="text-sm text-foreground/70 mt-2">
        {[t.dose, t.route_label, !single && `${t.times_per_day}× a day${t.dose_times ? ` (${t.dose_times})` : ""}`, t.given_by && `by ${t.given_by}`].filter(Boolean).join(" · ")}
      </p>
      {t.stopped_on && (
        <p className="text-sm text-red-600 mt-1">
          Stopped from {shortDate(t.stopped_on)}: {t.stop_reason}
        </p>
      )}
      {!single && p.planned > 0 && (
        <div className="mt-3">
          <div className="flex flex-wrap justify-between gap-x-3 text-xs text-foreground/65 mb-1">
            <span>
              <span className="font-semibold text-foreground">{p.given}</span> of {p.planned} doses given
              {p.missed > 0 && <span className="text-red-600"> · {p.missed} not given</span>}
              {p.not_recorded > 0 && <span className="text-red-600 font-semibold"> · {p.not_recorded} not recorded</span>}
            </span>
            {p.to_give_today > 0 && <span className="text-amber-700 dark:text-amber-400 font-medium">{p.to_give_today} to give today</span>}
          </div>
          <div className="h-2 rounded-full bg-foreground/10 overflow-hidden flex" role="img" aria-label={`${p.given} of ${p.planned} doses given`}>
            <div className="bg-emerald-500" style={{ width: `${(p.given / p.planned) * 100}%` }} />
            <div className="bg-red-500" style={{ width: `${((p.missed + p.not_recorded) / p.planned) * 100}%` }} />
          </div>
        </div>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
        {t.withdrawal_until && (
          <span className={cn(t.withdrawal_until > today() ? "text-amber-700 dark:text-amber-400 font-semibold" : "text-foreground/55")}>
            {t.withdrawal_until > today() ? "Not for sale before" : "Withdrawal ended"} {shortDate(t.withdrawal_until)}
          </span>
        )}
        {t.cost_amount && <span className="text-foreground/55">Cost {tzs(t.cost_amount)}</span>}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {t.doses.length > 0 || !single ? (
          <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="text-sm font-medium text-amber-700 dark:text-amber-400 inline-flex items-center gap-1 py-2">
            Dose by dose
            <ChevronDown className={cn("h-4 w-4 transition-transform", open && "rotate-180")} />
          </button>
        ) : null}
        <span className="flex-1" />
        {onStop && (t.status === "ongoing" || t.status === "upcoming") && !single && (
          <button type="button" onClick={onStop} className="text-sm text-foreground/65 hover:text-red-600 inline-flex items-center gap-1.5 py-2 px-1">
            <Ban className="h-4 w-4" />
            Stop
          </button>
        )}
        {onEdit && (
          <button type="button" onClick={onEdit} className="text-sm text-foreground/65 hover:text-foreground inline-flex items-center gap-1.5 py-2 px-1">
            <Pencil className="h-4 w-4" />
            Edit
          </button>
        )}
      </div>
      {open && (
        <div className="mt-2 border-t border-border pt-3">
          <DoseGrid t={t} />
          {t.notes && <p className="text-xs text-foreground/65 mt-2 whitespace-pre-line">{t.notes}</p>}
        </div>
      )}
    </article>
  )
}

/* ------------------------------------------------------------------ the list, with its forms */

type Filter = "active" | "finished" | "stopped" | "all"

export function TreatmentList({ batch, kind }: { batch?: number; kind?: string }) {
  const { can } = usePermissions()
  const { toast } = useToast()
  const [filter, setFilter] = useState<Filter>("active")
  const params: Record<string, string> = { ...(filter === "all" ? {} : { status: filter }), ...(batch ? { batch: String(batch) } : {}), ...(kind ? { kind } : {}) }
  const { data, isLoading, isError, refetch } = useTreatments(params)
  const [editing, setEditing] = useState<Treatment | "new" | null>(null)
  const [stopping, setStopping] = useState<Treatment | null>(null)
  const stop = useStopTreatment()
  const manage = can("cp_flocks.manage")
  const fields = treatmentFields(!batch, editing === "new", can("cp_costs.manage"))

  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <FilterTabs
          value={filter}
          onChange={setFilter}
          options={[
            { id: "active", label: "Ongoing & planned" },
            { id: "finished", label: "Finished" },
            { id: "stopped", label: "Stopped" },
            { id: "all", label: "All" },
          ]}
        />
        {manage && (
          <button type="button" onClick={() => setEditing("new")} className={farmButton}>
            <Plus className="h-4 w-4" />
            Start medicine or vaccine
          </button>
        )}
      </div>
      {isLoading ? (
        <ListSkeleton rows={3} />
      ) : isError ? (
        <ErrorState onRetry={() => refetch()} />
      ) : !data?.length ? (
        <EmptyState
          title={filter === "active" ? "Nothing ongoing or planned" : "Nothing here"}
          text="Start a course when the birds get medicine, vitamins or a vaccine: every dose is then ticked off day by day."
        />
      ) : (
        <div className="grid lg:grid-cols-2 gap-3">
          {data.map((t) => (
            <CourseCard key={t.id} t={t} showBatch={!batch} onEdit={manage ? () => setEditing(t) : undefined} onStop={manage ? () => setStopping(t) : undefined} />
          ))}
        </div>
      )}

      {editing && (
        <FarmSheet
          resource="treatments"
          title={editing === "new" ? "Start medicine or vaccine" : `Edit ${editing.product}`}
          description={editing === "new" ? "Each day's doses then show in Today, to tick off as they are given." : undefined}
          fields={fields}
          initial={editing === "new" ? treatmentDefaults() : toValues(fields, editing as unknown as Record<string, unknown>)}
          recordId={editing === "new" ? undefined : editing.id}
          extra={batch ? { batch } : undefined}
          deleteText="The course and its doses go to Deleted items, from where they can be restored."
          onClose={() => setEditing(null)}
        />
      )}
      {stopping && (
        <ReasonDialog
          title={`Stop ${stopping.product}?`}
          description={`No more doses will be due from today for ${stopping.batch_code}. Doses already given stay on the record.`}
          placeholder="e.g. Birds recovered, vet changed the medicine"
          confirmLabel="Stop the course"
          keepLabel="Keep going"
          pending={stop.isPending}
          onConfirm={(reason) =>
            stop.mutate(
              { id: stopping.id, reason },
              {
                onSuccess: () => setStopping(null),
                onError: (error) => toast({ variant: "destructive", title: "Not stopped", description: serverMessage(error, "Please try again.") }),
              },
            )
          }
          onClose={() => setStopping(null)}
        />
      )}
    </section>
  )
}
