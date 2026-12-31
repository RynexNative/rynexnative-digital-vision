import { useState } from "react"
import { Link, useParams, useSearchParams } from "react-router-dom"
import {
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  ExternalLink,
  Github,
  LayoutTemplate,
  ListOrdered,
  Loader2,
  Lock,
  Pencil,
  Play,
  RotateCcw,
  ShieldCheck,
  SkipForward,
} from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { usePermissions } from "@/features/dashboard/access"
import { buttonGhost, buttonPrimary, inputClass } from "@/features/dashboard/styles"
import { ErrorState, FilterTabs, ListSkeleton, Pill } from "@/features/dashboard/ui"
import { useAction, useProject } from "@/features/delivery/api"
import { DocumentList } from "@/features/delivery/documents"
import { phaseFields, projectFields } from "@/features/delivery/fields"
import { FormSheet, toValues } from "@/features/delivery/FormSheet"
import { NoPhases, PhaseEditor, SaveAsTemplate } from "@/features/delivery/phases"
import { ReportList } from "@/features/delivery/reports"
import { HealthPill, Lines, PhaseStepper, Progress } from "@/features/delivery/ui"
import { ActivityFeed, MilestoneList, TaskBoard, TeamList } from "@/features/delivery/work"
import { ProjectRisks } from "@/features/delivery/risks"
import { HEALTH, PHASE_STATUS, STATUS, fmtDate, type Phase, type Project } from "@/features/delivery/types"
import { ReasonDialog } from "@/features/farm/ReasonDialog"
import { useOpsList } from "@/features/operations/api"
import type { OpsClient } from "@/features/operations/types"
import { useToast } from "@/hooks/use-toast"
import { serverMessage } from "@/lib/api"
import { cn } from "@/lib/utils"

type Tab = "overview" | "phases" | "documents" | "work" | "risks" | "reports" | "team"

function Stat({ label, value, sub, tone }: { label: string; value: React.ReactNode; sub?: React.ReactNode; tone?: "bad" | "warn" }) {
  return (
    <div className="glass rounded-2xl p-4 min-w-0">
      <p className="text-xs font-semibold uppercase tracking-wider text-foreground/50">{label}</p>
      <p className={cn("text-xl sm:text-2xl font-bold font-poppins mt-1 tabular-nums", tone === "bad" && "text-red-600", tone === "warn" && "text-amber-600")}>{value}</p>
      {sub && <p className="text-xs text-foreground/55 mt-0.5">{sub}</p>}
    </div>
  )
}

/* ------------------------------------------------------------------ one phase and its gate */

