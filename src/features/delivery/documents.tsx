import { useState } from "react"
import { CheckCircle2, ChevronDown, Download, ExternalLink, FileText, Link2, Loader2, Pencil, Plus, RotateCcw, Send, Upload, XCircle } from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { usePermissions } from "@/features/dashboard/access"
import { buttonGhost, buttonPrimary, inputClass } from "@/features/dashboard/styles"
import { EmptyState, ErrorState, ListSkeleton, Pill } from "@/features/dashboard/ui"
import { ReasonDialog } from "@/features/farm/ReasonDialog"
import { useToast } from "@/hooks/use-toast"
import { serverMessage, validationMessage } from "@/lib/api"
import { cn } from "@/lib/utils"
import { downloadVersion, useAction, useProjectDocuments, useUpload } from "./api"
import { documentFields } from "./fields"
import { FormSheet, toValues } from "./FormSheet"
import { DOC_STATUS, fmtDate, fmtSize, type Phase, type ProjectDocument, type Version } from "./types"

const ACCEPT = ".pdf,.doc,.docx,.odt,.rtf,.txt,.md,.xls,.xlsx,.ods,.csv,.ppt,.pptx,.odp,.png,.jpg,.jpeg,.webp,.zip,.drawio,.fig,.sql,.json,.yaml,.yml"

/* ------------------------------------------------------------------ upload a version */

