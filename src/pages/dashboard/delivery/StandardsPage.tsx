import { useState } from "react"
import { Link } from "react-router-dom"
import { ArrowLeft, ExternalLink, Pencil, Plus } from "lucide-react"
import { usePermissions } from "@/features/dashboard/access"
import { buttonGhost } from "@/features/dashboard/styles"
import { ErrorState, ListSkeleton, PageHeader, Pill } from "@/features/dashboard/ui"
import { useDocumentTypes } from "@/features/delivery/api"
import { documentTypeFields } from "@/features/delivery/fields"
import { FormSheet, toValues } from "@/features/delivery/FormSheet"
import { PHASES, type DocumentType } from "@/features/delivery/types"
import { cn } from "@/lib/utils"

const FOR: Record<string, string> = { all: "All projects", client: "Client projects", internal: "Our own projects" }

/** Our documentation standard: what each phase of a project must produce */
export default function StandardsPage() {
  const { can } = usePermissions()
  const edit = can("delivery.approve")
  const { data, isLoading, isError, refetch } = useDocumentTypes()
  const [editing, setEditing] = useState<DocumentType | "new" | null>(null)

  return (
    <div>
      <Link to="/admin/delivery" className="inline-flex items-center gap-1.5 min-h-11 -my-2 pr-3 text-sm text-foreground/60 hover:text-foreground mb-2">
        <ArrowLeft className="h-4 w-4" />
        Projects
      </Link>
      <PageHeader
        title="Document standard"
        subtitle="What every project must produce, phase by phase. New projects get these document slots; required ones hold the phase gate until approved."
        action={
          edit && (
            <button type="button" onClick={() => setEditing("new")} className={buttonGhost}>
              <Plus className="h-4 w-4" />
              Add a document
            </button>
          )
        }
      />
      {isLoading ? (
        <ListSkeleton rows={4} />
      ) : isError ? (
        <ErrorState onRetry={() => refetch()} />
      ) : (
        <div className="space-y-6">
          {PHASES.map((phase, i) => {
            const items = (data ?? []).filter((d) => d.phase === phase.key)
            return (
              <section key={phase.key}>
                <h2 className="font-semibold mb-2 flex items-center gap-2">
                  <span className="h-6 w-6 rounded-full bg-primary text-white text-xs font-bold flex items-center justify-center">{i + 1}</span>
                  {phase.label}
                </h2>
                {!items.length ? (
                  <p className="text-sm text-foreground/55">No documents for this phase.</p>
                ) : (
                  <ul className="glass rounded-2xl divide-y divide-border">
                    {items.map((d) => (
                      <li key={d.id} className={cn("p-3 sm:p-4 flex gap-3 items-start", !d.is_active && "opacity-55")}>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium flex flex-wrap items-center gap-2">
                            {d.name}
                            {d.required ? (
                              <Pill className="bg-primary/10 text-primary border-primary/30">Required</Pill>
                            ) : (
                              <Pill className="bg-foreground/5 text-foreground/60 border-foreground/15">Optional</Pill>
                            )}
                            {d.applies_to !== "all" && <Pill className="bg-foreground/5 text-foreground/70 border-foreground/15">{FOR[d.applies_to]}</Pill>}
                            {!d.is_active && <Pill className="bg-foreground/5 text-foreground/60 border-foreground/15">Not in use</Pill>}
                          </p>
                          <p className="text-sm text-foreground/65 mt-1">{d.description}</p>
                          {d.template_url && (
                            <a href={d.template_url} target="_blank" rel="noopener noreferrer" className="text-xs text-primary inline-flex items-center gap-1 mt-1">
                              <ExternalLink className="h-3 w-3" />
                              Template
                            </a>
                          )}
                        </div>
                        {edit && (
                          <button type="button" onClick={() => setEditing(d)} className="text-foreground/55 hover:text-foreground p-2 -m-1" aria-label={`Edit ${d.name}`}>
                            <Pencil className="h-4 w-4" />
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )
          })}
        </div>
      )}
      {editing && (
        <FormSheet
          resource="document-types"
          title={editing === "new" ? "Add to the standard" : `Edit ${editing.name}`}
          description="Applies to projects created from now on. Existing projects keep their documents (add one to a project from its Documents tab)."
          fields={documentTypeFields}
          initial={
            editing === "new"
              ? { phase: "initiation", applies_to: "all", required: true, is_active: true, sort_order: 500 }
              : toValues(documentTypeFields, editing as unknown as Record<string, unknown>)
          }
          recordId={editing === "new" ? undefined : editing.id}
          deleteText="It is removed from the standard. Projects that already have it keep their document."
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  )
}
