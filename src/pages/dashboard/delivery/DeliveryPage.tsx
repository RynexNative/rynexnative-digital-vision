import { useState } from "react"
import { Link, useNavigate, useSearchParams } from "react-router-dom"
import { AlertTriangle, BookOpenCheck, Briefcase, CalendarClock, ClipboardCheck, ListTodo, Plus, ShieldAlert } from "lucide-react"
import { usePermissions } from "@/features/dashboard/access"
import { buttonGhost, buttonPrimary } from "@/features/dashboard/styles"
import { EmptyState, ErrorState, FilterTabs, ListSkeleton, PageHeader, Pill, SearchInput } from "@/features/dashboard/ui"
import { useDeliveryOverview, useProjects, useTemplates } from "@/features/delivery/api"
import { projectDefaults, projectFields } from "@/features/delivery/fields"
import { FormSheet } from "@/features/delivery/FormSheet"
import { HealthPill, Progress } from "@/features/delivery/ui"
import { HEALTH, STATUS, fmtDate, todayIso, type Project } from "@/features/delivery/types"
import { useOpsList } from "@/features/operations/api"
import type { OpsClient } from "@/features/operations/types"
import { cn } from "@/lib/utils"

type Filter = "open" | "planning" | "active" | "on_hold" | "completed" | "all"

function Kpi({ label, value, tone, icon }: { label: string; value: number; tone?: "bad" | "warn" | "good"; icon: React.ReactNode }) {
  return (
    <div className="glass rounded-2xl p-4">
      <p className="text-xs font-semibold uppercase tracking-wider text-foreground/50 flex items-center gap-1.5">
        {icon}
        {label}
      </p>
      <p
        className={cn(
          "text-2xl font-bold font-poppins mt-1 tabular-nums",
          tone === "bad" && "text-red-600",
          tone === "warn" && "text-amber-600",
          tone === "good" && "text-emerald-600",
        )}
      >
        {value}
      </p>
    </div>
  )
}

function ProjectCard({ p }: { p: Project }) {
  const late = p.target_date && p.target_date < todayIso() && p.status !== "completed" && p.status !== "cancelled"
  const docs = p.counts
  return (
    <Link to={`/admin/delivery/${p.id}`} className="block glass rounded-2xl p-4 hover:border-primary/40 transition-colors">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-mono text-foreground/50">{p.code}</p>
          <p className="font-semibold leading-snug">{p.name}</p>
          <p className="text-xs text-foreground/60 mt-0.5 truncate">
            {p.kind === "internal" ? "Our own project" : p.client_name}
            {p.manager && ` · PM ${p.manager.name}`}
          </p>
        </div>
        <Pill className={STATUS[p.status].className}>{STATUS[p.status].label}</Pill>
      </div>
      <div className="mt-3">
        <div className="flex justify-between text-xs mb-1">
          <span className="text-foreground/70">{p.current_phase ? p.current_phase.name : p.status === "completed" ? "All phases done" : "—"}</span>
          <span className="font-semibold tabular-nums">{p.progress}%</span>
        </div>
        <Progress value={p.progress} tone={p.health} />
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <HealthPill health={p.health} />
        <span className="text-foreground/60">
          Docs {docs.documents_done}/{docs.documents_required}
          {docs.documents_in_review > 0 && <span className="text-amber-700 dark:text-amber-400"> · {docs.documents_in_review} to approve</span>}
        </span>
        <span className={cn(late ? "text-red-600 font-semibold" : "text-foreground/60")}>
          {p.target_date ? `${late ? "Late · " : "Due "}${fmtDate(p.target_date)}` : "No date"}
        </span>
      </div>
      {p.suggested_health.health !== p.health && p.status !== "completed" && (
        <p className="mt-2 text-[11px] text-amber-700 dark:text-amber-400">
          Facts suggest “{HEALTH[p.suggested_health.health].label}”: {p.suggested_health.reasons[0]}
        </p>
      )}
    </Link>
  )
}

