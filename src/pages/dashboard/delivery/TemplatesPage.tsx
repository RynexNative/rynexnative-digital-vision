import { useState } from "react"
import { Link, useNavigate, useSearchParams } from "react-router-dom"
import { ArrowLeft, ExternalLink, FileText, LayoutTemplate, Pencil, Plus } from "lucide-react"
import { usePermissions } from "@/features/dashboard/access"
import { buttonGhost } from "@/features/dashboard/styles"
import { EmptyState, ErrorState, FilterTabs, ListSkeleton, PageHeader, Pill, SearchInput } from "@/features/dashboard/ui"
import { useDocumentTypes, useTemplates } from "@/features/delivery/api"
import { documentTypeFields, templateFields } from "@/features/delivery/fields"
import { FormSheet, toValues } from "@/features/delivery/FormSheet"
import type { DocumentType, ProjectTemplate } from "@/features/delivery/types"
import { cn } from "@/lib/utils"

const METHOD: Record<string, string> = { waterfall: "Phase by phase", agile: "Sprints", hybrid: "Hybrid" }

function TemplateList() {
  const { can } = usePermissions()
  const navigate = useNavigate()
  const { data, isLoading, isError, refetch } = useTemplates()
  const [adding, setAdding] = useState(false)
  if (isLoading) return <ListSkeleton rows={4} />
  if (isError) return <ErrorState onRetry={() => refetch()} />
  return (
    <section>
      {can("delivery.approve") && (
        <div className="flex justify-end mb-3">
          <button type="button" onClick={() => setAdding(true)} className={buttonGhost}>
            <Plus className="h-4 w-4" />
            New template
          </button>
        </div>
      )}
      {!data?.length ? (
        <EmptyState title="No templates" text="Create one, or save a project's phases as a template from its page." />
      ) : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
          {data.map((t) => {
            const docs = t.phases.reduce((n, p) => n + p.documents.length, 0)
            const required = t.phases.reduce((n, p) => n + p.documents.filter((d) => d.required).length, 0)
            return (
              <Link
                key={t.id}
                to={`/admin/delivery/templates/${t.id}`}
                className={cn("block glass rounded-2xl p-4 hover:border-primary/40 transition-colors", !t.is_active && "opacity-60")}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="font-semibold flex items-center gap-2">
                    <LayoutTemplate className="h-4 w-4 text-primary flex-shrink-0" />
                    {t.name}
                  </p>
                  {!t.is_active && <Pill className="bg-foreground/5 text-foreground/60 border-foreground/15">Not offered</Pill>}
                </div>
                {t.description && <p className="text-sm text-foreground/65 mt-1">{t.description}</p>}
                <ol className="mt-3 flex flex-wrap gap-1">
                  {t.phases.map((p, i) => (
                    <li key={p.id} className="text-[11px] rounded-full bg-foreground/[0.06] px-2 py-0.5">
                      {i + 1}. {p.name}
                    </li>
                  ))}
                </ol>
                <p className="text-xs text-foreground/55 mt-3">
                  {t.phases.length} phases · {docs} documents ({required} required) · {METHOD[t.methodology] ?? t.methodology} · used by {t.projects} project
                  {t.projects === 1 ? "" : "s"}
                </p>
              </Link>
            )
          })}
        </div>
      )}
      {adding && (
        <FormSheet<ProjectTemplate>
          resource="templates"
          title="New template"
          description="Name it, then add its phases and their documents on the next page."
          fields={templateFields}
          initial={{ methodology: "waterfall", is_active: true, sort_order: 500 }}
          onSaved={(t) => navigate(`/admin/delivery/templates/${t.id}`)}
          onClose={() => setAdding(false)}
        />
      )}
    </section>
  )
}

