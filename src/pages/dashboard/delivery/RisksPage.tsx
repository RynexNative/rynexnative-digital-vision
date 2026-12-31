import { useState } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { ArrowLeft, CheckCircle2, Circle, Plus } from "lucide-react"
import { usePermissions } from "@/features/dashboard/access"
import { buttonGhost, inputClass } from "@/features/dashboard/styles"
import { EmptyState, ErrorState, FilterTabs, ListSkeleton, PageHeader, Pill, SearchInput } from "@/features/dashboard/ui"
import { useCommonRisks, useRiskActions, useRisks, useRiskSummary, useSave, useTemplates } from "@/features/delivery/api"
import { commonRiskFields } from "@/features/delivery/fields"
import { FormSheet } from "@/features/delivery/FormSheet"
import { HeatMap, RiskRow, RiskSheet, ScoreBadge, SummaryStats } from "@/features/delivery/risks"
import { filterRisks, scoreClass } from "@/features/delivery/risk-utils"
import { RISK_CATEGORIES, RISK_RESPONSES, fmtDate, todayIso, type CommonRisk, type Risk, type RiskAction, type RiskCategory } from "@/features/delivery/types"
import { useToast } from "@/hooks/use-toast"
import { serverMessage } from "@/lib/api"
import { cn } from "@/lib/utils"

type Tab = "register" | "actions" | "common"

/* ------------------------------------------------------------------ every project's risks */

