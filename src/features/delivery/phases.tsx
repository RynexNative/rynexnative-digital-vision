import { useState } from "react"
import { ArrowDown, ArrowUp, Check, LayoutTemplate, Loader2, Pencil, Plus, Trash2 } from "lucide-react"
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
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { usePermissions } from "@/features/dashboard/access"
import { buttonGhost, buttonPrimary, inputClass } from "@/features/dashboard/styles"
import { Pill } from "@/features/dashboard/ui"
import { useToast } from "@/hooks/use-toast"
import { serverMessage, validationMessage } from "@/lib/api"
import { cn } from "@/lib/utils"
import { useAction, useRemove, useSave, useTemplates } from "./api"
import { phaseFields, templateChoices } from "./fields"
import { FormSheet, toValues } from "./FormSheet"
import { PHASE_STATUS, type Phase, type Project } from "./types"

/* ------------------------------------------------------------------ add a phase */

function AddPhase({ project, phases, onClose }: { project: Project; phases: Phase[]; onClose: () => void }) {
  const { toast } = useToast()
  const save = useSave<Phase>("phases")
  const [name, setName] = useState("")
  const [description, setDescription] = useState("")
  const [position, setPosition] = useState(String(phases.length))
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    save.mutate(
      { data: { project: project.id, name: name.trim(), description: description.trim(), position: Number(position) } },
      {
        onSuccess: () => {
          toast({ title: `${name.trim()} added ✅` })
          onClose()
        },
        onError: (error) => toast({ variant: "destructive", title: "Not added", description: validationMessage(error) ?? serverMessage(error, "Please try again.") }),
      },
    )
  }
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Add a phase</DialogTitle>
          <DialogDescription>Only for this project. Add its documents afterwards from the phase's page.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <label className="block">
            <span className="block text-sm font-medium mb-1.5">Phase *</span>
            <input required minLength={2} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Data migration, Pilot, SEO & analytics" className={inputClass} />
          </label>
          <label className="block">
            <span className="block text-sm font-medium mb-1.5">What happens in it</span>
            <input value={description} onChange={(e) => setDescription(e.target.value)} className={inputClass} />
          </label>
          <label className="block">
            <span className="block text-sm font-medium mb-1.5">Where</span>
            <select value={position} onChange={(e) => setPosition(e.target.value)} className={inputClass}>
              {phases.length > 0 && <option value="0">At the start</option>}
              {phases.map((p, i) => (
                <option key={p.id} value={String(i + 1)}>
                  {i === phases.length - 1 ? "At the end" : `After ${p.name}`}
                </option>
              ))}
              {phases.length === 0 && <option value="0">First phase</option>}
            </select>
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} className="h-11 px-4 rounded-xl glass font-medium">
              Cancel
            </button>
            <button type="submit" disabled={save.isPending} className={buttonPrimary}>
              {save.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              Add phase
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/* ------------------------------------------------------------------ change the phases */

/** The project's phases in order: rename, move, remove, add. */
export function PhaseEditor({ project, onClose }: { project: Project; onClose: () => void }) {
  const { toast } = useToast()
  const { can } = usePermissions()
  const approve = can("delivery.approve")
  const act = useAction<Phase>("phases")
  const remove = useRemove("phases")
  const phases = project.phases ?? []
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<Phase | null>(null)
  const [removing, setRemoving] = useState<Phase | null>(null)
  const move = (phase: Phase, direction: "up" | "down") =>
    act.mutate(
      { id: phase.id, action: "move", body: { direction } },
      { onError: (error) => toast({ variant: "destructive", title: "Not moved", description: serverMessage(error, "Please try again.") }) },
    )

  return (
    <>
      <Sheet open onOpenChange={(o) => !o && onClose()}>
        <SheetContent side="right" className="w-full sm:max-w-xl overflow-y-auto">
          <SheetHeader className="mb-5 text-left pr-10">
            <SheetTitle>Phases of {project.code}</SheetTitle>
            <SheetDescription>
              {project.template_name ? `Started from the ${project.template_name} template. ` : ""}Changes apply to this project only; the template stays as it is.
            </SheetDescription>
          </SheetHeader>
          <ol className="space-y-2">
            {phases.map((p, i) => {
              const status = PHASE_STATUS[p.status]
              const docs = p.blockers.length
              return (
                <li key={p.id} className="glass rounded-xl p-3 flex items-center gap-2">
                  <span className="h-7 w-7 rounded-full bg-foreground/10 text-xs font-bold flex items-center justify-center flex-shrink-0">{i + 1}</span>
                  <span className="flex-1 min-w-0">
                    <span className="block font-medium truncate">{p.name}</span>
                    <span className="flex flex-wrap items-center gap-1.5 mt-0.5">
                      <Pill className={status.className}>{status.label}</Pill>
                      {docs > 0 && <span className="text-[11px] text-foreground/55">{docs} required to approve</span>}
                    </span>
                  </span>
                  <span className="flex items-center">
                    <button
                      type="button"
                      disabled={i === 0 || act.isPending}
                      onClick={() => move(p, "up")}
                      aria-label={`Move ${p.name} up`}
                      className="p-2 rounded-lg hover:bg-foreground/5 disabled:opacity-25"
                    >
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={i === phases.length - 1 || act.isPending}
                      onClick={() => move(p, "down")}
                      aria-label={`Move ${p.name} down`}
                      className="p-2 rounded-lg hover:bg-foreground/5 disabled:opacity-25"
                    >
                      <ArrowDown className="h-4 w-4" />
                    </button>
                    <button type="button" onClick={() => setEditing(p)} aria-label={`Rename ${p.name}`} className="p-2 rounded-lg hover:bg-foreground/5">
                      <Pencil className="h-4 w-4" />
                    </button>
                    {approve && (
                      <button
                        type="button"
                        disabled={p.status === "completed"}
                        title={p.status === "completed" ? "Signed off: reopen it first" : undefined}
                        onClick={() => setRemoving(p)}
                        aria-label={`Remove ${p.name}`}
                        className="p-2 rounded-lg text-red-600 hover:bg-red-500/10 disabled:opacity-25"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </span>
                </li>
              )
            })}
          </ol>
          {phases.length === 0 && <p className="text-sm text-foreground/60">No phases yet.</p>}
          <button type="button" onClick={() => setAdding(true)} className={cn(buttonGhost, "mt-4")}>
            <Plus className="h-4 w-4" />
            Add a phase
          </button>
          {!approve && <p className="text-xs text-foreground/55 mt-4">Removing a phase takes the right to approve; mark it “not needed” or ask a project manager.</p>}
        </SheetContent>
      </Sheet>

      {adding && <AddPhase project={project} phases={phases} onClose={() => setAdding(false)} />}
      {editing && (
        <FormSheet
          resource="phases"
          title={`Edit ${editing.name}`}
          fields={phaseFields}
          initial={toValues(phaseFields, editing as unknown as Record<string, unknown>)}
          recordId={editing.id}
          onClose={() => setEditing(null)}
        />
      )}
      <AlertDialog open={!!removing} onOpenChange={(o) => !o && setRemoving(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove {removing?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              Its empty document slots go with it; its tasks and milestones stay, without a phase. A phase whose documents have files cannot be removed: mark it not needed instead.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 hover:bg-red-700 text-white"
              onClick={() =>
                removing &&
                remove.mutate(removing.id, {
                  onSuccess: () => toast({ title: `${removing.name} removed` }),
                  onError: (error) => toast({ variant: "destructive", title: "Not removed", description: serverMessage(error, "Please try again.") }),
                })
              }
            >
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

/* ------------------------------------------------------------------ a project without phases */

export function NoPhases({ project }: { project: Project }) {
  const { toast } = useToast()
  const { can } = usePermissions()
  const { data: templates = [] } = useTemplates(true)
  const apply = useAction<Project>("projects")
  const [choice, setChoice] = useState("")
  const [adding, setAdding] = useState(false)
  if (!can("delivery.manage")) return <p className="text-sm text-foreground/60">This project runs without phases; its tasks measure the progress.</p>
  const options = templateChoices(templates).filter((o) => o.value)
  return (
    <div>
      <p className="font-semibold">No phases yet</p>
      <p className="text-sm text-foreground/60 mt-1 mb-4">
        Pick a template to get its phases and documents, add your own phases, or leave it: a small job is measured by its tasks.
      </p>
      <div role="radiogroup" aria-label="Template" className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={choice === o.value}
            onClick={() => setChoice(o.value)}
            className={cn(
              "text-left rounded-xl border p-3",
              choice === o.value ? "border-primary ring-2 ring-primary/30 bg-primary/5" : "border-foreground/15 hover:border-primary/40",
            )}
          >
            <span className="flex items-baseline justify-between gap-2">
              <span className="font-semibold text-sm">{o.label}</span>
              <span className="text-[11px] text-foreground/50">{o.meta}</span>
            </span>
            <span className="block text-xs text-foreground/60 mt-1">{o.detail}</span>
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2 mt-4">
        <button
          type="button"
          disabled={!choice || apply.isPending}
          onClick={() =>
            apply.mutate(
              { id: project.id, action: "apply_template", body: { template: Number(choice) } },
              {
                onSuccess: () => toast({ title: "Template applied ✅" }),
                onError: (error) => toast({ variant: "destructive", title: "Not applied", description: serverMessage(error, "Please try again.") }),
              },
            )
          }
          className={buttonPrimary}
        >
          {apply.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
          Use this template
        </button>
        <button type="button" onClick={() => setAdding(true)} className={cn(buttonGhost, "h-11")}>
          <Plus className="h-4 w-4" />
          Add my own phase
        </button>
      </div>
      {adding && <AddPhase project={project} phases={[]} onClose={() => setAdding(false)} />}
    </div>
  )
}

/* ------------------------------------------------------------------ save as a template */

export function SaveAsTemplate({ project, onClose }: { project: Project; onClose: () => void }) {
  const { toast } = useToast()
  const act = useAction("projects")
  const [name, setName] = useState("")
  const [description, setDescription] = useState("")
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    act.mutate(
      { id: project.id, action: "save_as_template", body: { name: name.trim(), description: description.trim() } },
      {
        onSuccess: () => {
          toast({ title: `Template “${name.trim()}” saved ✅`, description: "It is offered for new projects from now on." })
          onClose()
        },
        onError: (error) => toast({ variant: "destructive", title: "Not saved", description: validationMessage(error) ?? serverMessage(error, "Please try again.") }),
      },
    )
  }
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <LayoutTemplate className="h-5 w-5 text-primary" />
            Save as a template
          </DialogTitle>
          <DialogDescription>
            The {project.phases?.length ?? 0} phases of {project.code} and their documents become a template for the next similar project. Files, tasks and dates are not copied.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <label className="block">
            <span className="block text-sm font-medium mb-1.5">Template name *</span>
            <input required minLength={3} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. School management system" className={inputClass} />
          </label>
          <label className="block">
            <span className="block text-sm font-medium mb-1.5">When to use it</span>
            <input value={description} onChange={(e) => setDescription(e.target.value)} className={inputClass} />
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} className="h-11 px-4 rounded-xl glass font-medium">
              Cancel
            </button>
            <button type="submit" disabled={act.isPending} className={buttonPrimary}>
              {act.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              Save template
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
