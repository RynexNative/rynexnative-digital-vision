import { useState } from "react"
import { Link } from "react-router-dom"
import { AlertTriangle, ArrowRight, BookmarkPlus, CalendarClock, CheckCircle2, Circle, ClipboardCheck, Flame, Library, Loader2, Pencil, Plus, Search } from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { usePermissions } from "@/features/dashboard/access"
import { buttonGhost, buttonPrimary, inputClass } from "@/features/dashboard/styles"
import { EmptyState, FilterTabs, ListSkeleton, Pill } from "@/features/dashboard/ui"
import { useToast } from "@/hooks/use-toast"
import { serverMessage, validationMessage } from "@/lib/api"
import { cn } from "@/lib/utils"
import { useAction, useCommonRisks, useRiskHistory, useRisks, useRiskSummary, useSave } from "./api"
import { riskActionFields, riskDefaults, riskFields } from "./fields"
import { FormSheet, toValues, type Values } from "./FormSheet"
import { filterRisks, scoreClass, scoreTone, type View } from "./risk-utils"
import { IMPACT, PROBABILITY, RISK_RESPONSES, RISK_STATUS, fmtDate, type CommonRisk, type Phase, type Risk, type RiskAction, type RiskStatus, type RiskSummary } from "./types"

/* ------------------------------------------------------------------ scores */

const cellClass = (score: number) =>
  ({ high: "bg-red-500/15 border-red-500/30", medium: "bg-amber-500/15 border-amber-500/30", low: "bg-emerald-500/10 border-emerald-500/25" })[scoreTone(score)]

export function ScoreBadge({ score, className, title }: { score: number; className?: string; title?: string }) {
  return (
    <span title={title} className={cn("h-9 w-9 rounded-lg flex items-center justify-center font-bold flex-shrink-0 tabular-nums", scoreClass(score), className)}>
      {score}
    </span>
  )
}

/** 5 × 5: impact up, probability across. A cell shows how many open risks sit there; tap to filter. */
export function HeatMap({ heat, picked, onPick }: { heat: number[][]; picked?: string | null; onPick?: (cell: string | null) => void }) {
  return (
    <div>
      <div className="flex gap-2">
        <div className="flex flex-col justify-between py-1 text-[10px] text-foreground/50 w-12 text-right">
          <span>Severe</span>
          <span className="-rotate-90 origin-center whitespace-nowrap translate-y-[-50%] hidden">Impact</span>
          <span>Minor</span>
        </div>
        <div className="grid grid-cols-5 gap-1 flex-1">
          {[5, 4, 3, 2, 1].map((impact) =>
            [1, 2, 3, 4, 5].map((probability) => {
              const count = heat[impact - 1]?.[probability - 1] ?? 0
              const id = `${probability}-${impact}`
              const on = picked === id
              return (
                <button
                  key={id}
                  type="button"
                  disabled={!onPick || !count}
                  onClick={() => onPick?.(on ? null : id)}
                  title={`Probability ${probability} × impact ${impact} = ${probability * impact}: ${count} risk(s)`}
                  className={cn(
                    "aspect-[4/3] min-h-8 rounded-md border text-sm font-bold tabular-nums flex items-center justify-center",
                    cellClass(probability * impact),
                    !count && "text-transparent",
                    on && "ring-2 ring-primary ring-offset-1 ring-offset-background",
                  )}
                >
                  {count || "·"}
                </button>
              )
            }),
          )}
        </div>
      </div>
      <div className="flex justify-between text-[10px] text-foreground/50 mt-1 ml-14">
        <span>Rare</span>
        <span>Probability →</span>
        <span>Almost certain</span>
      </div>
    </div>
  )
}

