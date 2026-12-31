import { useState, type ReactNode } from "react"
import { Loader2, Trash2 } from "lucide-react"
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
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Switch } from "@/components/ui/switch"
import { buttonPrimary, inputClass } from "@/features/dashboard/styles"
import { useToast } from "@/hooks/use-toast"
import { serverMessage, validationMessage } from "@/lib/api"
import { cn } from "@/lib/utils"
import { usePeople, useRemove, useSave, type Resource } from "./api"

export type Values = Record<string, unknown>

type Base = { name: string; label: string; hint?: string; required?: boolean; wide?: boolean; showIf?: (v: Values) => boolean }
export type Field =
  | (Base & { type: "text" | "date" | "number" | "url"; placeholder?: string })
  | (Base & { type: "textarea"; rows?: number; placeholder?: string })
  | (Base & { type: "select"; options: Record<string, string>; allowEmpty?: string })
  /** A team member (sends the user id) */
  | (Base & { type: "person"; allowEmpty?: string })
  | (Base & { type: "switch" })
  /** Pick one from cards that show what each choice brings (e.g. a template and its phases) */
  | (Base & { type: "cards"; options: { value: string; label: string; detail?: string; meta?: string }[] })
  /** A list of short texts, one per line (e.g. action steps) */
  | (Base & { type: "lines"; rows?: number; placeholder?: string })
  /** Several choices ticked (sends the list of keys) */
  | (Base & { type: "checks"; options: Record<string, string> })

/** API record -> form values (people become their id) */
export function toValues(fields: Field[], record: Values | null | undefined, defaults: Values = {}): Values {
  const values: Values = { ...defaults }
  if (!record) return values
  for (const f of fields) {
    const v = record[f.name]
    if (f.type === "lines") values[f.name] = Array.isArray(v) ? v.join("\n") : ""
    else if (f.type === "checks") values[f.name] = Array.isArray(v) ? v.map(String) : []
    else values[f.name] = f.type === "person" ? ((v as { id?: number } | null)?.id ?? "") : (v ?? (f.type === "switch" ? false : ""))
  }
  return values
}

function toBody(fields: Field[], values: Values): Values {
  const body: Values = {}
  for (const f of fields) {
    const v = values[f.name]
    const empty = v === "" || v === null || v === undefined
    if (f.type === "number" || f.type === "person") body[f.name] = empty ? null : Number(v)
    else if (f.type === "date") body[f.name] = empty ? null : v
    else if (f.type === "switch") body[f.name] = Boolean(v)
    else if (f.type === "select" || f.type === "cards") body[f.name] = empty ? null : v
    else if (f.type === "lines")
      body[f.name] = String(v ?? "")
        .split("\n")
        .map((x) => x.trim())
        .filter(Boolean)
    else if (f.type === "checks") body[f.name] = Array.isArray(v) ? v.map((x) => (/^\d+$/.test(String(x)) ? Number(x) : x)) : []
    else body[f.name] = typeof v === "string" ? v.trim() : v
  }
  return body
}

