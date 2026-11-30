import { useState } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { AlertTriangle, CalendarClock, ChevronLeft, ChevronRight, Loader2, Pencil, Plus, Printer, ShieldAlert } from "lucide-react"
import { usePermissions } from "@/features/dashboard/access"
import { buttonGhost } from "@/features/dashboard/styles"
import { EmptyState, ErrorState, FilterTabs, ListSkeleton, PageHeader, Pill } from "@/features/dashboard/ui"
import { useBatches, useMedicineDay, useTreatments, useVaccineSchedule } from "@/features/farm/api"
import { FarmSheet } from "@/features/farm/FarmSheet"
import { toValues } from "@/features/farm/form"
import { vaccineScheduleDefaults, vaccineScheduleFields } from "@/features/farm/fields"
import { DayCard, TreatmentList } from "@/features/farm/medicine"
import { dayMonth, shortDate, today, type MedicineDay, type Treatment, type VaccineScheduleItem } from "@/features/farm/types"
import { FARM, Stat } from "@/features/farm/ui"
import { cn } from "@/lib/utils"

type Tab = "today" | "courses" | "plan"

export default function MedicinePage() {
  const [params, setParams] = useSearchParams()
  const tab = (params.get("tab") as Tab) || "today"
  const set = (key: string, value: string) =>
    setParams(
      (current) => {
        if (value) current.set(key, value)
        else current.delete(key)
        return current
      },
      { replace: true },
    )
  return (
    <div>
      <PageHeader title="Medicine & vaccines" subtitle="What each batch gets, dose by dose: what is due today, what was given, and what was missed." />
      <div className="mb-5">
        <FilterTabs
          value={tab}
          onChange={(t) => set("tab", t === "today" ? "" : t)}
          options={[
            { id: "today", label: "Day by day" },
            { id: "courses", label: "Courses" },
            { id: "plan", label: "Vaccination plan" },
          ]}
        />
      </div>
      {tab === "today" && <DayView date={params.get("date") ?? ""} onDate={(d) => set("date", d === today() ? "" : d)} />}
      {tab === "courses" && <TreatmentList />}
      {tab === "plan" && <VaccinationPlan />}
    </div>
  )
}

/* ------------------------------------------------------------------ the day */