export function Stat({ label, value, tone, sub }: { label: string; value: number | string; tone?: "bad" | "warn"; sub?: string }) {
  return (
    <div className="glass rounded-2xl p-3 sm:p-4 min-w-0">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-foreground/50 truncate">{label}</p>
      <p className={cn("text-xl sm:text-2xl font-bold font-poppins tabular-nums mt-0.5", tone === "bad" && "text-red-600", tone === "warn" && "text-amber-600")}>{value}</p>
      {sub && <p className="text-[11px] text-foreground/55 truncate">{sub}</p>}
    </div>
  )
}

export function SummaryStats({ summary }: { summary: RiskSummary }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 sm:gap-3">
      <Stat label="Open risks" value={summary.risks_open} />
      <Stat label="Issues" value={summary.issues_open} tone={summary.issues_open ? "bad" : undefined} sub="already happening" />
      <Stat label="High (15+)" value={summary.high} tone={summary.high ? "bad" : undefined} />
      <Stat label="Actions overdue" value={summary.actions_overdue} tone={summary.actions_overdue ? "warn" : undefined} sub={`${summary.actions_open} open`} />
      <Stat label="Reviews due" value={summary.reviews_due} tone={summary.reviews_due ? "warn" : undefined} />
      <Stat label="No owner" value={summary.no_owner} tone={summary.no_owner ? "warn" : undefined} />
    </div>
  )
}

/* ------------------------------------------------------------------ one row */

const STATUS_PILL: Record<RiskStatus, string> = {
  open: "bg-foreground/5 text-foreground/70 border-foreground/15",
  mitigating: "bg-sky-500/10 text-sky-700 border-sky-500/30 dark:text-sky-300",
  closed: "bg-emerald-500/10 text-emerald-700 border-emerald-500/30 dark:text-emerald-300",
}

export function RiskRow({ risk, showProject, onOpen }: { risk: Risk; showProject?: boolean; onOpen: () => void }) {
  const done = risk.actions.length - risk.actions_open
  return (
    <li>
      <button type="button" onClick={onOpen} className="w-full text-left glass rounded-xl p-3 flex gap-3 items-start hover:border-primary/40">
        <ScoreBadge score={risk.score} title={`${risk.probability} × ${risk.impact}`} />
        <span className="flex-1 min-w-0">
          <span className="flex flex-wrap items-center gap-1.5">
            {showProject && <span className="text-[11px] font-mono text-foreground/50">{risk.project_code}</span>}
            <span className={cn("font-medium", risk.status === "closed" && "line-through text-foreground/50")}>{risk.title}</span>
            {risk.kind === "issue" && <Pill className="bg-red-500/10 text-red-700 border-red-500/30 dark:text-red-300">Issue</Pill>}
            {risk.status !== "open" && <Pill className={STATUS_PILL[risk.status]}>{RISK_STATUS[risk.status]}</Pill>}
            {risk.common_risk && (
              <span title={`From the common register: ${risk.common_risk_title}`} className="inline-flex items-center gap-1 text-[11px] text-primary">
                <Library className="h-3 w-3" />
                common
              </span>
            )}
          </span>
          <span className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-foreground/55 mt-1">
            <span>{risk.category_label}</span>
            <span>{RISK_RESPONSES[risk.response]}</span>
            {risk.target_score !== null && (
              <span className="inline-flex items-center gap-1">
                {risk.score} <ArrowRight className="h-3 w-3" /> {risk.target_score} target
              </span>
            )}
            <span className={cn(!risk.owner && "text-amber-600")}>{risk.owner ? risk.owner.name : "No owner"}</span>
          </span>
          <span className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs mt-0.5">
            {risk.actions.length > 0 && (
              <span className={cn("inline-flex items-center gap-1", risk.actions_overdue ? "text-red-600 font-medium" : "text-foreground/55")}>
                <ClipboardCheck className="h-3.5 w-3.5" />
                {done}/{risk.actions.length} actions{risk.actions_overdue ? ` · ${risk.actions_overdue} overdue` : ""}
              </span>
            )}
            {risk.due_date && risk.status !== "closed" && (
              <span className={cn("inline-flex items-center gap-1", risk.review_due ? "text-red-600 font-medium" : "text-foreground/55")}>
                <CalendarClock className="h-3.5 w-3.5" />
                review {fmtDate(risk.due_date)}
              </span>
            )}
          </span>
        </span>
      </button>
    </li>
  )
}

