import { useState } from "react"
import { Link } from "react-router-dom"
import { FileBarChart, Loader2, Lock, Pencil, Plus, Printer } from "lucide-react"
import { usePermissions } from "@/features/dashboard/access"
import { buttonGhost } from "@/features/dashboard/styles"
import { EmptyState, ErrorState, ListSkeleton, Pill } from "@/features/dashboard/ui"
import { useToast } from "@/hooks/use-toast"
import { serverMessage } from "@/lib/api"
import { useAction, useReportDraft, useReports } from "./api"
import { reportFields } from "./fields"
import { FormSheet, toValues } from "./FormSheet"
import { HealthPill } from "./ui"
import { fmtDate, lines, type StatusReport } from "./types"

/** A new report starts from a draft written from the records since the last one */
function NewReport({ project, onClose }: { project: string; onClose: () => void }) {
  const { data, isLoading, isError } = useReportDraft(project, true)
  if (isLoading) {
    return (
      <div className="fixed inset-0 z-50 bg-black/30 flex items-center justify-center">
        <div className="glass rounded-2xl px-5 py-4 flex items-center gap-3">
          <Loader2 className="h-5 w-5 animate-spin" />
          Writing a draft from the project's records…
        </div>
      </div>
    )
  }
  return (
    <FormSheet
      resource="reports"
      title="New status report"
      description={isError ? undefined : "Drafted from what happened since the last report: tasks done, documents approved, phases signed off, open risks. Edit before saving."}
      fields={reportFields}
      initial={data ? { ...data } : {}}
      extra={{ project }}
      submitLabel="Save report"
      onClose={onClose}
    />
  )
}

export function ReportList({ project }: { project: string }) {
  const { can } = usePermissions()
  const { toast } = useToast()
  const manage = can("delivery.manage")
  const { data, isLoading, isError, refetch } = useReports(project)
  const finalize = useAction<StatusReport>("reports")
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<StatusReport | null>(null)

  if (isLoading) return <ListSkeleton rows={2} />
  if (isError) return <ErrorState onRetry={() => refetch()} />
  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <p className="text-sm text-foreground/60 max-w-xl">A short report every week or two keeps the client and the team on the same page. Print it or save as PDF to send.</p>
        {manage && (
          <button type="button" onClick={() => setCreating(true)} className={buttonGhost}>
            <Plus className="h-4 w-4" />
            New report
          </button>
        )}
      </div>
      {!data?.length ? (
        <EmptyState title="No reports yet" text="Write the first one: the draft fills itself in from the project's records." />
      ) : (
        <ul className="space-y-2">
          {data.map((r) => (
            <li key={r.id} className="glass rounded-xl p-3 sm:p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold flex items-center gap-2">
                    <FileBarChart className="h-4 w-4 text-primary" />
                    {fmtDate(r.period_start)} – {fmtDate(r.period_end)}
                  </p>
                  <p className="text-xs text-foreground/60 mt-0.5">
                    {r.snapshot.progress !== undefined && `${r.snapshot.progress}% complete · `}
                    {r.created_by?.name ?? "—"} · {fmtDate(r.created_at)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <HealthPill health={r.health} />
                  {r.is_final ? (
                    <Pill className="bg-foreground/5 text-foreground/70 border-foreground/15">
                      <Lock className="h-3 w-3 mr-1" />
                      Final
                    </Pill>
                  ) : (
                    <Pill className="bg-sky-500/10 text-sky-700 border-sky-500/30 dark:text-sky-300">Draft</Pill>
                  )}
                </div>
              </div>
              <p className="text-sm mt-2 text-foreground/80">{r.summary}</p>
              {lines(r.blockers).length > 0 && <p className="text-xs text-red-700 dark:text-red-400 mt-1">{lines(r.blockers).length} risk(s) / decision(s) flagged</p>}
              <div className="mt-3 flex flex-wrap gap-2">
                <Link to={`/admin/delivery/reports/${r.id}`} className={buttonGhost}>
                  <Printer className="h-4 w-4" />
                  View / print
                </Link>
                {manage && !r.is_final && (
                  <>
                    <button type="button" onClick={() => setEditing(r)} className={buttonGhost}>
                      <Pencil className="h-4 w-4" />
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={finalize.isPending}
                      onClick={() =>
                        finalize.mutate(
                          { id: r.id, action: "finalize" },
                          {
                            onSuccess: () => toast({ title: "Report is final", description: "It can no longer be changed." }),
                            onError: (error) => toast({ variant: "destructive", title: "Not saved", description: serverMessage(error, "Please try again.") }),
                          },
                        )
                      }
                      className={buttonGhost}
                    >
                      <Lock className="h-4 w-4" />
                      Make final
                    </button>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      {creating && <NewReport project={project} onClose={() => setCreating(false)} />}
      {editing && (
        <FormSheet
          resource="reports"
          title="Edit report"
          fields={reportFields}
          initial={toValues(reportFields, editing as unknown as Record<string, unknown>)}
          recordId={editing.id}
          deleteText="The draft report is deleted."
          onClose={() => setEditing(null)}
        />
      )}
    </section>
  )
}