function Library() {
  const { can } = usePermissions()
  const edit = can("delivery.approve")
  const { data, isLoading, isError, refetch } = useDocumentTypes()
  const [editing, setEditing] = useState<DocumentType | "new" | null>(null)
  const [q, setQ] = useState("")
  if (isLoading) return <ListSkeleton rows={4} />
  if (isError) return <ErrorState onRetry={() => refetch()} />
  const term = q.trim().toLowerCase()
  const shown = (data ?? []).filter((d) => !term || d.name.toLowerCase().includes(term) || d.description.toLowerCase().includes(term))
  return (
    <section>
      <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between mb-3">
        <p className="text-sm text-foreground/60 max-w-xl">
          Every document we know how to produce. Templates pick from here; edit a description or a template link once and every template uses it.
        </p>
        <div className="flex gap-2">
          <div className="w-full sm:w-64">
            <SearchInput value={q} onChange={setQ} placeholder="Find a document" />
          </div>
          {edit && (
            <button type="button" onClick={() => setEditing("new")} className={buttonGhost}>
              <Plus className="h-4 w-4" />
              Add
            </button>
          )}
        </div>
      </div>
      <ul className="glass rounded-2xl divide-y divide-border">
        {shown.map((d) => (
          <li key={d.id} className={cn("p-3 sm:p-4 flex gap-3 items-start", !d.is_active && "opacity-55")}>
            <FileText className="h-5 w-5 text-primary mt-0.5 flex-shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="font-medium flex flex-wrap items-center gap-2">
                {d.name}
                {!d.is_active && <Pill className="bg-foreground/5 text-foreground/60 border-foreground/15">Not in use</Pill>}
              </p>
              <p className="text-sm text-foreground/65 mt-0.5">{d.description}</p>
              <p className="text-xs text-foreground/50 mt-1">
                {d.used_in.length ? `In: ${d.used_in.join(", ")}` : "Not in any template yet"}
                {d.template_url && (
                  <>
                    {" · "}
                    <a href={d.template_url} target="_blank" rel="noopener noreferrer" className="text-primary inline-flex items-center gap-1">
                      <ExternalLink className="h-3 w-3" />
                      Our template
                    </a>
                  </>
                )}
              </p>
            </div>
            {edit && (
              <button type="button" onClick={() => setEditing(d)} className="text-foreground/55 hover:text-foreground p-2 -m-1" aria-label={`Edit ${d.name}`}>
                <Pencil className="h-4 w-4" />
              </button>
            )}
          </li>
        ))}
      </ul>
      {editing && (
        <FormSheet
          resource="document-types"
          title={editing === "new" ? "Add to the library" : `Edit ${editing.name}`}
          fields={documentTypeFields}
          initial={editing === "new" ? { is_active: true, sort_order: 900 } : toValues(documentTypeFields, editing as unknown as Record<string, unknown>)}
          recordId={editing === "new" ? undefined : editing.id}
          deleteText="It is removed from the library. One that templates still ask for cannot be removed; turn it off instead."
          onClose={() => setEditing(null)}
        />
      )}
    </section>
  )
}

/** How each kind of project runs (templates), and the documents they can ask for (library) */
export default function TemplatesPage() {
  const [params, setParams] = useSearchParams()
  const tab = params.get("tab") === "library" ? "library" : "templates"
  return (
    <div>
      <Link to="/admin/delivery" className="inline-flex items-center gap-1.5 min-h-11 -my-2 pr-3 text-sm text-foreground/60 hover:text-foreground mb-2">
        <ArrowLeft className="h-4 w-4" />
        Projects
      </Link>
      <PageHeader title="Templates & documents" subtitle="Not every project runs the same way. A template sets a kind of project's phases and the documents each phase needs." />
      <div className="mb-5">
        <FilterTabs
          value={tab}
          onChange={(v) => setParams(v === "library" ? { tab: "library" } : {}, { replace: true })}
          options={[
            { id: "templates", label: "Templates" },
            { id: "library", label: "Document library" },
          ]}
        />
      </div>
      {tab === "templates" ? <TemplateList /> : <Library />}
    </div>
  )
}