function Register() {
  const { data: summary } = useRiskSummary()
  const { data = [], isLoading, isError, refetch } = useRisks({ status: "open", open_projects: "1" })
  const [cell, setCell] = useState<string | null>(null)
  const [category, setCategory] = useState("")
  const [only, setOnly] = useState<"all" | "high" | "issues" | "late">("all")
  const [q, setQ] = useState("")
  const [openId, setOpenId] = useState<number | null>(null)
  const [grouped, setGrouped] = useState(true)
  const term = q.trim().toLowerCase()
  const shown = filterRisks(data, "open", cell)
    .filter((r) => !category || r.category === category)
    .filter((r) => (only === "high" ? r.score >= 15 : only === "issues" ? r.kind === "issue" : only === "late" ? r.actions_overdue > 0 || r.review_due : true))
    .filter((r) => !term || r.title.toLowerCase().includes(term) || r.project_code.toLowerCase().includes(term) || r.project_name.toLowerCase().includes(term))
  const open = data.find((r) => r.id === openId)
  if (isError) return <ErrorState onRetry={() => refetch()} />
  return (
    <div className="space-y-4">
      {summary && <SummaryStats summary={summary} />}
      <div className="grid lg:grid-cols-[minmax(0,1fr)_320px] gap-4 items-start">
        <div className="min-w-0">
          <div className="flex flex-col sm:flex-row gap-2 mb-3">
            <SearchInput value={q} onChange={setQ} placeholder="Risk, project code or name" />
            <select value={category} onChange={(e) => setCategory(e.target.value)} className={cn(inputClass, "sm:w-56 h-11 py-0")}>
              <option value="">All categories</option>
              {Object.entries(RISK_CATEGORIES).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
          <div className="mb-3 flex flex-wrap gap-2 justify-between">
            <FilterTabs
              value={grouped ? "grouped" : "each"}
              onChange={(v) => setGrouped(v === "grouped")}
              options={[
                { id: "grouped", label: "Same risk together" },
                { id: "each", label: "Each project" },
              ]}
            />
            <FilterTabs
              value={only}
              onChange={setOnly}
              options={[
                { id: "all", label: "All open" },
                { id: "high", label: "High" },
                { id: "issues", label: "Issues" },
                { id: "late", label: "Late actions or reviews" },
              ]}
            />
          </div>
          {cell && (
            <button type="button" onClick={() => setCell(null)} className="mb-2 text-xs text-primary">
              Showing probability {cell.split("-")[0]} × impact {cell.split("-")[1]} only · show all
            </button>
          )}
          {isLoading ? (
            <ListSkeleton rows={4} />
          ) : !shown.length ? (
            <EmptyState title="Nothing here" text="No open risk matches." />
          ) : (
            <ul className="space-y-2">
              {grouped
                ? groupRisks(shown).map((g) =>
                    g.length === 1 ? (
                      <RiskRow key={g[0].id} risk={g[0]} showProject onOpen={() => setOpenId(g[0].id)} />
                    ) : (
                      <RiskGroup key={`c${g[0].common_risk}`} risks={g} onOpen={setOpenId} />
                    ),
                  )
                : shown.map((r) => <RiskRow key={r.id} risk={r} showProject onOpen={() => setOpenId(r.id)} />)}
            </ul>
          )}
        </div>
        {summary && (
          <aside className="space-y-4">
            <div className="glass rounded-2xl p-4">
              <p className="font-semibold text-sm mb-3">Heat map, all open projects</p>
              <HeatMap heat={summary.heat} picked={cell} onPick={setCell} />
            </div>
            <div className="glass rounded-2xl p-4">
              <p className="font-semibold text-sm mb-3">By category</p>
              <ul className="space-y-2">
                {summary.by_category.map((c) => (
                  <li key={c.category}>
                    <button type="button" onClick={() => setCategory(category === c.category ? "" : c.category)} className="w-full text-left">
                      <span className="flex justify-between text-xs mb-1">
                        <span className={cn(category === c.category && "text-primary font-semibold")}>{c.label}</span>
                        <span className="tabular-nums text-foreground/60">{c.count}</span>
                      </span>
                      <span className="block h-1.5 rounded-full bg-foreground/10 overflow-hidden">
                        <span className="block h-full bg-primary rounded-full" style={{ width: `${(c.count / Math.max(...summary.by_category.map((x) => x.count))) * 100}%` }} />
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </aside>
        )}
      </div>
      {open && <RiskSheet risk={open} onClose={() => setOpenId(null)} />}
    </div>
  )
}

/** The same common risk in several projects stays together, highest score first */
function groupRisks(risks: Risk[]) {
  const groups = new Map<string, Risk[]>()
  for (const r of risks) {
    const k = r.common_risk ? `c${r.common_risk}` : `r${r.id}`
    groups.set(k, [...(groups.get(k) ?? []), r])
  }
  return [...groups.values()].sort((a, b) => b[0].score - a[0].score)
}

function RiskGroup({ risks, onOpen }: { risks: Risk[]; onOpen: (id: number) => void }) {
  const top = risks[0]
  const late = risks.reduce((n, r) => n + r.actions_overdue, 0)
  return (
    <li className="glass rounded-xl p-3">
      <div className="flex gap-3 items-start">
        <ScoreBadge score={top.score} title="Highest score among the projects" />
        <div className="flex-1 min-w-0">
          <Link to={`/admin/delivery/risks/common/${top.common_risk}`} className="font-medium hover:text-primary">
            {top.common_risk_title}
          </Link>
          <p className="text-xs text-foreground/55 mt-0.5">
            {top.category_label} · open in {risks.length} projects
            {late > 0 && <span className="text-red-600 font-medium"> · {late} action(s) overdue</span>}
          </p>
          <div className="flex flex-wrap gap-1.5 mt-2">
            {risks.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => onOpen(r.id)}
                title={`${r.project_name}: ${r.title}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-foreground/15 pl-1 pr-2.5 py-0.5 text-xs hover:border-primary/40"
              >
                <span className={cn("h-5 min-w-5 px-1 rounded-full text-[10px] font-bold flex items-center justify-center", scoreClass(r.score))}>{r.score}</span>
                <span className="font-mono">{r.project_code}</span>
                {r.kind === "issue" && <span className="text-red-600 font-semibold">issue</span>}
              </button>
            ))}
          </div>
        </div>
      </div>
    </li>
  )
}

/* ------------------------------------------------------------------ the action plan across projects */

function Actions() {
  const { toast } = useToast()
  const { can } = usePermissions()
  const [mine, setMine] = useState(false)
  const [allUndated, setAllUndated] = useState(false)
  const { data = [], isLoading, isError, refetch } = useRiskActions({ open: "1", ...(mine ? { mine: "1" } : {}) })
  const save = useSave<RiskAction>("risk-actions")
  const today = todayIso()
  const week = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10)
  const groups: [string, RiskAction[]][] = [
    ["Overdue", data.filter((a) => a.overdue)],
    ["Due this week", data.filter((a) => a.due_date && a.due_date >= today && a.due_date <= week)],
    ["Later", data.filter((a) => a.due_date && a.due_date > week)],
    ["No date", data.filter((a) => !a.due_date)],
  ]
  if (isError) return <ErrorState onRetry={() => refetch()} />
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <p className="text-sm text-foreground/60 max-w-xl">Every open step of every risk's action plan, in open projects. Tick one when it is done.</p>
        <FilterTabs
          value={mine ? "mine" : "all"}
          onChange={(v) => setMine(v === "mine")}
          options={[
            { id: "all", label: "Everyone" },
            { id: "mine", label: "Mine" },
          ]}
        />
      </div>
      {isLoading ? (
        <ListSkeleton rows={4} />
      ) : !data.length ? (
        <EmptyState title="No open actions" text="Actions are added from each risk's action plan." />
      ) : (
        <div className="space-y-5">
          {groups
            .filter(([, rows]) => rows.length)
            .map(([label, rows]) => (
              <section key={label}>
                <h3 className={cn("text-sm font-semibold mb-2", label === "Overdue" && "text-red-600")}>
                  {label} · {rows.length}
                </h3>
                <ul className="glass rounded-2xl divide-y divide-border">
                  {(label === "No date" && !allUndated ? rows.slice(0, 6) : rows).map((a) => (
                    <li key={a.id} className="flex items-start gap-2 p-3">
                      <button
                        type="button"
                        disabled={!can("delivery.manage") || save.isPending}
                        onClick={() =>
                          save.mutate(
                            { id: a.id, data: { status: "done" } },
                            {
                              onSuccess: () => toast({ title: "Done ✅" }),
                              onError: (error) => toast({ variant: "destructive", title: "Not saved", description: serverMessage(error, "Please try again.") }),
                            },
                          )
                        }
                        aria-label={`Mark ${a.title} done`}
                        className="p-1 text-foreground/50 hover:text-primary disabled:opacity-50"
                      >
                        {a.status === "done" ? <CheckCircle2 className="h-5 w-5 text-emerald-600" /> : <Circle className="h-5 w-5" />}
                      </button>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium">{a.title}</p>
                        <p className="text-xs text-foreground/55">
                          <Link to={`/admin/delivery/${a.project}?tab=risks`} className="font-mono hover:text-primary">
                            {a.project_code}
                          </Link>{" "}
                          · {a.risk_title}
                        </p>
                      </div>
                      <div className="text-right text-xs flex-shrink-0">
                        <p className={cn(a.overdue ? "text-red-600 font-semibold" : "text-foreground/60")}>{a.due_date ? fmtDate(a.due_date) : "—"}</p>
                        <p className="text-foreground/55">{a.owner?.name ?? "No one"}</p>
                        {a.status === "in_progress" && <Pill className="bg-sky-500/10 text-sky-700 border-sky-500/30 mt-1">In progress</Pill>}
                      </div>
                    </li>
                  ))}
                </ul>
                {label === "No date" && rows.length > 6 && (
                  <button type="button" onClick={() => setAllUndated(!allUndated)} className="mt-2 text-sm text-primary font-medium min-h-9">
                    {allUndated ? "Show fewer" : `Show all ${rows.length} (give them a date from each risk's action plan)`}
                  </button>
                )}
              </section>
            ))}
        </div>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ the common register */

function CommonRegister() {
  const { can } = usePermissions()
  const { data = [], isLoading, isError, refetch } = useCommonRisks()
  const { data: templates = [] } = useTemplates()
  const [adding, setAdding] = useState(false)
  const [q, setQ] = useState("")
  const [category, setCategory] = useState<RiskCategory | "">("")
  const term = q.trim().toLowerCase()
  const shown = data.filter((c) => (!category || c.category === category) && (!term || c.title.toLowerCase().includes(term) || c.description.toLowerCase().includes(term)))
  if (isLoading) return <ListSkeleton rows={4} />
  if (isError) return <ErrorState onRetry={() => refetch()} />
  return (
    <div>
      <div className="flex flex-col sm:flex-row gap-2 sm:items-center justify-between mb-4">
        <p className="text-sm text-foreground/60 max-w-xl">
          A risk we meet again and again, written once with the plan that works. Each project that faces it gets its own copy to score and handle; here you see all of them
          together.
        </p>
        {can("delivery.manage") && (
          <button type="button" onClick={() => setAdding(true)} className={buttonGhost}>
            <Plus className="h-4 w-4" />
            New common risk
          </button>
        )}
      </div>
      <div className="flex flex-col sm:flex-row gap-2 mb-4">
        <SearchInput value={q} onChange={setQ} placeholder="Find a common risk" />
        <select value={category} onChange={(e) => setCategory(e.target.value as RiskCategory | "")} className={cn(inputClass, "sm:w-56 h-11 py-0")}>
          <option value="">All categories</option>
          {Object.entries(RISK_CATEGORIES).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </div>
      <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
        {shown.map((c) => (
          <Link key={c.id} to={`/admin/delivery/risks/common/${c.id}`} className={cn("glass rounded-2xl p-4 flex gap-3 hover:border-primary/40", !c.is_active && "opacity-60")}>
            <ScoreBadge score={c.score} title="Usual score" />
            <div className="min-w-0 flex-1">
              <p className="font-semibold leading-snug">{c.title}</p>
              <p className="text-xs text-foreground/55 mt-0.5">
                {c.category_label} · {RISK_RESPONSES[c.response]}
              </p>
              <div className="flex flex-wrap gap-1.5 mt-2">
                <Pill className="bg-foreground/5 text-foreground/70 border-foreground/15">
                  {c.stats.projects} project{c.stats.projects === 1 ? "" : "s"}
                </Pill>
                {c.stats.open > 0 && <Pill className="bg-amber-500/10 text-amber-700 border-amber-500/30 dark:text-amber-300">{c.stats.open} open</Pill>}
                {c.stats.occurred > 0 && <Pill className="bg-red-500/10 text-red-700 border-red-500/30 dark:text-red-300">happened {c.stats.occurred}×</Pill>}
                {c.stats.highest_score !== null && <Pill className="bg-foreground/5 text-foreground/70 border-foreground/15">highest {c.stats.highest_score}</Pill>}
              </div>
              {c.template_names.length > 0 && <p className="text-[11px] text-foreground/50 mt-2">Auto-added for: {c.template_names.join(", ")}</p>}
            </div>
          </Link>
        ))}
      </div>
      {!shown.length && <EmptyState title="Nothing matches" />}
      {adding && (
        <FormSheet<CommonRisk>
          resource="common-risks"
          title="New common risk"
          description="Write it once with the plan that works; raise it in any project."
          fields={commonRiskFields(templates)}
          initial={{ category: "technical", response: "reduce", probability: "3", impact: "3", is_active: true, templates: [], standard_actions: "" }}
          onClose={() => setAdding(false)}
        />
      )}
    </div>
  )
}

/** Risk management across projects: the register, the action plan, and the common risks. */
export default function RisksPage() {
  const [params, setParams] = useSearchParams()
  const tab = (params.get("tab") as Tab) || "register"
  return (
    <div>
      <Link to="/admin/delivery" className="inline-flex items-center gap-1.5 min-h-11 -my-2 pr-3 text-sm text-foreground/60 hover:text-foreground mb-2">
        <ArrowLeft className="h-4 w-4" />
        Projects
      </Link>
      <PageHeader title="Risk register" subtitle="Every project's risks and issues in one place, the actions to deal with them, and the risks we meet again and again." />
      <div className="mb-5">
        <FilterTabs
          value={tab}
          onChange={(v) => setParams(v === "register" ? {} : { tab: v }, { replace: true })}
          options={[
            { id: "register", label: "Across projects" },
            { id: "actions", label: "Action plan" },
            { id: "common", label: "Common risks" },
          ]}
        />
      </div>
      {tab === "register" && <Register />}
      {tab === "actions" && <Actions />}
      {tab === "common" && <CommonRegister />}
    </div>
  )
}