function UploadSheet({ doc, onClose }: { doc: ProjectDocument; onClose: () => void }) {
  const { toast } = useToast()
  const upload = useUpload()
  const [mode, setMode] = useState<"file" | "link">("file")
  const [file, setFile] = useState<File | null>(null)
  const [link, setLink] = useState("")
  const [note, setNote] = useState("")
  const [submit, setSubmit] = useState(true)
  const next = (doc.versions[0]?.number ?? 0) + 1

  const send = (e: React.FormEvent) => {
    e.preventDefault()
    upload.mutate(
      { document: doc.id, file: mode === "file" ? file : null, link: mode === "link" ? link : "", note, submit },
      {
        onSuccess: () => {
          toast({ title: `${doc.title} v${next} uploaded ✅`, description: submit ? "Sent for approval." : "Saved as a draft." })
          onClose()
        },
        onError: (error) => toast({ variant: "destructive", title: "Not uploaded", description: validationMessage(error) ?? serverMessage(error, "Please try again.") }),
      },
    )
  }

  return (
    <Sheet open onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="right" className="w-full sm:max-w-lg overflow-y-auto">
        <SheetHeader className="mb-5 text-left pr-10">
          <SheetTitle>
            {doc.title} · version {next}
          </SheetTitle>
          <SheetDescription>{doc.description || "Upload the document, or link to it if it lives in Google Docs, Figma or Drive."}</SheetDescription>
        </SheetHeader>
        <form onSubmit={send} className="space-y-4">
          <div role="tablist" className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-card/60 border border-foreground/10">
            {(["file", "link"] as const).map((m) => (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={mode === m}
                onClick={() => setMode(m)}
                className={cn(
                  "h-10 rounded-lg text-sm font-medium inline-flex items-center justify-center gap-2",
                  mode === m ? "bg-primary text-primary-foreground" : "hover:bg-foreground/5",
                )}
              >
                {m === "file" ? <Upload className="h-4 w-4" /> : <Link2 className="h-4 w-4" />}
                {m === "file" ? "File" : "Link"}
              </button>
            ))}
          </div>
          {mode === "file" ? (
            <label className="block">
              <span className="block text-sm font-medium mb-1.5">File *</span>
              <input
                type="file"
                required
                accept={ACCEPT}
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                className="block w-full text-sm file:mr-3 file:h-10 file:px-4 file:rounded-lg file:border-0 file:bg-primary/10 file:text-primary file:font-medium"
              />
              <span className="block text-xs text-foreground/55 mt-1.5">PDF, Word, Excel, PowerPoint, images or ZIP, up to 25 MB. Kept privately on our server.</span>
              {file && (
                <span className="block text-xs mt-1">
                  {file.name} · {fmtSize(file.size)}
                </span>
              )}
            </label>
          ) : (
            <label className="block">
              <span className="block text-sm font-medium mb-1.5">Link *</span>
              <input type="url" required value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://docs.google.com/..." className={inputClass} />
              <span className="block text-xs text-foreground/55 mt-1.5">Make sure the team can open it (sharing settings).</span>
            </label>
          )}
          <label className="block">
            <span className="block text-sm font-medium mb-1.5">What changed</span>
            <input value={note} onChange={(e) => setNote(e.target.value)} placeholder={next === 1 ? "e.g. First draft" : "e.g. Added the budget section"} className={inputClass} />
          </label>
          <label className="flex items-start gap-3 rounded-xl border border-border p-3 cursor-pointer">
            <input type="checkbox" checked={submit} onChange={(e) => setSubmit(e.target.checked)} className="mt-1 h-4 w-4 accent-[hsl(var(--primary))]" />
            <span>
              <span className="block text-sm font-medium">Send for approval now</span>
              <span className="block text-xs text-foreground/60">Otherwise it stays a draft you can send later.</span>
            </span>
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="h-11 px-4 rounded-xl glass font-medium">
              Cancel
            </button>
            <button type="submit" disabled={upload.isPending} className={buttonPrimary}>
              {upload.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
              Upload
            </button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  )
}

/* ------------------------------------------------------------------ review */

function ReviewDialog({ doc, onClose }: { doc: ProjectDocument; onClose: () => void }) {
  const { toast } = useToast()
  const act = useAction("documents")
  const [comment, setComment] = useState("")
  const latest = doc.versions[0]
  const decide = (decision: "approved" | "changes") =>
    act.mutate(
      { id: doc.id, action: "review", body: { decision, comment } },
      {
        onSuccess: () => {
          toast({ title: decision === "approved" ? `${doc.title} approved ✅` : "Sent back for changes" })
          onClose()
        },
        onError: (error) => toast({ variant: "destructive", title: "Not saved", description: validationMessage(error) ?? serverMessage(error, "Please try again.") }),
      },
    )
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Review {doc.title}</DialogTitle>
          <DialogDescription>
            Version {latest?.number}
            {latest?.note && ` · ${latest.note}`}
            {latest?.uploaded_by && ` · by ${latest.uploaded_by.name}`}
          </DialogDescription>
        </DialogHeader>
        {latest && <VersionOpen version={latest} />}
        <label className="block">
          <span className="block text-sm font-medium mb-1.5">Comment</span>
          <textarea
            rows={3}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Required when asking for changes"
            className={cn(inputClass, "text-sm resize-y")}
          />
        </label>
        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
          <button
            type="button"
            disabled={act.isPending || comment.trim().length < 5}
            onClick={() => decide("changes")}
            className="h-11 px-4 rounded-xl border border-red-500/40 text-red-700 dark:text-red-300 font-medium inline-flex items-center justify-center gap-2 disabled:opacity-40"
          >
            <XCircle className="h-4 w-4" />
            Request changes
          </button>
          <button type="button" disabled={act.isPending} onClick={() => decide("approved")} className={buttonPrimary}>
            {act.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
            Approve
          </button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

/* ------------------------------------------------------------------ versions */

function VersionOpen({ version }: { version: Version }) {
  const { toast } = useToast()
  const [busy, setBusy] = useState(false)
  if (version.link) {
    return (
      <a href={version.link} target="_blank" rel="noopener noreferrer" className={buttonGhost}>
        <ExternalLink className="h-4 w-4" />
        Open link
      </a>
    )
  }
  if (!version.has_file) return null
  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        setBusy(true)
        try {
          await downloadVersion(version.id, version.original_name)
        } catch (error) {
          toast({ variant: "destructive", title: "Could not download", description: serverMessage(error, "Please try again.") })
        } finally {
          setBusy(false)
        }
      }}
      className={buttonGhost}
    >
      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
      {version.original_name || "Download"}
      {version.size ? <span className="text-foreground/50">· {fmtSize(version.size)}</span> : null}
    </button>
  )
}

function Versions({ doc }: { doc: ProjectDocument }) {
  return (
    <ol className="mt-3 space-y-2 border-l-2 border-border pl-4">
      {doc.versions.map((v) => (
        <li key={v.id} className="text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold">v{v.number}</span>
            <span className="text-foreground/60 text-xs">
              {fmtDate(v.uploaded_at)}
              {v.uploaded_by && ` · ${v.uploaded_by.name}`}
            </span>
            <VersionOpen version={v} />
          </div>
          {v.note && <p className="text-xs text-foreground/70 mt-0.5">{v.note}</p>}
          {v.reviews.map((r) => (
            <p key={r.id} className={cn("text-xs mt-1", r.decision === "approved" ? "text-emerald-700 dark:text-emerald-400" : "text-red-700 dark:text-red-400")}>
              {r.decision === "approved" ? "✓ Approved" : "✗ Changes requested"} by {r.reviewer?.name ?? "—"}, {fmtDate(r.reviewed_at)}
              {r.comment && `: “${r.comment}”`}
            </p>
          ))}
          {v.checksum && <p className="text-[10px] text-foreground/40 font-mono mt-0.5 break-all">SHA-256 {v.checksum}</p>}
        </li>
      ))}
    </ol>
  )
}