function DayView({ date, onDate }: { date: string; onDate: (date: string) => void }) {
  const { data: fresh, isLoading, isError, refetch, isFetching } = useMedicineDay(date)
  // Keep the last day on screen while the next one loads
  const [shown, setShown] = useState<MedicineDay | undefined>()
  if (fresh && fresh !== shown) setShown(fresh)
  const data = fresh ?? shown
  if (isLoading && !data) return <ListSkeleton rows={3} />
  if (isError || !data) return <ErrorState onRetry={() => refetch()} />
  const t = data.totals
  const future = !data.is_today && !data.is_past
  const nav = "h-11 w-11 rounded-full border border-border flex items-center justify-center hover:bg-foreground/5 disabled:opacity-30"

  return (
    <div className={cn("space-y-6 transition-opacity", isFetching && fresh !== data && "opacity-60")}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button type="button" className={nav} onClick={() => onDate(data.previous)} aria-label="Day before">
            <ChevronLeft className="h-5 w-5" />
          </button>
          <div className="min-w-[10rem] text-center">
            <p className="font-bold font-poppins text-lg leading-tight">{data.is_today ? "Today" : new Date(`${data.date}T00:00:00`).toLocaleDateString("en-GB", { weekday: "long" })}</p>
            <p className="text-xs text-foreground/55">{shortDate(data.date)}</p>
          </div>
          <button type="button" className={nav} disabled={!data.next} onClick={() => data.next && onDate(data.next)} aria-label="Next day">
            <ChevronRight className="h-5 w-5" />
          </button>
          {!data.is_today && (
            <button type="button" onClick={() => onDate(today())} className="text-sm font-medium text-amber-700 dark:text-amber-400 px-2 py-2.5">
              Today
            </button>
          )}
          {isFetching && <Loader2 className="h-4 w-4 animate-spin text-foreground/40" aria-label="Loading" />}
        </div>
        <Link to={`${FARM}/medicine/report?date=${data.date}`} className={buttonGhost}>
          <Printer className="h-4 w-4" />
          Daily report
        </Link>
      </div>

      {t.doses > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Stat label="Doses due" value={t.doses} sub={`${data.treatments.length} medicine${data.treatments.length === 1 ? "" : "s"} & vaccines`} />
          <Stat label="Given" value={t.given} tone={t.given === t.doses ? "good" : undefined} />
          <Stat label="Not given" value={t.missed} tone={t.missed ? "bad" : undefined} sub={t.missed ? "With the reason recorded" : undefined} />
          <Stat
            label={data.is_past ? "Not recorded" : "Still to give"}
            value={t.not_recorded}
            tone={data.is_past && t.not_recorded ? "bad" : undefined}
            sub={data.is_past && t.not_recorded ? "Nobody ticked them off" : undefined}
          />
        </div>
      )}

      {data.overdue_vaccines.length > 0 && (
        <section>
          <h2 className="font-semibold mb-2 flex items-center gap-2 text-red-700 dark:text-red-400">
            <AlertTriangle className="h-4 w-4" />
            Vaccinations late or not recorded
          </h2>
          <p className="text-sm text-foreground/60 mb-3">If it was given, record it on its day. If not, give it as soon as possible and record it, or change the date on the course.</p>
          <div className="grid lg:grid-cols-2 gap-3">
            {data.overdue_vaccines.map((v) => (
              <DayCard key={v.id} item={v} date={v.due_on} future={false} late={`Due ${shortDate(v.due_on)}: ${v.days_late} day${v.days_late === 1 ? "" : "s"} ago`} />
            ))}
          </div>
        </section>
      )}

      <section>
        <h2 className="font-semibold mb-3">{data.is_today ? "To give today" : future ? "Due that day" : "Given that day"}</h2>
        {data.treatments.length === 0 ? (
          <EmptyState title="No medicine or vaccine due" text="Courses and planned vaccinations show here on their days." />
        ) : (
          <div className="grid lg:grid-cols-2 gap-3">
            {data.treatments.map((item) => (
              <DayCard key={item.id} item={item} date={data.date} future={future} />
            ))}
          </div>
        )}
      </section>

      {data.withdrawals.length > 0 && (
        <section>
          <h2 className="font-semibold mb-2 flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-amber-600" />
            Not for sale yet (withdrawal)
          </h2>
          <ul className="glass rounded-2xl divide-y divide-border">
            {data.withdrawals.map((w) => (
              <li key={w.batch} className="p-3 flex flex-wrap justify-between gap-2 text-sm">
                <span>
                  <Link to={`${FARM}/batches/${w.batch}`} className="font-semibold hover:text-amber-700">
                    {w.batch_code}
                  </Link>{" "}
                  had {w.product}
                </span>
                <span className="font-semibold text-amber-700 dark:text-amber-400">
                  Sell from {shortDate(w.sell_from)} · {w.days_left} day{w.days_left === 1 ? "" : "s"} to go
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {data.coming_up.length > 0 && (
        <section>
          <h2 className="font-semibold mb-2 flex items-center gap-2">
            <CalendarClock className="h-4 w-4 text-amber-600" />
            Coming up in the next 7 days
          </h2>
          <p className="text-sm text-foreground/60 mb-2">Buy the vaccine or medicine in time.</p>
          <ul className="glass rounded-2xl divide-y divide-border">
            {data.coming_up.map((c) => (
              <li key={c.id} className="p-3 flex justify-between gap-3 text-sm">
                <span className="min-w-0">
                  <span className="font-medium">{c.product}</span> <span className="text-foreground/60">· {c.batch_code}</span>
                </span>
                <span className="text-foreground/65 whitespace-nowrap">{dayMonth(c.start_date)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ vaccination plan */

function VaccinationPlan() {
  const { can } = usePermissions()
  const manage = can("cp_flocks.manage")
  const { data: items, isLoading, isError, refetch } = useVaccineSchedule()
  const { data: batches = [] } = useBatches({ status: "open" })
  const { data: vaccines = [] } = useTreatments({ kind: "vaccine" })
  const [editing, setEditing] = useState<VaccineScheduleItem | "new" | null>(null)
  const now = today()

  const byBatch = new Map<number, Treatment[]>()
  for (const v of vaccines) if (v.status !== "stopped") byBatch.set(v.batch, [...(byBatch.get(v.batch) ?? []), v])

  return (
    <div className="space-y-8">
      <section>
        <div className="flex flex-wrap items-end justify-between gap-3 mb-3">
          <div>
            <h2 className="font-semibold">The farm's programme</h2>
            <p className="text-sm text-foreground/60 max-w-2xl">
              Each new batch gets these vaccinations planned from the day its chicks arrive (day 0). Check the programme with your vet; changes apply to batches started after.
            </p>
          </div>
          {manage && (
            <button type="button" onClick={() => setEditing("new")} className={buttonGhost}>
              <Plus className="h-4 w-4" />
              Add a vaccination
            </button>
          )}
        </div>
        {isLoading ? (
          <ListSkeleton rows={2} />
        ) : isError ? (
          <ErrorState onRetry={() => refetch()} />
        ) : !items?.length ? (
          <EmptyState title="No vaccination programme" text="Add the vaccinations your batches get, with the age for each." />
        ) : (
          <ol className="glass rounded-2xl divide-y divide-border">
            {items.map((item) => (
              <li key={item.id} className={cn("p-3 flex items-start gap-3 text-sm", !item.is_active && "opacity-55")}>
                <span className="h-10 w-12 flex-shrink-0 rounded-lg bg-violet-500/10 text-violet-700 dark:text-violet-300 flex flex-col items-center justify-center leading-none">
                  <span className="text-[10px] uppercase">day</span>
                  <span className="font-bold">{item.age_days}</span>
                </span>
                <span className="flex-1 min-w-0">
                  <span className="font-semibold">{item.name}</span>
                  {item.disease && <span className="text-foreground/60"> · {item.disease}</span>}
                  {!item.is_active && <Pill className="ml-2 bg-foreground/5 text-foreground/60 border-foreground/15">Paused</Pill>}
                  <span className="block text-xs text-foreground/60">{[item.route_label, item.dose, item.notes].filter(Boolean).join(" · ")}</span>
                </span>
                {manage && (
                  <button type="button" onClick={() => setEditing(item)} className="text-foreground/55 hover:text-foreground p-2 -m-1" aria-label={`Edit ${item.name}`}>
                    <Pencil className="h-4 w-4" />
                  </button>
                )}
              </li>
            ))}
          </ol>
        )}
      </section>

      <section>
        <h2 className="font-semibold mb-1">Batches on the farm</h2>
        <p className="text-sm text-foreground/60 mb-3">Each batch's vaccinations: given, late, or planned. Tap a batch to change a date or add one.</p>
        {batches.length === 0 ? (
          <p className="text-sm text-foreground/55">No open batches.</p>
        ) : (
          <ul className="space-y-2">
            {batches.map((b) => {
              const list = (byBatch.get(b.id) ?? []).sort((x, y) => x.start_date.localeCompare(y.start_date))
              return (
                <li key={b.id} className="glass rounded-2xl p-3">
                  <Link to={`${FARM}/batches/${b.id}?tab=medicine`} className="font-semibold hover:text-amber-700">
                    {b.code}
                  </Link>
                  <span className="text-sm text-foreground/60"> · day {b.figures.age_days}</span>
                  {list.length === 0 ? (
                    <p className="text-sm text-foreground/55 mt-1">No vaccinations planned.</p>
                  ) : (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {list.map((v) => {
                        const given = v.doses.some((d) => d.status === "given")
                        const late = !given && v.last_day < now
                        return (
                          <span
                            key={v.id}
                            title={v.doses.find((d) => d.status === "given")?.recorded_by?.name}
                            className={cn(
                              "rounded-full border px-2.5 py-1 text-xs font-medium",
                              given ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300" : late ? "border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300" : "border-border",
                            )}
                          >
                            {given ? "✓ " : late ? "! " : ""}
                            {v.product} · {dayMonth(v.start_date)}
                          </span>
                        )
                      })}
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {editing && (
        <FarmSheet
          resource="vaccine-schedule"
          title={editing === "new" ? "Add a vaccination" : `Edit ${editing.name}`}
          description="Planned for batches started from now on. Batches already on the farm keep their dates."
          fields={vaccineScheduleFields}
          initial={editing === "new" ? vaccineScheduleDefaults() : toValues(vaccineScheduleFields, editing as unknown as Record<string, unknown>)}
          recordId={editing === "new" ? undefined : editing.id}
          deleteText="It is taken out of the programme. Vaccinations already planned for batches stay."
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  )
}
