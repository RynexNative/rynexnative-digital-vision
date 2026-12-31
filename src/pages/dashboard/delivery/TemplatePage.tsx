import { useState } from "react"
import { Link, useNavigate, useParams } from "react-router-dom"
import { ArrowDown, ArrowLeft, ArrowUp, Copy, FileText, Loader2, Pencil, Plus, Trash2 } from "lucide-react"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { usePermissions } from "@/features/dashboard/access"
import { buttonGhost } from "@/features/dashboard/styles"
import { ErrorState, ListSkeleton, Pill } from "@/features/dashboard/ui"
import { useAction, useDocumentTypes, useRemove, useTemplate } from "@/features/delivery/api"
import { templateDocumentFields, templateFields, templatePhaseFields } from "@/features/delivery/fields"
import { FormSheet, toValues } from "@/features/delivery/FormSheet"
import { type ProjectTemplate, type TemplateDocument, type TemplatePhase } from "@/features/delivery/types"
import { useToast } from "@/hooks/use-toast"
import { serverMessage } from "@/lib/api"

type Removing = { kind: "phase"; item: TemplatePhase } | { kind: "document"; item: TemplateDocument } | { kind: "template"; item: ProjectTemplate }

/** One template: its phases in order and the documents each asks for. Approvers edit it. */
export default function TemplatePage() {
  const { id = "" } = useParams()
  const navigate = useNavigate()
  const { toast } = useToast()
  const { can } = usePermissions()
  const edit = can("delivery.approve")
  const { data: template, isLoading, isError, refetch } = useTemplate(id)
  const { data: library = [] } = useDocumentTypes()
  const movePhase = useAction("template-phases")
  const duplicate = useAction<ProjectTemplate>("templates")
  const removePhase = useRemove("template-phases")
  const removeDoc = useRemove("template-documents")
  const removeTemplate = useRemove("templates")
  const [editingTemplate, setEditingTemplate] = useState(false)
  const [phase, setPhase] = useState<TemplatePhase | "new" | null>(null)
  const [doc, setDoc] = useState<{ phase: TemplatePhase; item?: TemplateDocument } | null>(null)
  const [removing, setRemoving] = useState<Removing | null>(null)

  if (isLoading) return <ListSkeleton rows={4} />
  if (isError || !template) return <ErrorState onRetry={() => refetch()} />
  const failed = (title: string) => (error: unknown) => toast({ variant: "destructive", title, description: serverMessage(error, "Please try again.") })

  const confirmRemove = () => {
    if (!removing) return
    if (removing.kind === "phase") removePhase.mutate(removing.item.id, { onError: failed("Not removed") })
    if (removing.kind === "document") removeDoc.mutate(removing.item.id, { onError: failed("Not removed") })
    if (removing.kind === "template")
      removeTemplate.mutate(removing.item.id, {
        onSuccess: () => {
          toast({ title: "Template deleted" })
          navigate("/admin/delivery/templates")
        },
        onError: failed("Not deleted"),
      })
  }

  return (
    <div>
      <Link to="/admin/delivery/templates" className="inline-flex items-center gap-1.5 min-h-11 -my-2 pr-3 text-sm text-foreground/60 hover:text-foreground mb-2">
        <ArrowLeft className="h-4 w-4" />
        Templates
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-3 mb-6">
        <div className="min-w-0 max-w-2xl">
          <h1 className="text-2xl md:text-3xl font-bold font-poppins flex flex-wrap items-center gap-3">
            {template.name}
            {!template.is_active && <Pill className="bg-foreground/5 text-foreground/60 border-foreground/15">Not offered</Pill>}
          </h1>
          {template.description && <p className="text-foreground/65 mt-1">{template.description}</p>}
          <p className="text-sm text-foreground/55 mt-2">
            Used by {template.projects} project{template.projects === 1 ? "" : "s"}. Changes apply to projects started from now on; running projects keep their own phases.
          </p>
        </div>
        {edit && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={duplicate.isPending}
              onClick={() =>
                duplicate.mutate(
                  { id: template.id, action: "duplicate", body: {} },
                  { onSuccess: (copy) => navigate(`/admin/delivery/templates/${copy.id}`), onError: failed("Not copied") },
                )
              }
              className={buttonGhost}
            >
              {duplicate.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Copy className="h-4 w-4" />}
              Duplicate
            </button>
            <button type="button" onClick={() => setEditingTemplate(true)} className={buttonGhost}>
              <Pencil className="h-4 w-4" />
              Edit
            </button>
          </div>
        )}
      </div>

      <ol className="space-y-4">
        {template.phases.map((p, i) => (
          <li key={p.id} className="glass rounded-2xl p-4">
            <div className="flex items-start gap-3">
              <span className="h-8 w-8 rounded-full bg-primary text-white font-bold text-sm flex items-center justify-center flex-shrink-0">{i + 1}</span>
              <div className="flex-1 min-w-0">
                <p className="font-semibold">{p.name}</p>
                {p.description && <p className="text-sm text-foreground/60">{p.description}</p>}
              </div>
              {edit && (
                <span className="flex items-center -mr-1">
                  <button
                    type="button"
                    disabled={i === 0 || movePhase.isPending}
                    onClick={() => movePhase.mutate({ id: p.id, action: "move", body: { direction: "up" } }, { onError: failed("Not moved") })}
                    aria-label={`Move ${p.name} up`}
                    className="p-2 rounded-lg hover:bg-foreground/5 disabled:opacity-25"
                  >
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    disabled={i === template.phases.length - 1 || movePhase.isPending}
                    onClick={() => movePhase.mutate({ id: p.id, action: "move", body: { direction: "down" } }, { onError: failed("Not moved") })}
                    aria-label={`Move ${p.name} down`}
                    className="p-2 rounded-lg hover:bg-foreground/5 disabled:opacity-25"
                  >
                    <ArrowDown className="h-4 w-4" />
                  </button>
                  <button type="button" onClick={() => setPhase(p)} aria-label={`Rename ${p.name}`} className="p-2 rounded-lg hover:bg-foreground/5">
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setRemoving({ kind: "phase", item: p })}
                    aria-label={`Remove ${p.name}`}
                    className="p-2 rounded-lg text-red-600 hover:bg-red-500/10"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </span>
              )}
            </div>
            <ul className="mt-3 sm:ml-11 space-y-1.5">
              {p.documents.map((d) => (
                <li key={d.id} className="flex items-center gap-2 text-sm rounded-xl bg-foreground/[0.03] px-3 py-2">
                  <FileText className="h-4 w-4 text-primary flex-shrink-0" />
                  <span className="flex-1 min-w-0">
                    <span className="font-medium">{d.name}</span>
                    <span className="ml-2 inline-flex flex-wrap gap-1 align-middle">
                      {d.required ? (
                        <Pill className="bg-primary/10 text-primary border-primary/30">Required</Pill>
                      ) : (
                        <Pill className="bg-foreground/5 text-foreground/60 border-foreground/15">Optional</Pill>
                      )}
                      {d.applies_to !== "all" && (
                        <Pill className="bg-foreground/5 text-foreground/70 border-foreground/15">{d.applies_to === "client" ? "Client projects" : "Own projects"}</Pill>
                      )}
                    </span>
                  </span>
                  {edit && (
                    <span className="flex items-center -mr-1">
                      <button type="button" onClick={() => setDoc({ phase: p, item: d })} aria-label={`Edit ${d.name}`} className="p-1.5 rounded-lg hover:bg-foreground/5">
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setRemoving({ kind: "document", item: d })}
                        aria-label={`Remove ${d.name}`}
                        className="p-1.5 rounded-lg text-red-600 hover:bg-red-500/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </span>
                  )}
                </li>
              ))}
              {p.documents.length === 0 && <li className="text-sm text-foreground/50 px-1">No documents: the phase is signed off on the work itself.</li>}
              {edit && (
                <li>
                  <button type="button" onClick={() => setDoc({ phase: p })} className="text-sm text-primary font-medium inline-flex items-center gap-1 px-1 min-h-9">
                    <Plus className="h-4 w-4" />
                    Add a document
                  </button>
                </li>
              )}
            </ul>
          </li>
        ))}
      </ol>
      {template.phases.length === 0 && <p className="text-sm text-foreground/60">No phases yet.</p>}

      {edit && (
        <div className="flex flex-wrap justify-between gap-2 mt-5">
          <button type="button" onClick={() => setPhase("new")} className={buttonGhost}>
            <Plus className="h-4 w-4" />
            Add a phase
          </button>
          <button
            type="button"
            onClick={() => setRemoving({ kind: "template", item: template })}
            className="h-9 px-3 rounded-lg text-sm font-medium text-red-600 hover:bg-red-500/10 inline-flex items-center gap-1.5"
          >
            <Trash2 className="h-4 w-4" />
            Delete template
          </button>
        </div>
      )}

      {editingTemplate && (
        <FormSheet
          resource="templates"
          title={`Edit ${template.name}`}
          fields={templateFields}
          initial={toValues(templateFields, template as unknown as Record<string, unknown>)}
          recordId={template.id}
          onClose={() => setEditingTemplate(false)}
        />
      )}
      {phase && (
        <FormSheet
          resource="template-phases"
          title={phase === "new" ? "Add a phase" : `Edit ${phase.name}`}
          fields={templatePhaseFields}
          initial={phase === "new" ? {} : toValues(templatePhaseFields, phase as unknown as Record<string, unknown>)}
          recordId={phase === "new" ? undefined : phase.id}
          extra={phase === "new" ? { template: template.id } : undefined}
          onClose={() => setPhase(null)}
        />
      )}
      {doc && (
        <FormSheet
          resource="template-documents"
          title={doc.item ? doc.item.name : `Add a document to ${doc.phase.name}`}
          description={doc.item ? doc.item.description : "Not in the list? Add it to the Document library first."}
          fields={templateDocumentFields(
            library.filter((l) => l.is_active && !doc.phase.documents.some((d) => d.doc_type === l.id)),
            !doc.item,
          )}
          initial={doc.item ? toValues(templateDocumentFields([], false), doc.item as unknown as Record<string, unknown>) : { required: true, applies_to: "all" }}
          recordId={doc.item?.id}
          extra={doc.item ? undefined : { phase: doc.phase.id }}
          onClose={() => setDoc(null)}
        />
      )}
      <AlertDialog open={!!removing} onOpenChange={(o) => !o && setRemoving(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{removing?.kind === "template" ? `Delete the template ${removing.item.name}?` : `Remove ${removing?.item.name}?`}</AlertDialogTitle>
            <AlertDialogDescription>
              {removing?.kind === "template"
                ? "It is no longer offered. Projects started from it keep their phases and documents."
                : removing?.kind === "phase"
                  ? "The phase and its documents leave this template. Projects already started keep theirs."
                  : "New projects will no longer be asked for it in this phase. It stays in the library."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep</AlertDialogCancel>
            <AlertDialogAction className="bg-red-600 hover:bg-red-700 text-white" onClick={confirmRemove}>
              {removing?.kind === "template" ? "Delete" : "Remove"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