/* ------------------------------------------------------------------ the action plan */

function ActionPlan({ risk }: { risk: Risk }) {
  const { toast } = useToast()
  const { can } = usePermissions()
  const manage = can("delivery.manage")
  const save = useSave<RiskAction>("risk-actions")
  const [editing, setEditing] = useState<RiskAction | "new" | null>(null)
  const toggle = (a: RiskAction) =>
    save.mutate(
      { id: a.id, data: { status: a.status === "done" ? "todo" : "done" } },
      { onError: (error) => toast({ variant: "destructive", title: "Not saved", description: serverMessage(error, "Please try again.") }) },
    )
  return (
    <section>
      <div className="flex items-center justify-between mb-2">
        <h3 className="font-semibold">Action plan</h3>
        {manage && (
          <button type="button" onClick={() => setEditing("new")} className="text-sm text-primary font-medium inline-flex items-center gap-1 min-h-9">
            <Plus className="h-4 w-4" />
            Add action
          </button>
        )}
      </div>
      {risk.actions.length === 0 ? (
        <p className="text-sm text-foreground/55">No actions yet: who does what, by when, to make it less likely or smaller.</p>
      ) : (
        <ul className="space-y-1.5">
          {[...risk.actions]
            .sort((x, y) => Number(x.status === "done") - Number(y.status === "done") || (x.due_date ?? "9999").localeCompare(y.due_date ?? "9999"))
            .map((a) => (
              <li key={a.id} className="flex items-start gap-2 rounded-xl bg-foreground/[0.03] px-2 py-1.5">
                <button
                  type="button"
                  disabled={!manage || save.isPending}
                  onClick={() => toggle(a)}
                  aria-label={a.status === "done" ? `Mark ${a.title} not done` : `Mark ${a.title} done`}
                  className="p-1 text-foreground/50 hover:text-primary disabled:opacity-50"
                >
                  {a.status === "done" ? <CheckCircle2 className="h-5 w-5 text-emerald-600" /> : <Circle className="h-5 w-5" />}
                </button>
                <button type="button" disabled={!manage} onClick={() => setEditing(a)} className="flex-1 min-w-0 text-left py-0.5">
                  <span className={cn("block text-sm", a.status === "done" && "line-through text-foreground/50")}>{a.title}</span>
                  <span className="block text-xs text-foreground/55">
                    {a.owner ? a.owner.name : "No one yet"}
                    {a.due_date && <span className={cn(a.overdue && "text-red-600 font-medium")}> · by {fmtDate(a.due_date)}</span>}
                    {a.status === "in_progress" && " · in progress"}
                    {a.done_on && ` · done ${fmtDate(a.done_on)}`}
                  </span>
                </button>
              </li>
            ))}
        </ul>
      )}
      {editing && (
        <FormSheet
          resource="risk-actions"
          title={editing === "new" ? "Add an action" : "Action"}
          description={risk.title}
          fields={riskActionFields}
          initial={editing === "new" ? { status: "todo" } : toValues(riskActionFields, editing as unknown as Values)}
          recordId={editing === "new" ? undefined : editing.id}
          extra={editing === "new" ? { risk: risk.id } : undefined}
          deleteText="The action is removed from the plan."
          onClose={() => setEditing(null)}
        />
      )}
    </section>
  )
}

/* ------------------------------------------------------------------ reviews */

