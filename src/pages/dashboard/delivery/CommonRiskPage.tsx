import { useState } from "react"
import { Link, useNavigate, useParams } from "react-router-dom"
import { ArrowLeft, ClipboardList, Loader2, Pencil, Send } from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { usePermissions } from "@/features/dashboard/access"
import { buttonGhost, buttonPrimary, inputClass } from "@/features/dashboard/styles"
import { EmptyState, ErrorState, ListSkeleton, Pill } from "@/features/dashboard/ui"
import { useAction, useCommonRisk, useCommonRiskOccurrences, useProjects, useTemplates } from "@/features/delivery/api"
import { commonRiskFields } from "@/features/delivery/fields"
import { FormSheet, toValues, type Values } from "@/features/delivery/FormSheet"
import { RiskRow, RiskSheet, ScoreBadge, Stat } from "@/features/delivery/risks"
import { IMPACT, PROBABILITY, RISK_RESPONSES, type CommonRisk, type Risk } from "@/features/delivery/types"
import { useToast } from "@/hooks/use-toast"
import { serverMessage, validationMessage } from "@/lib/api"
import { cn } from "@/lib/utils"

function AddToProjects({ common, taken, onClose }: { common: CommonRisk; taken: string[]; onClose: () => void }) {
  const { toast } = useToast()
  const { data: projects = [], isLoading } = useProjects({ status: "open" })
  const act = useAction<{ added: string[]; skipped: string[] }>("common-risks")
  const [picked, setPicked] = useState<string[]>([])
  const [probability, setProbability] = useState(String(common.probability))
  const [impact, setImpact] = useState(String(common.impact))
  const [due, setDue] = useState("")
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    act.mutate(
      { id: common.id, action: "add_to_projects", body: { projects: picked, probability: Number(probability), impact: Number(impact), ...(due ? { due_date: due } : {}) } },
      {
        onSuccess: (r) => {
          toast({ title: `Raised in ${r.added.length} project(s) ✅`, description: r.skipped.length ? `Already open in ${r.skipped.join(", ")}` : undefined })
          onClose()
        },
        onError: (error) => toast({ variant: "destructive", title: "Not raised", description: validationMessage(error) ?? serverMessage(error, "Please try again.") }),
      },
    )
  }
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Raise in projects</DialogTitle>
          <DialogDescription>
            Each project gets its own copy of “{common.title}” with the plan and {common.standard_actions.length} standard action(s); its team then scores and handles it.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          {isLoading ? (
            <ListSkeleton rows={3} />
          ) : (
            <ul className="space-y-1.5 max-h-72 overflow-y-auto">
              {projects.map((p) => {
                const has = taken.includes(p.id)
                const on = picked.includes(p.id)
                return (
                  <li key={p.id}>
                    <label
                      className={cn(
                        "flex items-center gap-3 rounded-xl border px-3 py-2 text-sm",
                        has ? "opacity-50" : "cursor-pointer",
                        on ? "border-primary bg-primary/5" : "border-foreground/15",
                      )}
                    >
                      <input
                        type="checkbox"
                        disabled={has}
                        checked={on}
                        onChange={() => setPicked(on ? picked.filter((x) => x !== p.id) : [...picked, p.id])}
                        className="h-4 w-4 accent-[hsl(var(--primary))]"
                      />
                      <span className="font-mono text-xs text-foreground/55">{p.code}</span>
                      <span className="flex-1 min-w-0 truncate">{p.name}</span>
                      {has && <span className="text-xs">already open</span>}
                    </label>
                  </li>
                )
              })}
            </ul>
          )}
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
            <label className="block col-span-2">
              <span className="block text-sm font-medium mb-1.5">First review</span>
              <input type="date" value={due} onChange={(e) => setDue(e.target.value)} className={inputClass} />
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} className="h-11 px-4 rounded-xl glass font-medium">
              Cancel
            </button>
            <button type="submit" disabled={!picked.length || act.isPending} className={buttonPrimary}>
              {act.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              Raise in {picked.length || ""} project{picked.length === 1 ? "" : "s"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function Text({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wider text-foreground/50">{label}</p>
      <p className={cn("text-sm whitespace-pre-line mt-0.5", !children && "text-foreground/45")}>{children || "Not written yet"}</p>
    </div>
  )
}

/** One common risk: its standard plan, and how it stands in every project that met it. */
export default function CommonRiskPage() {
  const { id = "" } = useParams()
  const navigate = useNavigate()
  const { can } = usePermissions()
  const { data: common, isLoading, isError, refetch } = useCommonRisk(id)
  const { data: rows = [], isLoading: loadingRows } = useCommonRiskOccurrences(id)
  const { data: templates = [] } = useTemplates()
  const [editing, setEditing] = useState(false)
  const [raising, setRaising] = useState(false)
  const [openId, setOpenId] = useState<number | null>(null)
  if (isLoading) return <ListSkeleton rows={4} />
  if (isError || !common) return <ErrorState onRetry={() => refetch()} />
  const fields = commonRiskFields(templates)
  const taken = rows.filter((r) => r.status !== "closed").map((r) => r.project)
  const open = rows.find((r) => r.id === openId)
  const byStatus = (r: Risk) => (r.status === "closed" ? 1 : 0)

  return (
    <div>
      <Link to="/admin/delivery/risks?tab=common" className="inline-flex items-center gap-1.5 min-h-11 -my-2 pr-3 text-sm text-foreground/60 hover:text-foreground mb-2">
        <ArrowLeft className="h-4 w-4" />
        Common risks
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
        <div className="flex gap-3 min-w-0 max-w-3xl">
          <ScoreBadge score={common.score} className="h-12 w-12 text-lg" title="Usual score" />
          <div className="min-w-0">
            <h1 className="text-2xl md:text-3xl font-bold font-poppins">{common.title}</h1>
            <p className="text-sm text-foreground/60 mt-1">
              {common.category_label} · {RISK_RESPONSES[common.response]} · usually probability {common.probability} × impact {common.impact}
              {!common.is_active && " · not offered to projects"}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {can("delivery.manage") && (
            <button type="button" onClick={() => setRaising(true)} className={buttonGhost}>
              <Send className="h-4 w-4" />
              Raise in projects
            </button>
          )}
          {can("delivery.manage") && (
            <button type="button" onClick={() => setEditing(true)} className={buttonGhost}>
              <Pencil className="h-4 w-4" />
              Edit
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3 mb-5">
        <Stat label="Projects" value={common.stats.projects} />
        <Stat label="Open now" value={common.stats.open} tone={common.stats.open ? "warn" : undefined} />
        <Stat label="Happened" value={common.stats.occurred} tone={common.stats.occurred ? "bad" : undefined} sub="became an issue" />
        <Stat label="Average score" value={common.stats.average_score ?? "—"} sub={common.stats.highest_score ? `highest ${common.stats.highest_score}` : "of the open ones"} />
      </div>

      <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] gap-5 items-start">
        <section className="glass rounded-2xl p-4 sm:p-5 space-y-4">
          <Text label="Cause and effect">{common.description}</Text>
          <Text label="Early warning signs">{common.triggers}</Text>
          <Text label="Plan to prevent it">{common.mitigation}</Text>
          <Text label="If it happens">{common.contingency}</Text>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-foreground/50 flex items-center gap-1.5">
              <ClipboardList className="h-3.5 w-3.5" />
              Standard actions
            </p>
            {common.standard_actions.length ? (
              <ol className="list-decimal pl-5 text-sm mt-1 space-y-0.5">
                {common.standard_actions.map((a) => (
                  <li key={a}>{a}</li>
                ))}
              </ol>
            ) : (
              <p className="text-sm text-foreground/45 mt-0.5">None</p>
            )}
          </div>
          <Text label="Lessons learned">{common.lessons}</Text>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-foreground/50">Added automatically to new projects from</p>
            <div className="flex flex-wrap gap-1.5 mt-1">
              {common.template_names.length ? (
                common.template_names.map((t) => (
                  <Pill key={t} className="bg-primary/10 text-primary border-primary/30">
                    {t}
                  </Pill>
                ))
              ) : (
                <span className="text-sm text-foreground/45">No template</span>
              )}
            </div>
          </div>
        </section>

        <section className="min-w-0">
          <h2 className="font-semibold mb-1">
            In {rows.length} project{rows.length === 1 ? "" : "s"}
          </h2>
          <p className="text-sm text-foreground/60 mb-3">Each project scores and handles its own copy. Open one to see its actions and reviews.</p>
          {loadingRows ? (
            <ListSkeleton rows={3} />
          ) : !rows.length ? (
            <EmptyState title="Not raised in any project yet" text="Raise it in the projects that face it." />
          ) : (
            <ul className="space-y-2">
              {[...rows]
                .sort((a, b) => byStatus(a) - byStatus(b) || b.score - a.score)
                .map((r) => (
                  <RiskRow key={r.id} risk={r} showProject onOpen={() => setOpenId(r.id)} />
                ))}
            </ul>
          )}
        </section>
      </div>

      {open && <RiskSheet risk={open} onClose={() => setOpenId(null)} />}
      {raising && <AddToProjects common={common} taken={taken} onClose={() => setRaising(false)} />}
      {editing && (
        <FormSheet
          resource="common-risks"
          title={`Edit ${common.title}`}
          description="Changes apply to projects that raise it from now on; projects that have it keep their own copy."
          fields={fields}
          initial={{ ...toValues(fields, common as unknown as Values), probability: String(common.probability), impact: String(common.impact) }}
          recordId={common.id}
          deleteText={can("delivery.approve") ? "It leaves the register. Projects that raised it keep their own risk, actions and reviews." : undefined}
          onClose={() => setEditing(false)}
          onDeleted={() => navigate("/admin/delivery/risks?tab=common")}
        />
      )}
    </div>
  )
}
