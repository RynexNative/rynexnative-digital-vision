import { useNavigate, useParams } from "react-router-dom"
import { ArrowLeft, Printer } from "lucide-react"
import { buttonGhost, buttonPrimary } from "@/features/dashboard/styles"
import { ErrorState, ListSkeleton } from "@/features/dashboard/ui"
import { useProject, useReport } from "@/features/delivery/api"
import { HEALTH, PHASE_STATUS, STATUS, fmtDate, lines } from "@/features/delivery/types"

function Section({ title, text, empty }: { title: string; text: string; empty: string }) {
  const items = lines(text)
  return (
    <section className="mb-6 break-inside-avoid">
      <h2 className="font-semibold text-base border-b border-slate-200 pb-1 mb-2">{title}</h2>
      {items.length ? (
        <ul className="list-disc pl-5 space-y-1 text-sm">
          {items.map((l, i) => (
            <li key={i}>{l}</li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-slate-500">{empty}</p>
      )}
    </section>
  )
}

/** A status report on paper (or "Save as PDF" to send to the client) */
export default function ReportPrintPage() {
  const { id = "" } = useParams()
  const navigate = useNavigate()
  const { data: report, isLoading, isError, refetch } = useReport(id)
  const { data: project } = useProject(report?.project ?? "")
  if (isLoading) return <ListSkeleton rows={4} />
  if (isError || !report) return <ErrorState onRetry={() => refetch()} />
  const s = report.snapshot
  const health = HEALTH[report.health]
  const dot = report.health === "on_track" ? "#10b981" : report.health === "at_risk" ? "#f59e0b" : "#ef4444"

  return (
    <div className="print:text-black">
      <div className="flex flex-wrap justify-between gap-2 mb-6 print:hidden">
        <button type="button" onClick={() => navigate(-1)} className={buttonGhost}>
          <ArrowLeft className="h-4 w-4" />
          Back
        </button>
        <button type="button" onClick={() => window.print()} className={buttonPrimary}>
          <Printer className="h-4 w-4" />
          Print or save as PDF
        </button>
      </div>
      <article className="bg-white text-slate-900 rounded-2xl border border-slate-200 p-5 sm:p-10 print:border-0 print:p-0 max-w-4xl mx-auto">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-slate-900 pb-4 mb-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-700">RynexNative · Project status report</p>
            <h1 className="text-2xl font-bold font-poppins mt-1">{project?.name ?? "Project"}</h1>
            <p className="text-sm text-slate-600 mt-1">
              {project?.code}
              {project && ` · ${project.kind === "internal" ? "Internal project" : project.client_name}`}
              {project?.manager && ` · Project manager: ${project.manager.name}`}
            </p>
          </div>
          <div className="text-right text-sm">
            <p className="font-semibold">
              {fmtDate(report.period_start)} – {fmtDate(report.period_end)}
            </p>
            <p className="mt-1 inline-flex items-center gap-2 font-semibold">
              <span className="h-3 w-3 rounded-full inline-block" style={{ background: dot }} />
              {health.label}
            </p>
            {!report.is_final && <p className="text-xs text-amber-700 mt-1">Draft</p>}
          </div>
        </header>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6 text-sm">
          <div className="rounded-lg border border-slate-200 p-3">
            <p className="text-[11px] uppercase tracking-wider text-slate-500">Complete</p>
            <p className="text-xl font-bold">{s.progress ?? "—"}%</p>
          </div>
          <div className="rounded-lg border border-slate-200 p-3">
            <p className="text-[11px] uppercase tracking-wider text-slate-500">Current phase</p>
            <p className="font-semibold">{s.current_phase ?? (project ? STATUS[project.status].label : "—")}</p>
          </div>
          <div className="rounded-lg border border-slate-200 p-3">
            <p className="text-[11px] uppercase tracking-wider text-slate-500">Documents approved</p>
            <p className="text-xl font-bold">
              {s.documents_done ?? 0}/{s.documents_required ?? 0}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 p-3">
            <p className="text-[11px] uppercase tracking-wider text-slate-500">Delivery date</p>
            <p className="font-semibold">{fmtDate(s.target_date ?? null)}</p>
          </div>
        </div>

        <section className="mb-6">
          <h2 className="font-semibold text-base border-b border-slate-200 pb-1 mb-2">Summary</h2>
          <p className="text-sm whitespace-pre-line">{report.summary}</p>
        </section>
        <Section title="Done in this period" text={report.accomplishments} empty="Nothing recorded." />
        <Section title="Next steps" text={report.next_steps} empty="Nothing planned yet." />
        <Section title="Risks, issues and decisions needed" text={report.blockers} empty="None." />

        {s.phases && s.phases.length > 0 && (
          <section className="mb-6 break-inside-avoid">
            <h2 className="font-semibold text-base border-b border-slate-200 pb-1 mb-2">Phases</h2>
            <table className="w-full text-sm">
              <tbody>
                {s.phases.map((p) => (
                  <tr key={p.name} className="border-b border-slate-100">
                    <td className="py-1.5 pr-3">{p.name}</td>
                    <td className="py-1.5 pr-3 text-slate-600">{PHASE_STATUS[p.status]?.label ?? p.status}</td>
                    <td className="py-1.5 w-40">
                      <div className="h-2 rounded-full bg-slate-200 overflow-hidden">
                        <div className="h-full bg-emerald-600" style={{ width: `${p.progress}%` }} />
                      </div>
                    </td>
                    <td className="py-1.5 pl-3 text-right tabular-nums w-12">{p.progress}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        <section className="grid grid-cols-3 gap-3 text-sm mb-8">
          <p>
            Tasks done:{" "}
            <strong>
              {s.tasks_done ?? 0}/{s.tasks_total ?? 0}
            </strong>
            {s.tasks_overdue ? <span className="text-red-700"> ({s.tasks_overdue} overdue)</span> : null}
          </p>
          <p>
            Milestones:{" "}
            <strong>
              {s.milestones_done ?? 0}/{s.milestones_total ?? 0}
            </strong>
            {s.milestones_overdue ? <span className="text-red-700"> ({s.milestones_overdue} overdue)</span> : null}
          </p>
          <p>
            Open risks / issues: <strong>{(s.risks_open ?? 0) + (s.issues_open ?? 0)}</strong>
          </p>
        </section>

        <footer className="text-xs text-slate-500 border-t border-slate-200 pt-3 flex flex-wrap justify-between gap-2">
          <span>
            Prepared by {report.created_by?.name ?? "—"} on {fmtDate(report.created_at)}
          </span>
          <span>Figures as recorded on {s.taken_at ? fmtDate(s.taken_at) : fmtDate(report.created_at)}</span>
        </footer>
      </article>
    </div>
  )
}