/* ------------------------------------------------------------------ one document */

function DocRow({ doc, phases }: { doc: ProjectDocument; phases: Phase[] }) {
  const { toast } = useToast()
  const { can } = usePermissions()
  const manage = can("delivery.manage")
  const approve = can("delivery.approve")
  const act = useAction("documents")
  const [open, setOpen] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [reviewing, setReviewing] = useState(false)
  const [dropping, setDropping] = useState(false)
  const [editing, setEditing] = useState(false)
  const latest = doc.versions[0]
  const status = DOC_STATUS[doc.status]
  const run = (action: string, body?: Record<string, unknown>, done?: string) =>
    act.mutate(
      { id: doc.id, action, body },
      {
        onSuccess: () => done && toast({ title: done }),
        onError: (error) => toast({ variant: "destructive", title: "Not saved", description: serverMessage(error, "Please try again.") }),
      },
    )
  const fields = documentFields(phases)

  return (
    <li className="glass rounded-xl p-3 sm:p-4">
      <div className="flex flex-wrap items-start gap-2">
        <FileText className="h-5 w-5 text-primary mt-0.5 flex-shrink-0" />
        <div className="flex-1 min-w-[12rem]">
          <p className="font-semibold leading-snug">
            {doc.title}
            {doc.required && <span className="ml-2 text-[10px] uppercase tracking-wider font-bold text-foreground/50">Required</span>}
          </p>
          <p className="text-xs text-foreground/60 mt-0.5">
            {latest ? (
              <>
                v{latest.number} · {latest.original_name || "link"} · {fmtDate(latest.uploaded_at)}
                {latest.uploaded_by && ` · ${latest.uploaded_by.name}`}
              </>
            ) : (
              "Nothing uploaded yet"
            )}
            {doc.owner && ` · prepared by ${doc.owner.name}`}
            {doc.due_date && ` · due ${fmtDate(doc.due_date)}`}
          </p>
          {doc.status_note && (
            <p className={cn("text-xs mt-1", doc.status === "changes" ? "text-red-700 dark:text-red-400" : "text-foreground/60")}>
              {doc.status === "changes" ? "Reviewer: " : doc.status === "not_needed" ? "Why not needed: " : ""}
              {doc.status_note}
            </p>
          )}
        </div>
        <Pill className={status.className}>{status.label}</Pill>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {manage && doc.status !== "not_needed" && (
          <button type="button" onClick={() => setUploading(true)} className={buttonGhost}>
            <Upload className="h-4 w-4" />
            {latest ? "New version" : "Upload"}
          </button>
        )}
        {manage && latest && (doc.status === "draft" || doc.status === "changes") && (
          <button type="button" disabled={act.isPending} onClick={() => run("submit", {}, "Sent for approval")} className={buttonGhost}>
            <Send className="h-4 w-4" />
            Send for approval
          </button>
        )}
        {approve && latest && (doc.status === "in_review" || doc.status === "draft") && (
          <button type="button" onClick={() => setReviewing(true)} className={cn(buttonGhost, "text-primary")}>
            <CheckCircle2 className="h-4 w-4" />
            Review
          </button>
        )}
        {latest && <VersionOpen version={latest} />}
        {doc.template_url && (
          <a href={doc.template_url} target="_blank" rel="noopener noreferrer" className={buttonGhost}>
            <ExternalLink className="h-4 w-4" />
            Template
          </a>
        )}
        <span className="flex-1" />
        {doc.versions.length > 0 && (
          <button
            type="button"
            onClick={() => setOpen(!open)}
            aria-expanded={open}
            className="text-sm text-foreground/65 hover:text-foreground inline-flex items-center gap-1 px-1"
          >
            History ({doc.versions.length})
            <ChevronDown className={cn("h-4 w-4 transition-transform", open && "rotate-180")} />
          </button>
        )}
        {manage && doc.status !== "not_needed" && doc.status !== "approved" && (!doc.required || approve) && (
          <button type="button" onClick={() => setDropping(true)} className="text-sm text-foreground/55 hover:text-foreground px-1">
            Not needed
          </button>
        )}
        {manage && doc.status === "not_needed" && (
          <button
            type="button"
            onClick={() => run("reinstate", {}, "Needed again")}
            className="text-sm text-foreground/65 hover:text-foreground inline-flex items-center gap-1 px-1"
          >
            <RotateCcw className="h-4 w-4" />
            Needed after all
          </button>
        )}
        {manage && (
          <button type="button" onClick={() => setEditing(true)} className="text-foreground/55 hover:text-foreground p-1.5" aria-label={`Edit ${doc.title}`}>
            <Pencil className="h-4 w-4" />
          </button>
        )}
      </div>
      {open && <Versions doc={doc} />}

      {uploading && <UploadSheet doc={doc} onClose={() => setUploading(false)} />}
      {reviewing && <ReviewDialog doc={doc} onClose={() => setReviewing(false)} />}
      {dropping && (
        <ReasonDialog
          title={`${doc.title}: not needed?`}
          description="It will no longer hold up the phase gate. The reason is kept on the record."
          placeholder="e.g. Covered by the client's own document"
          confirmLabel="Mark not needed"
          keepLabel="Back"
          pending={act.isPending}
          onConfirm={(reason) =>
            act.mutate(
              { id: doc.id, action: "not_needed", body: { reason } },
              {
                onSuccess: () => setDropping(false),
                onError: (error) => toast({ variant: "destructive", title: "Not saved", description: serverMessage(error, "Please try again.") }),
              },
            )
          }
          onClose={() => setDropping(false)}
        />
      )}
      {editing && (
        <FormSheet
          resource="documents"
          title={`Edit ${doc.title}`}
          fields={fields}
          initial={toValues(fields, doc as unknown as Record<string, unknown>)}
          recordId={doc.id}
          deleteText={doc.versions.length ? undefined : "The document slot is removed. Required standard documents cannot be removed; mark them not needed."}
          onClose={() => setEditing(false)}
        />
      )}
    </li>
  )
}