export default function DeliveryPage() {
  const { can } = usePermissions()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const filter = (params.get("status") as Filter) || "open"
  const kind = params.get("kind") ?? ""
  const [q, setQ] = useState("")
  const [creating, setCreating] = useState(false)
  const { data: overview } = useDeliveryOverview()
  const { data, isLoading, isError, refetch } = useProjects({ status: filter === "all" ? "" : filter, kind, q })
  const { data: clients = [] } = useOpsList<OpsClient>("clients", {}, creating)
  const { data: templates } = useTemplates(true)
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
      <PageHeader
        title="Project delivery"
        subtitle="Our own and client projects, phase by phase: documents, approvals, tasks, risks and reports."
        action={
          <div className="flex flex-wrap gap-2">
            <Link to="/admin/delivery/risks" className={buttonGhost}>
              <ShieldAlert className="h-4 w-4" />
              Risk register
            </Link>
            <Link to="/admin/delivery/templates" className={buttonGhost}>
              <BookOpenCheck className="h-4 w-4" />
              Templates & documents
            </Link>
            {can("delivery.manage") && (
              <button type="button" onClick={() => setCreating(true)} className={buttonPrimary}>
                <Plus className="h-4 w-4" />
                New project
              </button>
            )}
          </div>
        }
      />

      {overview && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 mb-6">
            <Kpi label="In progress" value={overview.by_status.active} icon={<Briefcase className="h-3.5 w-3.5" />} />
            <Kpi label="Planning" value={overview.by_status.planning} icon={<CalendarClock className="h-3.5 w-3.5" />} />
            <Kpi
              label="At risk / off track"
              value={overview.health.at_risk + overview.health.off_track}
              tone={overview.health.off_track ? "bad" : overview.health.at_risk ? "warn" : undefined}
              icon={<AlertTriangle className="h-3.5 w-3.5" />}
            />
            <Kpi
              label="Awaiting approval"
              value={overview.awaiting_approval.length}
              tone={overview.awaiting_approval.length ? "warn" : undefined}
              icon={<ClipboardCheck className="h-3.5 w-3.5" />}
            />
            <Kpi label={`Completed ${new Date().getFullYear()}`} value={overview.completed_this_year} tone="good" icon={<BookOpenCheck className="h-3.5 w-3.5" />} />
          </div>
          {(overview.awaiting_approval.length > 0 || overview.my_tasks.length > 0 || overview.late_milestones.length > 0) && (
            <div className="grid lg:grid-cols-3 gap-3 mb-8">
              {overview.awaiting_approval.length > 0 && (
                <section className="glass rounded-2xl p-4">
                  <h2 className="font-semibold flex items-center gap-2 mb-2">
                    <ClipboardCheck className="h-4 w-4 text-amber-600" />
                    Documents to approve
                  </h2>
                  <ul className="divide-y divide-border text-sm">
                    {overview.awaiting_approval.slice(0, 6).map((d) => (
                      <li key={d.id} className="py-2">
                        <Link to={`/admin/delivery/${d.project}?tab=documents`} className="font-medium hover:text-primary">
                          {d.title}
                        </Link>
                        <p className="text-xs text-foreground/55">
                          {d.project_code} · {d.phase}
                        </p>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              {overview.my_tasks.length > 0 && (
                <section className="glass rounded-2xl p-4">
                  <h2 className="font-semibold flex items-center gap-2 mb-2">
                    <ListTodo className="h-4 w-4 text-primary" />
                    My tasks
                  </h2>
                  <ul className="divide-y divide-border text-sm">
                    {overview.my_tasks.slice(0, 6).map((t) => (
                      <li key={t.id} className="py-2 flex justify-between gap-2">
                        <Link to={`/admin/delivery/${t.project}?tab=work`} className="min-w-0 truncate hover:text-primary">
                          {t.title}
                        </Link>
                        <span className={cn("text-xs whitespace-nowrap", t.due_date && t.due_date < todayIso() ? "text-red-600 font-semibold" : "text-foreground/55")}>
                          {t.project_code}
                          {t.due_date && ` · ${fmtDate(t.due_date)}`}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              {overview.late_milestones.length > 0 && (
                <section className="glass rounded-2xl p-4">
                  <h2 className="font-semibold flex items-center gap-2 mb-2 text-red-700 dark:text-red-400">
                    <AlertTriangle className="h-4 w-4" />
                    Milestones overdue
                  </h2>
                  <ul className="divide-y divide-border text-sm">
                    {overview.late_milestones.slice(0, 6).map((m) => (
                      <li key={m.id} className="py-2">
                        <Link to={`/admin/delivery/${m.project}?tab=work`} className="font-medium hover:text-primary">
                          {m.title}
                        </Link>
                        <p className="text-xs text-foreground/55">
                          {m.project_code} · was due {fmtDate(m.due_date)}
                        </p>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          )}
        </>
      )}

      <div className="flex flex-col lg:flex-row gap-3 mb-4">
        <FilterTabs
          value={filter}
          onChange={(v) => set("status", v === "open" ? "" : v)}
          options={[
            { id: "open", label: "Open" },
            { id: "planning", label: "Planning" },
            { id: "active", label: "In progress" },
            { id: "on_hold", label: "On hold" },
            { id: "completed", label: "Completed" },
            { id: "all", label: "All" },
          ]}
        />
        <FilterTabs
          value={kind || "any"}
          onChange={(v) => set("kind", v === "any" ? "" : v)}
          options={[
            { id: "any", label: "All kinds" },
            { id: "client", label: "Client" },
            { id: "internal", label: "Our own" },
          ]}
        />
        <div className="lg:ml-auto lg:w-72">
          <SearchInput value={q} onChange={setQ} placeholder="Code, name or client" />
        </div>
      </div>

      {isLoading ? (
        <ListSkeleton rows={3} />
      ) : isError ? (
        <ErrorState onRetry={() => refetch()} />
      ) : !data?.length ? (
        <EmptyState
          title="No projects here"
          text="Start a project: it gets the seven phases and the documents our standard asks for, ready to fill in."
          action={
            can("delivery.manage") && (
              <button type="button" onClick={() => setCreating(true)} className={buttonPrimary}>
                <Plus className="h-4 w-4" />
                New project
              </button>
            )
          }
        />
      ) : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
          {data.map((p) => (
            <ProjectCard key={p.id} p={p} />
          ))}
        </div>
      )}

      {creating && templates && (
        <FormSheet<Project>
          resource="projects"
          title="New project"
          description="Choose how it runs: a website, a system, an app, a security assessment, a training... Each template brings its own phases and the documents they need."
          fields={projectFields(
            clients.map((c) => ({ id: c.id, name: c.name })),
            true,
            templates,
          )}
          initial={{ ...projectDefaults(), template: String(templates[0]?.id ?? "") }}
          submitLabel="Create project"
          onSaved={(p) => navigate(`/admin/delivery/${p.id}`)}
          onClose={() => setCreating(false)}
        />
      )}
    </div>
  )
}