function History({ risk }: { risk: Risk }) {
  const { data = [], isLoading } = useRiskHistory(risk.id)
  if (isLoading) return <ListSkeleton rows={2} />
  return (
    <section>
      <h3 className="font-semibold mb-2">Reviews</h3>
      {data.length > 1 && (
        <p className="text-xs text-foreground/55 mb-2">
          Score over time:{" "}
          {[...data]
            .reverse()
            .map((u) => u.score)
            .join(" → ")}
        </p>
      )}
      <ol className="space-y-2 border-l border-border pl-4">
        {data.map((u) => (
          <li key={u.id} className="relative">
            <span className={cn("absolute -left-[22px] top-1 h-3 w-3 rounded-full", scoreClass(u.score))} />
            <p className="text-xs text-foreground/55">
              {new Date(u.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })} · {u.user?.name ?? "System"} · score {u.score} (
              {u.probability}×{u.impact}) · {u.kind === "issue" ? "issue" : RISK_STATUS[u.status].toLowerCase()}
            </p>
            {u.note && <p className="text-sm">{u.note}</p>}
          </li>
        ))}
      </ol>
    </section>
  )
}

function ReviewDialog({ risk, onClose }: { risk: Risk; onClose: () => void }) {
  const { toast } = useToast()
  const act = useAction<Risk>("risks")
  const [note, setNote] = useState("")
  const [probability, setProbability] = useState(String(risk.probability))
  const [impact, setImpact] = useState(String(risk.impact))
  const [status, setStatus] = useState<string>(risk.status)
  const [next, setNext] = useState("")
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    act.mutate(
      { id: risk.id, action: "review", body: { note: note.trim(), probability: Number(probability), impact: Number(impact), status, ...(next ? { due_date: next } : {}) } },
      {
        onSuccess: () => {
          toast({ title: "Review saved ✅" })
          onClose()
        },
        onError: (error) => toast({ variant: "destructive", title: "Not saved", description: validationMessage(error) ?? serverMessage(error, "Please try again.") }),
      },
    )
  }
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Review: {risk.title}</DialogTitle>
          <DialogDescription>What changed since the last review? The new score is kept in its history.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <label className="block">
            <span className="block text-sm font-medium mb-1.5">What changed *</span>
            <textarea
              required
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className={cn(inputClass, "text-sm")}
              placeholder="e.g. The client sent half of the data; the rest promised Friday"
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="block text-sm font-medium mb-1.5">Probability</span>
              <select value={probability} onChange={(e) => setProbability(e.target.value)} className={inputClass}>
                {Object.entries(PROBABILITY).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="block text-sm font-medium mb-1.5">Impact</span>
              <select value={impact} onChange={(e) => setImpact(e.target.value)} className={inputClass}>
                {Object.entries(IMPACT).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="block text-sm font-medium mb-1.5">Status</span>
              <select value={status} onChange={(e) => setStatus(e.target.value)} className={inputClass}>
                {Object.entries(RISK_STATUS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="block text-sm font-medium mb-1.5">Next review</span>
              <input type="date" value={next} onChange={(e) => setNext(e.target.value)} className={inputClass} />
            </label>
          </div>
          <p className="text-sm text-foreground/60">
            New score: <strong>{Number(probability) * Number(impact)}</strong> (was {risk.score})
          </p>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} className="h-11 px-4 rounded-xl glass font-medium">
              Cancel
            </button>
            <button type="submit" disabled={act.isPending} className={buttonPrimary}>
              {act.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              Save review
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/* ------------------------------------------------------------------ one risk in full */

function Block({ label, children }: { label: string; children: React.ReactNode }) {
  if (!children) return null
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wider text-foreground/50">{label}</p>
      <p className="text-sm whitespace-pre-line mt-0.5">{children}</p>
    </div>
  )
}

/** A risk's details, action plan and reviews; edit, review, mark as happened, add to the common register. */
export function RiskSheet({ risk, phases = [], onClose }: { risk: Risk; phases?: Phase[]; onClose: () => void }) {
  const { toast } = useToast()
  const { can } = usePermissions()
  const manage = can("delivery.manage")
  const act = useAction("risks")
  const [editing, setEditing] = useState(false)
  const [reviewing, setReviewing] = useState(false)
  const fields = riskFields(phases.map((p) => ({ id: p.id, name: p.name })))
  const run = (action: string, title: string, body: Record<string, unknown> = {}) =>
    act.mutate(
      { id: risk.id, action, body },
      {
        onSuccess: () => toast({ title }),
        onError: (error) => toast({ variant: "destructive", title: "Not done", description: validationMessage(error) ?? serverMessage(error, "Please try again.") }),
      },
    )
  return (
    <>
      <Sheet open onOpenChange={(o) => !o && onClose()}>
        <SheetContent side="right" className="w-full sm:max-w-2xl overflow-y-auto">
          <SheetHeader className="mb-4 text-left pr-10">
            <p className="text-xs font-mono text-foreground/50">
              <Link to={`/admin/delivery/${risk.project}?tab=risks`} className="hover:text-primary">
                {risk.project_code} · {risk.project_name}
              </Link>
              {risk.phase_name && ` · ${risk.phase_name}`}
            </p>
            <SheetTitle className="flex items-start gap-3">
              <ScoreBadge score={risk.score} />
              <span>{risk.title}</span>
            </SheetTitle>
            <SheetDescription className="flex flex-wrap gap-1.5 items-center">
              {risk.kind === "issue" ? (
                <Pill className="bg-red-500/10 text-red-700 border-red-500/30 dark:text-red-300">Issue since {risk.occurred_on ? fmtDate(risk.occurred_on) : "—"}</Pill>
              ) : (
                <Pill className="bg-foreground/5 text-foreground/70 border-foreground/15">Risk</Pill>
              )}
              <Pill className={STATUS_PILL[risk.status]}>{RISK_STATUS[risk.status]}</Pill>
              <span className="text-xs">
                {risk.category_label} · {RISK_RESPONSES[risk.response]} · probability {risk.probability} × impact {risk.impact}
                {risk.target_score !== null && ` · target ${risk.target_score}`}
              </span>
            </SheetDescription>
          </SheetHeader>

          {manage && (
            <div className="flex flex-wrap gap-2 mb-5">
              <button type="button" onClick={() => setReviewing(true)} className={buttonGhost}>
                <CalendarClock className="h-4 w-4" />
                Review
              </button>
              <button type="button" onClick={() => setEditing(true)} className={buttonGhost}>
                <Pencil className="h-4 w-4" />
                Edit
              </button>
              {risk.kind === "risk" && (
                <button
                  type="button"
                  disabled={act.isPending}
                  onClick={() => run("occurred", "It is now an issue: use the fallback plan")}
                  className={cn(buttonGhost, "text-red-600")}
                >
                  <Flame className="h-4 w-4" />
                  It happened
                </button>
              )}
              {can("delivery.approve") && !risk.common_risk && (
                <button
                  type="button"
                  disabled={act.isPending}
                  onClick={() => run("make_common", "Added to the common risk register ✅")}
                  className={buttonGhost}
                  title="Other projects will meet this too"
                >
                  <BookmarkPlus className="h-4 w-4" />
                  Add to common risks
                </button>
              )}
            </div>
          )}
          {risk.common_risk && (
            <Link
              to={`/admin/delivery/risks/common/${risk.common_risk}`}
              className="mb-5 flex items-center gap-2 rounded-xl border border-primary/25 bg-primary/5 px-3 py-2 text-sm text-primary"
            >
              <Library className="h-4 w-4 flex-shrink-0" />
              <span className="flex-1">Common risk “{risk.common_risk_title}”: see it in every project and the lessons learned</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          )}

          <div className="space-y-5">
            <div className="grid sm:grid-cols-2 gap-4">
              <Block label="Cause and effect">{risk.description}</Block>
              <Block label="Early warning signs">{risk.triggers}</Block>
              <Block label="Plan to prevent it">{risk.mitigation}</Block>
              <Block label="If it happens">{risk.contingency}</Block>
              <Block label="Owner">{risk.owner?.name ?? "No owner yet"}</Block>
              <Block label="Next review">{risk.due_date ? fmtDate(risk.due_date) : "Not set"}</Block>
            </div>
            <ActionPlan risk={risk} />
            <History risk={risk} />
            <p className="text-xs text-foreground/50">
              Raised {fmtDate(risk.created_at.slice(0, 10))}
              {risk.raised_by && ` by ${risk.raised_by.name}`}
              {risk.closed_on && ` · closed ${fmtDate(risk.closed_on)}`}
            </p>
          </div>
        </SheetContent>
      </Sheet>
      {reviewing && <ReviewDialog risk={risk} onClose={() => setReviewing(false)} />}
      {editing && (
        <FormSheet
          resource="risks"
          title={`Edit ${risk.title}`}
          fields={fields}
          initial={{
            ...toValues(fields, risk as unknown as Values),
            probability: String(risk.probability),
            impact: String(risk.impact),
            target_probability: risk.target_probability ? String(risk.target_probability) : "",
            target_impact: risk.target_impact ? String(risk.target_impact) : "",
            phase: risk.phase ? String(risk.phase) : "",
          }}
          recordId={risk.id}
          deleteText="It is removed with its actions and reviews. To keep it on record, close it instead."
          onClose={() => setEditing(false)}
          onSaved={() => undefined}
        />
      )}
    </>
  )
}

/* ------------------------------------------------------------------ raising a risk */

/** Pick a common risk (its plan and standard actions come along) or write a new one. */
export function RaiseRisk({ project, phases, taken, onClose }: { project: string; phases: Phase[]; taken: number[]; onClose: () => void }) {
  const { data = [], isLoading } = useCommonRisks(true)
  const [q, setQ] = useState("")
  const [form, setForm] = useState<{ common?: CommonRisk } | null>(null)
  const fields = riskFields(phases.map((p) => ({ id: p.id, name: p.name })))
  const term = q.trim().toLowerCase()
  const shown = data.filter((c) => !term || c.title.toLowerCase().includes(term) || c.category_label.toLowerCase().includes(term) || c.description.toLowerCase().includes(term))

  if (form) {
    const c = form.common
    return (
      <FormSheet
        resource="risks"
        title={c ? `Raise “${c.title}”` : "Add a risk or issue"}
        description={
          c
            ? `Its plan and ${c.standard_actions.length} standard action(s) come from the common register; score it for this project.`
            : "Write it as cause → what may happen → effect."
        }
        fields={fields}
        initial={
          c
            ? {
                ...riskDefaults(),
                title: c.title,
                category: c.category,
                description: c.description,
                triggers: c.triggers,
                response: c.response,
                mitigation: c.mitigation,
                contingency: c.contingency,
                probability: String(c.probability),
                impact: String(c.impact),
              }
            : riskDefaults()
        }
        extra={{ project, ...(c ? { common_risk: c.id } : {}) }}
        onClose={onClose}
      />
    )
  }
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add a risk</DialogTitle>
          <DialogDescription>Most risks have been met before: pick one from the common register to bring its plan and actions, or write a new one.</DialogDescription>
        </DialogHeader>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-foreground/40" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a common risk" className={cn(inputClass, "pl-10")} />
          </div>
          <button type="button" onClick={() => setForm({})} className={cn(buttonGhost, "h-11 whitespace-nowrap")}>
            <Plus className="h-4 w-4" />
            New risk
          </button>
        </div>
        {isLoading ? (
          <ListSkeleton rows={3} />
        ) : (
          <ul className="space-y-2">
            {[...shown]
              .sort((x, y) => Number(taken.includes(x.id)) - Number(taken.includes(y.id)))
              .map((c) => {
                const has = taken.includes(c.id)
                return (
                  <li key={c.id}>
                    <button
                      type="button"
                      disabled={has}
                      onClick={() => setForm({ common: c })}
                      className="w-full text-left rounded-xl border border-foreground/15 p-3 flex gap-3 items-start enabled:hover:border-primary/40 disabled:opacity-50"
                    >
                      <ScoreBadge score={c.score} className="h-8 w-8 text-sm" />
                      <span className="flex-1 min-w-0">
                        <span className="block font-medium text-sm">{c.title}</span>
                        <span className="block text-xs text-foreground/55 mt-0.5">
                          {c.category_label} · {c.standard_actions.length} action(s) · {has ? "already open in this project" : `in ${c.stats.projects} project(s)`}
                        </span>
                      </span>
                    </button>
                  </li>
                )
              })}
            {!shown.length && <li className="text-sm text-foreground/60">Nothing matches. Write a new risk instead.</li>}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  )
}

/* ------------------------------------------------------------------ a project's register */

export function ProjectRisks({ project, phases }: { project: string; phases: Phase[] }) {
  const { can } = usePermissions()
  const { data = [], isLoading } = useRisks({ project })
  const { data: summary } = useRiskSummary(project)
  const [view, setView] = useState<View>("open")
  const [cell, setCell] = useState<string | null>(null)
  const [openId, setOpenId] = useState<number | null>(null)
  const [adding, setAdding] = useState(false)
  const shown = filterRisks(data, view, cell)
  const open = data.find((r) => r.id === openId)
  const taken = data.filter((r) => r.common_risk && r.status !== "closed").map((r) => r.common_risk as number)

  return (
    <section className="space-y-4">
      {summary && <SummaryStats summary={summary} />}
      <div className="grid lg:grid-cols-[minmax(0,1fr)_300px] gap-4 items-start">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <FilterTabs
              value={view}
              onChange={(v) => setView(v)}
              options={[
                { id: "open", label: "Open" },
                { id: "issues", label: "Issues" },
                { id: "closed", label: "Closed" },
                { id: "all", label: "All" },
              ]}
            />
            <div className="flex gap-2">
              <Link to="/admin/delivery/risks" className={buttonGhost}>
                <Library className="h-4 w-4" />
                Risk register
              </Link>
              {can("delivery.manage") && (
                <button type="button" onClick={() => setAdding(true)} className={buttonGhost}>
                  <Plus className="h-4 w-4" />
                  Add risk
                </button>
              )}
            </div>
          </div>
          {cell && (
            <button type="button" onClick={() => setCell(null)} className="mb-2 text-xs text-primary">
              Showing probability {cell.split("-")[0]} × impact {cell.split("-")[1]} only · show all
            </button>
          )}
          {isLoading ? (
            <ListSkeleton rows={3} />
          ) : !shown.length ? (
            <EmptyState
              title={view === "closed" ? "Nothing closed yet" : "Nothing open"}
              text="Write down what could go wrong early: late client data, unclear requirements, a key person away..."
            />
          ) : (
            <ul className="space-y-2">
              {shown.map((r) => (
                <RiskRow key={r.id} risk={r} onOpen={() => setOpenId(r.id)} />
              ))}
            </ul>
          )}
        </div>
        {summary && (
          <aside className="glass rounded-2xl p-4">
            <p className="font-semibold text-sm mb-1 flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-500" />
              Heat map
            </p>
            <p className="text-xs text-foreground/55 mb-3">Open risks by probability × impact. 15+ is high and turns the project “at risk”.</p>
            <HeatMap heat={summary.heat} picked={cell} onPick={setCell} />
          </aside>
        )}
      </div>
      {open && <RiskSheet risk={open} phases={phases} onClose={() => setOpenId(null)} />}
      {adding && <RaiseRisk project={project} phases={phases} taken={taken} onClose={() => setAdding(false)} />}
    </section>
  )
}