/* ------------------------------------------------------------------ the list */

export function DocumentList({ project, phases, phase }: { project: string; phases: Phase[]; phase?: Phase }) {
  const { can } = usePermissions()
  const { data, isLoading, isError, refetch } = useProjectDocuments(project)
  const [adding, setAdding] = useState(false)
  const shown = (data ?? []).filter((d) => !phase || d.phase === phase.id)
  const groups = phases.filter((p) => !phase || p.id === phase.id).map((p) => ({ phase: p, docs: shown.filter((d) => d.phase === p.id) }))
  const fields = documentFields(phases)

  if (isLoading) return <ListSkeleton rows={3} />
  if (isError) return <ErrorState onRetry={() => refetch()} />
  return (
    <section>
      {can("delivery.manage") && (
        <div className="flex justify-end mb-3">
          <button type="button" onClick={() => setAdding(true)} className={buttonGhost}>
            <Plus className="h-4 w-4" />
            Add a document
          </button>
        </div>
      )}
      {shown.length === 0 ? (
        <EmptyState title="No documents here" text="Add one, or switch to another phase." />
      ) : (
        <div className="space-y-6">
          {groups
            .filter((g) => g.docs.length)
            .map(({ phase: p, docs }) => {
              const required = docs.filter((d) => d.required)
              const done = required.filter((d) => d.status === "approved" || d.status === "not_needed").length
              return (
                <div key={p.id}>
                  {!phase && (
                    <h3 className="text-sm font-semibold mb-2 flex items-center justify-between">
                      <span>{p.label}</span>
                      <span className="text-xs font-normal text-foreground/55">
                        {done}/{required.length} required approved
                      </span>
                    </h3>
                  )}
                  <ul className="space-y-2">
                    {docs.map((d) => (
                      <DocRow key={d.id} doc={d} phases={phases} />
                    ))}
                  </ul>
                </div>
              )
            })}
        </div>
      )}
      {adding && (
        <FormSheet
          resource="documents"
          title="Add a document"
          description="Anything the project needs beyond our standard: a data protection plan, a sprint report, minutes of a meeting..."
          fields={fields}
          initial={{ phase: String(phase?.id ?? phases.find((p) => p.status === "in_progress")?.id ?? phases[0]?.id ?? ""), required: false }}
          extra={{ project }}
          onClose={() => setAdding(false)}
        />
      )}
    </section>
  )
}
