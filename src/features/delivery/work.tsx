import { useState } from "react"
import { CheckCircle2, Circle, Flag, Pencil, Plus, UserPlus } from "lucide-react"
import { usePermissions } from "@/features/dashboard/access"
import { buttonGhost } from "@/features/dashboard/styles"
import { EmptyState, ErrorState, ListSkeleton, Pill } from "@/features/dashboard/ui"
import { useToast } from "@/hooks/use-toast"
import { serverMessage } from "@/lib/api"
import { cn } from "@/lib/utils"
import { useActivity, useMilestones, useSave, useTasks } from "./api"
import { memberFields, milestoneFields, taskDefaults, taskFields } from "./fields"
import { FormSheet, toValues } from "./FormSheet"
import { TASK_STATUS, fmtDate, todayIso, type Member, type Milestone, type Phase, type Task, type TaskStatus } from "./types"

const phaseList = (phases: Phase[]) => phases.map((p) => ({ id: p.id, name: p.name }))

/* ------------------------------------------------------------------ tasks */

const COLUMNS: TaskStatus[] = ["todo", "in_progress", "review", "done"]

export function TaskBoard({ project, phases }: { project: string; phases: Phase[] }) {
  const { can } = usePermissions()
  const { toast } = useToast()
  const manage = can("delivery.manage")
  const { data, isLoading, isError, refetch } = useTasks(project)
  const save = useSave<Task>("tasks")
  const [editing, setEditing] = useState<Task | "new" | null>(null)
  const fields = taskFields(phaseList(phases))
  const today = todayIso()
  const move = (task: Task, status: TaskStatus) =>
    save.mutate(
      { id: task.id, data: { status } },
      { onError: (error) => toast({ variant: "destructive", title: "Not saved", description: serverMessage(error, "Please try again.") }) },
    )

  if (isLoading) return <ListSkeleton rows={3} />
  if (isError) return <ErrorState onRetry={() => refetch()} />
  return (
    <section>
      {manage && (
        <div className="flex justify-end mb-3">
          <button type="button" onClick={() => setEditing("new")} className={buttonGhost}>
            <Plus className="h-4 w-4" />
            Add a task
          </button>
        </div>
      )}
      {!data?.length ? (
        <EmptyState title="No tasks yet" text="Break the current phase into tasks with an owner and a due date." />
      ) : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-3">
          {COLUMNS.map((col) => {
            const items = data.filter((t) => t.status === col)
            return (
              <div key={col} className="rounded-2xl bg-foreground/[0.03] p-2.5">
                <p className="text-xs font-semibold uppercase tracking-wider text-foreground/55 px-1 mb-2">
                  {TASK_STATUS[col]} · {items.length}
                </p>
                <ul className="space-y-2">
                  {items.map((t) => {
                    const late = t.status !== "done" && t.due_date && t.due_date < today
                    return (
                      <li key={t.id} className="glass rounded-xl p-3">
                        <button type="button" disabled={!manage} onClick={() => setEditing(t)} className="text-left w-full">
                          <p className={cn("text-sm font-medium", t.status === "done" && "line-through text-foreground/50")}>{t.title}</p>
                          <p className="text-xs text-foreground/60 mt-1">
                            {t.assignee?.name ?? "Unassigned"}
                            {t.due_date && (
                              <span className={cn(late && "text-red-600 font-semibold")}>
                                {" "}
                                · {late ? "late, was due" : "due"} {fmtDate(t.due_date)}
                              </span>
                            )}
                            {t.priority === "high" && <span className="text-red-600"> · high</span>}
                          </p>
                        </button>
                        {manage && (
                          <select
                            value={t.status}
                            onChange={(e) => move(t, e.target.value as TaskStatus)}
                            aria-label={`Status of ${t.title}`}
                            className="mt-2 w-full text-xs rounded-lg bg-card/60 border border-foreground/15 px-2 py-1.5"
                          >
                            {COLUMNS.map((c) => (
                              <option key={c} value={c}>
                                {TASK_STATUS[c]}
                              </option>
                            ))}
                          </select>
                        )}
                      </li>
                    )
                  })}
                </ul>
              </div>
            )
          })}
        </div>
      )}
      {editing && (
        <FormSheet
          resource="tasks"
          title={editing === "new" ? "Add a task" : "Edit task"}
          fields={fields}
          initial={
            editing === "new"
              ? { ...taskDefaults(), phase: String(phases.find((p) => p.status === "in_progress")?.id ?? "") }
              : toValues(fields, editing as unknown as Record<string, unknown>)
          }
          recordId={editing === "new" ? undefined : editing.id}
          extra={{ project }}
          deleteText="The task is removed (the history keeps a line about it)."
          onClose={() => setEditing(null)}
        />
      )}
    </section>
  )
}

/* ------------------------------------------------------------------ milestones */