function Input({ field, values, set }: { field: Field; values: Values; set: (name: string, v: unknown) => void }) {
  const value = values[field.name]
  const { data: people = [] } = usePeople()
  switch (field.type) {
    case "textarea":
      return (
        <textarea
          rows={field.rows ?? 3}
          value={String(value ?? "")}
          placeholder={field.placeholder}
          onChange={(e) => set(field.name, e.target.value)}
          className={cn(inputClass, "resize-y text-sm")}
        />
      )
    case "lines":
      return (
        <textarea
          rows={field.rows ?? 4}
          value={String(value ?? "")}
          placeholder={field.placeholder}
          onChange={(e) => set(field.name, e.target.value)}
          className={cn(inputClass, "resize-y text-sm")}
        />
      )
    case "checks": {
      const picked = Array.isArray(value) ? value.map(String) : []
      return (
        <span className="flex flex-wrap gap-2">
          {Object.entries(field.options).map(([k, label]) => {
            const on = picked.includes(k)
            return (
              <button
                key={k}
                type="button"
                role="checkbox"
                aria-checked={on}
                onClick={() => set(field.name, on ? picked.filter((x) => x !== k) : [...picked, k])}
                className={cn(
                  "min-h-9 px-3 rounded-full border text-sm",
                  on ? "border-primary bg-primary/10 text-primary font-medium" : "border-foreground/15 text-foreground/70 hover:border-primary/40",
                )}
              >
                {on ? "✓ " : ""}
                {label}
              </button>
            )
          })}
        </span>
      )
    }
    case "select":
      return (
        <select required={field.required} value={String(value ?? "")} onChange={(e) => set(field.name, e.target.value)} className={inputClass}>
          {field.allowEmpty !== undefined && <option value="">{field.allowEmpty}</option>}
          {Object.entries(field.options).map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </select>
      )
    case "person":
      return (
        <select required={field.required} value={String(value ?? "")} onChange={(e) => set(field.name, e.target.value)} className={inputClass}>
          <option value="">{field.allowEmpty ?? "Nobody yet"}</option>
          {people.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      )
    case "cards":
      return (
        <span role="radiogroup" aria-label={field.label} className="grid sm:grid-cols-2 gap-2">
          {field.options.map((o) => {
            const on = String(value ?? "") === o.value
            return (
              <button
                key={o.value || "none"}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => set(field.name, o.value)}
                className={cn(
                  "text-left rounded-xl border p-3 transition-colors",
                  on ? "border-primary ring-2 ring-primary/30 bg-primary/5" : "border-foreground/15 hover:border-primary/40",
                )}
              >
                <span className="flex items-baseline justify-between gap-2">
                  <span className="font-semibold text-sm">{o.label}</span>
                  {o.meta && <span className="text-[11px] text-foreground/50 whitespace-nowrap">{o.meta}</span>}
                </span>
                {o.detail && <span className="block text-xs text-foreground/60 mt-1 leading-relaxed">{o.detail}</span>}
              </button>
            )
          })}
        </span>
      )
    case "switch":
      return (
        <span className="flex items-center gap-3 h-[46px]">
          <Switch checked={Boolean(value)} onCheckedChange={(v) => set(field.name, v)} />
          <span className="text-sm text-foreground/70">{value ? "Yes" : "No"}</span>
        </span>
      )
    default:
      return (
        <input
          type={field.type}
          inputMode={field.type === "number" ? "numeric" : undefined}
          min={field.type === "number" ? 0 : undefined}
          required={field.required}
          value={String(value ?? "")}
          placeholder={field.placeholder}
          onChange={(e) => set(field.name, e.target.value)}
          className={inputClass}
        />
      )
  }
}

/** A side sheet with a form: create or edit one delivery record. */
export function FormSheet<T = unknown>({
  resource,
  title,
  description,
  fields,
  initial,
  recordId,
  extra,
  onClose,
  onSaved,
  onDeleted,
  deleteText,
  footer,
  submitLabel,
}: {
  resource: Resource
  title: string
  description?: string
  fields: Field[]
  initial: Values
  recordId?: number | string
  /** Sent but not shown (e.g. the project) */
  extra?: Values
  onClose: () => void
  onSaved?: (saved: T) => void
  onDeleted?: () => void
  deleteText?: string
  footer?: ReactNode
  submitLabel?: string
}) {
  const { toast } = useToast()
  const save = useSave<T>(resource)
  const remove = useRemove(resource)
  const [values, setValues] = useState<Values>(initial)
  const [confirm, setConfirm] = useState(false)
  const set = (name: string, v: unknown) => setValues((current) => ({ ...current, [name]: v }))
  const visible = fields.filter((f) => !f.showIf || f.showIf(values))

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    save.mutate(
      { id: recordId, data: { ...toBody(visible, values), ...extra } },
      {
        onSuccess: (saved) => {
          toast({ title: recordId ? "Saved ✅" : "Added ✅" })
          onSaved?.(saved)
          onClose()
        },
        onError: (error) => toast({ variant: "destructive", title: "Not saved", description: validationMessage(error) ?? serverMessage(error, "Please try again.") }),
      },
    )
  }

  return (
    <>
      <Sheet open onOpenChange={(o) => !o && onClose()}>
        <SheetContent side="right" className="w-full sm:max-w-2xl overflow-y-auto">
          <SheetHeader className="mb-6 text-left pr-10">
            <SheetTitle>{title}</SheetTitle>
            {description && <SheetDescription>{description}</SheetDescription>}
          </SheetHeader>
          <form onSubmit={submit} className="pb-4">
            <div className="grid sm:grid-cols-2 gap-4">
              {visible.map((field) => {
                // A group of cards has several controls: a <label> would click the first one
                const Wrap = field.type === "cards" || field.type === "checks" ? "div" : "label"
                return (
                  <Wrap
                    key={field.name}
                    className={cn(
                      "block min-w-0",
                      (field.wide || field.type === "textarea" || field.type === "cards" || field.type === "lines" || field.type === "checks") && "sm:col-span-2",
                    )}
                  >
                    <span className={cn("block text-sm font-medium", field.hint ? "mb-1" : "mb-1.5")}>
                      {field.label}
                      {field.required && " *"}
                    </span>
                    {field.hint && <span className="block text-xs text-foreground/50 mb-1.5">{field.hint}</span>}
                    <Input field={field} values={values} set={set} />
                  </Wrap>
                )
              })}
            </div>
            {footer}
            <div className="sticky -bottom-6 -mx-6 -mb-6 mt-6 px-6 py-4 bg-background/95 backdrop-blur border-t border-border flex items-center justify-between gap-3">
              {recordId && deleteText ? (
                <button
                  type="button"
                  onClick={() => setConfirm(true)}
                  className="h-11 px-3 rounded-xl text-sm font-medium text-red-600 hover:bg-red-500/10 inline-flex items-center gap-1.5"
                >
                  <Trash2 className="h-4 w-4" />
                  Delete
                </button>
              ) : (
                <span />
              )}
              <div className="flex gap-2">
                <button type="button" onClick={onClose} className="h-11 px-4 rounded-xl glass font-medium">
                  Cancel
                </button>
                <button type="submit" disabled={save.isPending} className={buttonPrimary}>
                  {save.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                  {submitLabel ?? (recordId ? "Save" : "Add")}
                </button>
              </div>
            </div>
          </form>
        </SheetContent>
      </Sheet>
      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete?</AlertDialogTitle>
            <AlertDialogDescription>{deleteText}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 hover:bg-red-700 text-white"
              onClick={() =>
                recordId !== undefined &&
                remove.mutate(recordId, {
                  onSuccess: () => {
                    toast({ title: "Deleted" })
                    onClose()
                    onDeleted?.()
                  },
                  onError: (error) => toast({ variant: "destructive", title: "Not deleted", description: serverMessage(error, "Please try again.") }),
                })
              }
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