function SignoffDialog({ phase, onClose }: { phase: Phase; onClose: () => void }) {
  const { toast } = useToast()
  const act = useAction<Phase>("phases")
  const [note, setNote] = useState("")
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Sign off {phase.name}?</DialogTitle>
          <DialogDescription>The phase gate is passed: the phase is closed with your name and today's date, and the next phase starts.</DialogDescription>
        </DialogHeader>
        <label className="block">
          <span className="block text-sm font-medium mb-1.5">Sign-off note</span>
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Client approved in the meeting of 12 Jan" className={inputClass} />
        </label>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="h-11 px-4 rounded-xl glass font-medium">
            Cancel
          </button>
          <button
            type="button"
            disabled={act.isPending}
            onClick={() =>
              act.mutate(
                { id: phase.id, action: "signoff", body: { note } },
                {
                  onSuccess: () => {
                    toast({ title: `${phase.name} signed off ✅` })
                    onClose()
                  },
                  onError: (error) => toast({ variant: "destructive", title: "Not signed off", description: serverMessage(error, "Please try again.") }),
                },
              )
            }
            className={buttonPrimary}
          >
            {act.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
            Sign off
          </button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

function PhasePanel({ project, phase }: { project: Project; phase: Phase }) {
  const { can } = usePermissions()
  const { toast } = useToast()
  const act = useAction<Phase>("phases")
  const manage = can("delivery.manage")
  const approve = can("delivery.approve")
  const [signing, setSigning] = useState(false)
  const [asking, setAsking] = useState<"skip" | "reopen" | null>(null)
  const [planning, setPlanning] = useState(false)
  const status = PHASE_STATUS[phase.status]
  const ready = phase.blockers.length === 0
  const run = (action: string, body?: Record<string, unknown>) =>
    act.mutate(
      { id: phase.id, action, body },
      {
        onSuccess: () => setAsking(null),
        onError: (error) => toast({ variant: "destructive", title: "Not saved", description: serverMessage(error, "Please try again.") }),
      },
    )
  const lateEnd = phase.status === "in_progress" && phase.planned_end && phase.planned_end < new Date().toISOString().slice(0, 10)

  return (
    <div className="space-y-5">
      <section className="glass rounded-2xl p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold flex items-center gap-2">
              {phase.name}
              <Pill className={status.className}>{status.label}</Pill>
            </h2>
            <p className="text-sm text-foreground/60 mt-1 flex flex-wrap gap-x-4 gap-y-1">
              <span className="inline-flex items-center gap-1">
                <CalendarDays className="h-4 w-4" />
                Plan: {phase.planned_start ? fmtDate(phase.planned_start) : "—"} →{" "}
                <span className={cn(lateEnd && "text-red-600 font-semibold")}>{phase.planned_end ? fmtDate(phase.planned_end) : "—"}</span>
              </span>
              {phase.started_on && <span>Started {fmtDate(phase.started_on)}</span>}
              {phase.completed_on && <span>Signed off {fmtDate(phase.completed_on)}</span>}
            </p>
            {phase.description && <p className="text-sm text-foreground/70 mt-1.5">{phase.description}</p>}
          </div>
          <div className="flex flex-wrap gap-2">
            {manage && (
              <button type="button" onClick={() => setPlanning(true)} className={buttonGhost}>
                <Pencil className="h-4 w-4" />
                Edit phase
              </button>
            )}
            {manage && phase.status === "not_started" && (
              <button type="button" disabled={act.isPending} onClick={() => run("start")} className={buttonGhost}>
                <Play className="h-4 w-4" />
                Start phase
              </button>
            )}
            {approve && phase.status !== "completed" && phase.status !== "skipped" && (
              <button type="button" onClick={() => setAsking("skip")} className={buttonGhost}>
                <SkipForward className="h-4 w-4" />
                Not needed
              </button>
            )}
            {approve && (phase.status === "completed" || phase.status === "skipped") && (
              <button type="button" onClick={() => setAsking("reopen")} className={buttonGhost}>
                <RotateCcw className="h-4 w-4" />
                Reopen
              </button>
            )}
          </div>
        </div>

        {/* The gate */}
        {phase.status === "in_progress" && (
          <div className={cn("mt-4 rounded-xl border p-4", ready ? "border-emerald-500/40 bg-emerald-500/5" : "border-amber-500/40 bg-amber-500/5")}>
            <p className="font-semibold flex items-center gap-2">
              {ready ? <CheckCircle2 className="h-5 w-5 text-emerald-600" /> : <Lock className="h-5 w-5 text-amber-600" />}
              Phase gate {ready ? "ready to sign off" : "locked"}
            </p>
            {ready ? (
              <p className="text-sm text-foreground/70 mt-1">
                {project.enforce_gates ? "Every required document of this phase is approved." : "Strict gates are off for this project."}
                {!approve && " Ask someone who approves to sign it off."}
              </p>
            ) : (
              <>
                <p className="text-sm text-foreground/70 mt-1">Waiting for approval of:</p>
                <ul className="list-disc pl-5 text-sm mt-1">
                  {phase.blockers.map((b) => (
                    <li key={b}>{b}</li>
                  ))}
                </ul>
              </>
            )}
            {approve && ready && (
              <button type="button" onClick={() => setSigning(true)} className={cn(buttonPrimary, "mt-3")}>
                <ShieldCheck className="h-4 w-4" />
                Sign off {phase.name}
              </button>
            )}
          </div>
        )}
        {(phase.status === "completed" || phase.status === "skipped") && (
          <p className="mt-4 text-sm text-foreground/70">
            {phase.status === "completed" ? "Signed off" : "Marked not needed"}
            {phase.gate_approved_by && ` by ${phase.gate_approved_by.name}`}
            {phase.gate_note && `: “${phase.gate_note}”`}
          </p>
        )}
      </section>

      <DocumentList project={project.id} phases={project.phases ?? []} phase={phase} />

      {signing && <SignoffDialog phase={phase} onClose={() => setSigning(false)} />}
      {asking && (
        <ReasonDialog
          title={asking === "skip" ? `${phase.name}: not needed?` : `Reopen ${phase.name}?`}
          description={
            asking === "skip"
              ? "The phase no longer counts towards progress or gates. The reason is kept."
              : "The phase goes back to in progress; the reason is kept in the history."
          }
          placeholder={asking === "skip" ? "e.g. The client provided the designs" : "e.g. Client asked for a change to the requirements"}
          confirmLabel={asking === "skip" ? "Mark not needed" : "Reopen"}
          keepLabel="Back"
          pending={act.isPending}
          onConfirm={(reason) => run(asking, { reason })}
          onClose={() => setAsking(null)}
        />
      )}
      {planning && (
        <FormSheet
          resource="phases"
          title={`Plan ${phase.name}`}
          fields={phaseFields}
          initial={toValues(phaseFields, phase as unknown as Record<string, unknown>)}
          recordId={phase.id}
          onClose={() => setPlanning(false)}
        />
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ overview */

function Overview({ project, onTab }: { project: Project; onTab: (t: Tab) => void }) {
  const c = project.counts
  const sh = project.suggested_health
  const money = project.budget ? `${project.currency} ${new Intl.NumberFormat("en-US").format(project.budget)}` : "—"
  return (
    <div className="space-y-6">
      {sh.health !== project.health && project.status !== "completed" && project.status !== "cancelled" && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm flex gap-2">
          <AlertTriangle className="h-4 w-4 text-amber-600 flex-shrink-0 mt-0.5" />
          <span>
            Set as “{HEALTH[project.health].label}”, but the facts suggest <strong>{HEALTH[sh.health].label}</strong>: {sh.reasons.join("; ")}. Update it in the next status report.
          </span>
        </div>
      )}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Stat label="Progress" value={`${project.progress}%`} sub={project.current_phase?.name ?? (project.status === "completed" ? "Completed" : "—")} />
        <Stat
          label="Documents"
          value={`${c.documents_done}/${c.documents_required}`}
          sub={c.documents_in_review ? `${c.documents_in_review} awaiting approval` : "required, approved"}
          tone={c.documents_changes ? "warn" : undefined}
        />
        <Stat label="Tasks" value={`${c.tasks_done}/${c.tasks_total}`} sub={c.tasks_overdue ? `${c.tasks_overdue} overdue` : "done"} tone={c.tasks_overdue ? "warn" : undefined} />
        <Stat
          label="Risks & issues"
          value={c.risks_open + c.issues_open}
          sub={[c.risks_high ? `${c.risks_high} high` : "open", c.risk_actions_overdue ? `${c.risk_actions_overdue} action(s) late` : ""].filter(Boolean).join(" · ")}
          tone={c.risks_high ? "bad" : c.risk_actions_overdue ? "warn" : undefined}
        />
      </div>
      <div className="grid lg:grid-cols-3 gap-4">
        <section className="glass rounded-2xl p-4 lg:col-span-2 space-y-4">
          {project.summary && <p className="text-foreground/80">{project.summary}</p>}
          <div>
            <h3 className="text-sm font-semibold mb-1">Objectives</h3>
            <Lines text={project.objectives} empty="Not written yet." />
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <h3 className="text-sm font-semibold mb-1">In scope</h3>
              <Lines text={project.scope_in} empty="Not written yet." />
            </div>
            <div>
              <h3 className="text-sm font-semibold mb-1">Out of scope</h3>
              <Lines text={project.scope_out} empty="Not written yet." />
            </div>
          </div>
        </section>
        <section className="glass rounded-2xl p-4 text-sm space-y-2">
          <p className="flex justify-between gap-3">
            <span className="text-foreground/60">Project manager</span>
            <span className="font-medium text-right">{project.manager?.name ?? "—"}</span>
          </p>
          <p className="flex justify-between gap-3">
            <span className="text-foreground/60">Start</span>
            <span>{fmtDate(project.start_date)}</span>
          </p>
          <p className="flex justify-between gap-3">
            <span className="text-foreground/60">Agreed delivery</span>
            <span>{fmtDate(project.target_date)}</span>
          </p>
          {project.completed_on && (
            <p className="flex justify-between gap-3">
              <span className="text-foreground/60">Completed</span>
              <span>{fmtDate(project.completed_on)}</span>
            </p>
          )}
          <p className="flex justify-between gap-3">
            <span className="text-foreground/60">Budget</span>
            <span>{money}</span>
          </p>
          <p className="flex justify-between gap-3">
            <span className="text-foreground/60">Way of working</span>
            <span className="capitalize">{project.methodology}</span>
          </p>
          <p className="flex justify-between gap-3">
            <span className="text-foreground/60">Priority</span>
            <span className="capitalize">{project.priority}</span>
          </p>
          <p className="flex justify-between gap-3">
            <span className="text-foreground/60">Template</span>
            <span className="text-right">{project.template_name ?? "None (own phases)"}</span>
          </p>
          <p className="flex justify-between gap-3">
            <span className="text-foreground/60">Phase gates</span>
            <span>{project.enforce_gates ? "Strict" : "Advisory"}</span>
          </p>
          <div className="flex flex-wrap gap-2 pt-2">
            {project.repository_url && (
              <a href={project.repository_url} target="_blank" rel="noopener noreferrer" className={buttonGhost}>
                <Github className="h-4 w-4" />
                Code
              </a>
            )}
            {project.live_url && (
              <a href={project.live_url} target="_blank" rel="noopener noreferrer" className={buttonGhost}>
                <ExternalLink className="h-4 w-4" />
                Live
              </a>
            )}
          </div>
        </section>
      </div>
      <div className="grid lg:grid-cols-2 gap-4">
        <MilestoneList project={project.id} phases={project.phases ?? []} />
        <section>
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold">Latest activity</h3>
            <button type="button" onClick={() => onTab("team")} className="text-sm text-primary font-medium">
              All →
            </button>
          </div>
          <div className="glass rounded-2xl p-4">
            <ActivityFeed project={project.id} limit={8} />
          </div>
        </section>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ page */

export default function ProjectPage() {
  const { id = "" } = useParams()
  const { can } = usePermissions()
  const [params, setParams] = useSearchParams()
  const tab = (params.get("tab") as Tab) || "overview"
  const setTab = (t: Tab) =>
    setParams(
      (current) => {
        if (t === "overview") current.delete("tab")
        else current.set("tab", t)
        return current
      },
      { replace: true },
    )
  const { data: project, isLoading, isError, refetch } = useProject(id)
  const [picked, setPicked] = useState<number | null>(null)
  const [editing, setEditing] = useState(false)
  const [phasesOpen, setPhasesOpen] = useState(false)
  const [templating, setTemplating] = useState(false)
  const { data: clients = [] } = useOpsList<OpsClient>("clients", {}, editing)

  if (isLoading) return <ListSkeleton rows={4} />
  if (isError || !project) return <ErrorState onRetry={() => refetch()} />
  const phases = project.phases ?? []
  const phase = phases.find((p) => p.id === picked) ?? phases.find((p) => p.status === "in_progress") ?? phases.find((p) => p.status === "not_started") ?? phases[0]
  const fields = projectFields(
    clients.map((c) => ({ id: c.id, name: c.name })),
    false,
  )

  return (
    <div>
      <Link to="/admin/delivery" className="inline-flex items-center gap-1.5 min-h-11 -my-2 pr-3 text-sm text-foreground/60 hover:text-foreground mb-2">
        <ArrowLeft className="h-4 w-4" />
        Projects
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
        <div className="min-w-0">
          <p className="text-xs font-mono text-foreground/50">{project.code}</p>
          <h1 className="text-2xl md:text-3xl font-bold font-poppins">{project.name}</h1>
          <div className="flex flex-wrap items-center gap-2 mt-2">
            <Pill className={STATUS[project.status].className}>{STATUS[project.status].label}</Pill>
            <HealthPill health={project.health} />
            <span className="text-sm text-foreground/60">
              {project.kind === "internal" ? "Our own project" : project.client_name}
              {project.service_title && ` · ${project.service_title}`}
            </span>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {can("delivery.approve") && phases.length > 0 && (
            <button type="button" onClick={() => setTemplating(true)} className={buttonGhost} title="Reuse these phases and documents for the next similar project">
              <LayoutTemplate className="h-4 w-4" />
              Save as template
            </button>
          )}
          {can("delivery.manage") && (
            <button type="button" onClick={() => setEditing(true)} className={buttonGhost}>
              <Pencil className="h-4 w-4" />
              Edit project
            </button>
          )}
        </div>
      </div>

      <div className="glass rounded-2xl p-3 sm:p-4 mb-5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm mb-2">
          <span className="font-semibold">
            {project.progress}% complete
            {project.template_name && <span className="font-normal text-foreground/55"> · {project.template_name}</span>}
          </span>
          <span className="flex items-center gap-3">
            {phases.length > 0 && <span className="text-foreground/60 hidden sm:inline">Tap a phase for its documents and gate</span>}
            {can("delivery.manage") && phases.length > 0 && (
              <button type="button" onClick={() => setPhasesOpen(true)} className="inline-flex items-center gap-1.5 text-primary font-medium min-h-9">
                <ListOrdered className="h-4 w-4" />
                Edit phases
              </button>
            )}
          </span>
        </div>
        <Progress value={project.progress} tone={project.health} className="mb-3" />
        {phases.length > 0 ? (
          <PhaseStepper
            phases={phases}
            active={tab === "phases" ? phase?.id : undefined}
            onPick={(p) => {
              setPicked(p.id)
              setTab("phases")
            }}
          />
        ) : (
          <NoPhases project={project} />
        )}
      </div>

      <div className="mb-5">
        <FilterTabs
          value={tab}
          onChange={setTab}
          options={[
            { id: "overview", label: "Overview" },
            { id: "phases", label: "Phases & gates" },
            { id: "documents", label: "Documents" },
            { id: "work", label: "Tasks & milestones" },
            { id: "risks", label: "Risks & issues" },
            { id: "reports", label: "Reports" },
            { id: "team", label: "Team & history" },
          ]}
        />
      </div>

      {tab === "overview" && <Overview project={project} onTab={setTab} />}
      {tab === "phases" && phase && <PhasePanel project={project} phase={phase} />}
      {tab === "phases" && !phase && <p className="text-sm text-foreground/60">No phases: choose a template or add a phase above.</p>}
      {tab === "documents" && <DocumentList project={project.id} phases={phases} />}
      {tab === "work" && (
        <div className="space-y-8">
          <TaskBoard project={project.id} phases={phases} />
          <MilestoneList project={project.id} phases={phases} />
        </div>
      )}
      {tab === "risks" && <ProjectRisks project={project.id} phases={phases} />}
      {tab === "reports" && <ReportList project={project.id} />}
      {tab === "team" && (
        <div className="grid lg:grid-cols-2 gap-6">
          <TeamList project={project.id} members={project.members ?? []} />
          <section>
            <h3 className="font-semibold mb-3">History</h3>
            <div className="glass rounded-2xl p-4">
              <ActivityFeed project={project.id} />
            </div>
          </section>
        </div>
      )}

      {phasesOpen && <PhaseEditor project={project} onClose={() => setPhasesOpen(false)} />}
      {templating && <SaveAsTemplate project={project} onClose={() => setTemplating(false)} />}
      {editing && (
        <FormSheet
          resource="projects"
          title={`Edit ${project.code}`}
          fields={fields}
          initial={{ ...toValues(fields, project as unknown as Record<string, unknown>), kind: project.kind }}
          recordId={project.id}
          deleteText="The project is deleted. Projects with documents or reports cannot be deleted: cancel or complete them instead."
          onClose={() => setEditing(false)}
          footer={
            project.kind === "internal" ? null : (
              <p className="text-xs text-foreground/55 mt-3">Client: {project.client_name}. A project cannot change between client and our own; start a new one instead.</p>
            )
          }
        />
      )}
    </div>
  )
}