export function MilestoneList({ project, phases }: { project: string; phases: Phase[] }) {
  const { can } = usePermissions()
  const { toast } = useToast()
  const manage = can("delivery.manage")
  const { data = [], isLoading } = useMilestones(project)
  const save = useSave<Milestone>("milestones")
  const [editing, setEditing] = useState<Milestone | "new" | null>(null)
  const fields = milestoneFields(phaseList(phases))
  const today = todayIso()
  const toggle = (m: Milestone) =>
    save.mutate(
      { id: m.id, data: { completed_on: m.completed_on ? null : today } },
      { onError: (error) => toast({ variant: "destructive", title: "Not saved", description: serverMessage(error, "Please try again.") }) },
    )

  return (
    <section>
      <div className="flex items-center justify-between gap-3 mb-3">
        <h3 className="font-semibold flex items-center gap-2">
          <Flag className="h-4 w-4 text-primary" />
          Milestones
        </h3>
        {manage && (
          <button type="button" onClick={() => setEditing("new")} className={buttonGhost}>
            <Plus className="h-4 w-4" />
            Add a milestone
          </button>
        )}
      </div>
      {isLoading ? (
        <ListSkeleton rows={2} />
      ) : !data.length ? (
        <p className="text-sm text-foreground/55">No milestones yet: the points the client cares about (prototype approved, go-live...), payment milestones too.</p>
      ) : (
        <ul className="glass rounded-2xl divide-y divide-border">
          {data.map((m) => {
            const late = !m.completed_on && m.due_date && m.due_date < today
            return (
              <li key={m.id} className="p-3 flex items-center gap-3 text-sm">
                <button type="button" disabled={!manage} onClick={() => toggle(m)} aria-label={m.completed_on ? "Mark not reached" : "Mark reached"} className="flex-shrink-0">
                  {m.completed_on ? <CheckCircle2 className="h-5 w-5 text-emerald-600" /> : <Circle className="h-5 w-5 text-foreground/40" />}
                </button>
                <span className="flex-1 min-w-0">
                  <span className={cn("font-medium", m.completed_on && "text-foreground/60")}>{m.title}</span>
                  {m.is_payment && <Pill className="ml-2 bg-emerald-500/10 text-emerald-700 border-emerald-500/30 dark:text-emerald-300">Payment</Pill>}
                </span>
                <span className={cn("text-xs whitespace-nowrap", late ? "text-red-600 font-semibold" : "text-foreground/60")}>
                  {m.completed_on ? `Reached ${fmtDate(m.completed_on)}` : m.due_date ? `${late ? "Late · " : ""}${fmtDate(m.due_date)}` : "No date"}
                </span>
                {manage && (
                  <button type="button" onClick={() => setEditing(m)} className="text-foreground/50 hover:text-foreground p-1" aria-label={`Edit ${m.title}`}>
                    <Pencil className="h-4 w-4" />
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      )}
      {editing && (
        <FormSheet
          resource="milestones"
          title={editing === "new" ? "Add a milestone" : "Edit milestone"}
          fields={fields}
          initial={editing === "new" ? {} : toValues(fields, editing as unknown as Record<string, unknown>)}
          recordId={editing === "new" ? undefined : editing.id}
          extra={{ project }}
          deleteText="The milestone is removed."
          onClose={() => setEditing(null)}
        />
      )}
    </section>
  )
}

/* ------------------------------------------------------------------ team and history */

export function TeamList({ project, members }: { project: string; members: Member[] }) {
  const { can } = usePermissions()
  const manage = can("delivery.manage")
  const [editing, setEditing] = useState<Member | "new" | null>(null)
  return (
    <section>
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-semibold">Team</h3>
        {manage && (
          <button type="button" onClick={() => setEditing("new")} className={buttonGhost}>
            <UserPlus className="h-4 w-4" />
            Add
          </button>
        )}
      </div>
      {!members.length ? (
        <p className="text-sm text-foreground/55">No one on the team yet.</p>
      ) : (
        <ul className="glass rounded-2xl divide-y divide-border">
          {members.map((m) => (
            <li key={m.id}>
              <button
                type="button"
                disabled={!manage}
                onClick={() => setEditing(m)}
                className="w-full p-3 flex items-center justify-between gap-3 text-sm text-left enabled:hover:bg-foreground/[0.03]"
              >
                <span className="font-medium">{m.user.name}</span>
                <span className="text-foreground/60">{m.role_label}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {editing && (
        <FormSheet
          resource="members"
          title={editing === "new" ? "Add to the team" : "Team member"}
          fields={memberFields}
          initial={editing === "new" ? { role: "developer" } : toValues(memberFields, editing as unknown as Record<string, unknown>)}
          recordId={editing === "new" ? undefined : editing.id}
          extra={{ project }}
          deleteText="They are taken off this project's team."
          onClose={() => setEditing(null)}
        />
      )}
    </section>
  )
}

export function ActivityFeed({ project, limit }: { project: string; limit?: number }) {
  const { data = [], isLoading } = useActivity(project)
  const items = limit ? data.slice(0, limit) : data
  if (isLoading) return <ListSkeleton rows={2} />
  if (!items.length) return <p className="text-sm text-foreground/55">Nothing yet.</p>
  return (
    <ol className="space-y-2.5">
      {items.map((a) => (
        <li key={a.id} className="text-sm flex gap-3">
          <span className="text-xs text-foreground/50 w-24 flex-shrink-0 pt-0.5">
            {new Date(a.at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
          </span>
          <span className="min-w-0">
            {a.text}
            {a.user && <span className="text-foreground/50"> · {a.user.name}</span>}
          </span>
        </li>
      ))}
    </ol>
  )
}
