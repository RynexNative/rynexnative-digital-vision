import { useState } from "react"
import { ArrowRight, Home, Loader2, Shuffle, Trash2 } from "lucide-react"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { usePermissions } from "@/features/dashboard/access"
import { inputClass } from "@/features/dashboard/styles"
import { useToast } from "@/hooks/use-toast"
import { serverMessage } from "@/lib/api"
import { cn } from "@/lib/utils"
import { useDeleteFarm, useHouseMoves, useHouses, useMoveBirds } from "./api"
import { farmButton } from "./form"
import { ReasonDialog } from "./ReasonDialog"
import { dayMonth, num, today, type Batch } from "./types"

/* ------------------------------------------------------------------ moving birds */

function MoveSheet({ batch, from, onClose }: { batch: Batch; from: number | null; onClose: () => void }) {
  const { toast } = useToast()
  const move = useMoveBirds()
  const { data: houses = [] } = useHouses()
  const here = batch.houses.houses.filter((h) => h.birds > 0)
  const [source, setSource] = useState<string>(from === null ? (here.length ? String(here[0].id) : "") : String(from))
  const [target, setTarget] = useState<string>("")
  const [newName, setNewName] = useState("")
  const [birds, setBirds] = useState("")
  const [date, setDate] = useState(today())
  const [reason, setReason] = useState("")
  const available = source ? (here.find((h) => String(h.id) === source)?.birds ?? 0) : batch.houses.unplaced
  const choices = houses.filter((h) => h.is_active && String(h.id) !== source)
  const field = cn(inputClass, "px-3")

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    move.mutate(
      {
        batch: batch.id,
        date,
        from_house: source ? Number(source) : null,
        ...(target === "new" ? { to_house_name: newName } : { to_house: Number(target) }),
        birds: Number(birds),
        reason,
      },
      {
        onSuccess: () => {
          toast({ title: "Birds moved ✅", description: `${birds} birds of ${batch.code} moved.` })
          onClose()
        },
        onError: (error) => toast({ variant: "destructive", title: "Not moved", description: serverMessage(error, "Please try again.") }),
      },
    )
  }

  return (
    <Sheet open onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="right" className="w-full sm:max-w-md overflow-y-auto">
        <SheetHeader className="mb-5 text-left">
          <SheetTitle>Move or split birds · {batch.code}</SheetTitle>
          <SheetDescription>When a house gets too small, move some birds to another house. Each house then keeps its own count.</SheetDescription>
        </SheetHeader>
        <form onSubmit={submit} className="space-y-4">
          <label className="block">
            <span className="text-sm font-medium block mb-1.5">From</span>
            <select value={source} onChange={(e) => setSource(e.target.value)} className={field}>
              {here.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name} · {num(h.birds)} birds
                </option>
              ))}
              {batch.houses.unplaced > 0 && <option value="">Not in a house yet · {num(batch.houses.unplaced)} birds</option>}
            </select>
          </label>
          <label className="block">
            <span className="text-sm font-medium block mb-1.5">To</span>
            <select required value={target} onChange={(e) => setTarget(e.target.value)} className={field}>
              <option value="">Choose a house</option>
              {choices.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name}
                  {h.capacity ? ` · ${num(h.birds)} of ${num(h.capacity)} birds` : h.birds ? ` · ${num(h.birds)} birds` : " · empty"}
                </option>
              ))}
              <option value="new">+ A new house…</option>
            </select>
          </label>
          {target === "new" && (
            <label className="block">
              <span className="text-sm font-medium block mb-1.5">Name of the new house</span>
              <input required value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="e.g. Banda B" className={field} />
            </label>
          )}
          <div className="grid grid-cols-2 gap-3">
            <label className="block min-w-0">
              <span className="text-sm font-medium block mb-1.5">Birds</span>
              <input required type="number" inputMode="numeric" min={1} max={available || undefined} step="1" value={birds} onChange={(e) => setBirds(e.target.value)} className={field} />
              <span className="block text-xs text-foreground/55 mt-1">{num(available)} there</span>
            </label>
            <label className="block min-w-0">
              <span className="text-sm font-medium block mb-1.5">On</span>
              <input required type="date" max={today()} min={batch.started_on} value={date} onChange={(e) => setDate(e.target.value)} className={field} />
            </label>
          </div>
          <label className="block">
            <span className="text-sm font-medium block mb-1.5">Why (optional)</span>
            <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Too crowded at two weeks" className={field} />
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="h-11 px-4 rounded-xl border border-border font-medium">
              Cancel
            </button>
            <button type="submit" disabled={move.isPending || !birds || !target} className={farmButton}>
              {move.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Shuffle className="h-4 w-4" />}
              Move birds
            </button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  )
}

/* ------------------------------------------------------------------ on the batch page */

/** Where the batch's birds are: each house with its count, the moves, and a button to split them */
export function BatchHousesPanel({ batch }: { batch: Batch }) {
  const { can } = usePermissions()
  const { toast } = useToast()
  const manage = can("cp_flocks.manage") && batch.status !== "closed"
  const { data: moves = [] } = useHouseMoves(batch.id)
  const remove = useDeleteFarm("house-moves")
  const [moving, setMoving] = useState<number | null | undefined>(undefined)
  const [deleting, setDeleting] = useState<number | null>(null)
  const h = batch.houses
  const now = h.houses.filter((x) => x.birds > 0)
  const empty = h.houses.filter((x) => x.birds <= 0)

  return (
    <section className="mb-8">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <Home className="h-5 w-5 text-amber-600" />
          Houses (mabanda)
        </h2>
        {manage && (now.length > 0 || h.unplaced > 0) && (
          <button type="button" onClick={() => setMoving(now[0]?.id ?? null)} className={farmButton}>
            <Shuffle className="h-4 w-4" />
            Move or split birds
          </button>
        )}
      </div>

      {h.unplaced > 0 && (
        <p className="mb-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
          {num(h.unplaced)} birds are not in a house on the system yet{h.houses.length === 0 ? " (this batch started before houses were kept)" : ""}.
          {manage && " Use “Move or split birds” to say where they are."}
        </p>
      )}

      {now.length > 0 && (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {now.map((x) => (
            <div key={x.id} className="glass rounded-2xl p-4">
              <div className="flex items-start justify-between gap-2">
                <p className="font-semibold">{x.name}</p>
                {manage && (
                  <button type="button" onClick={() => setMoving(x.id)} className="text-xs font-medium text-amber-700 dark:text-amber-400 py-1.5 -my-1">
                    Move from here
                  </button>
                )}
              </div>
              <p className="text-3xl font-bold font-poppins tabular-nums mt-1">{num(x.birds)}</p>
              <p className="text-xs text-foreground/55">
                birds of {batch.code} now{x.capacity ? ` · the house holds ${num(x.capacity)}` : ""}
              </p>
              <p className="text-xs text-foreground/60 mt-2">
                {[`${num(x.moved_in)} came in`, x.moved_out && `${num(x.moved_out)} moved out`, x.deaths && `${num(x.deaths)} died`, x.sold && `${num(x.sold)} sold`].filter(Boolean).join(" · ")}
              </p>
            </div>
          ))}
        </div>
      )}
      {empty.length > 0 && <p className="text-xs text-foreground/55 mt-2">Was also in: {empty.map((x) => x.name).join(", ")} (no birds there now).</p>}
      {(h.unassigned.deaths > 0 || h.unassigned.sold > 0) && (
        <p className="text-xs text-foreground/55 mt-2">
          {[h.unassigned.deaths && `${num(h.unassigned.deaths)} deaths`, h.unassigned.sold && `${num(h.unassigned.sold)} birds sold`].filter(Boolean).join(" and ")} did not say which house, so they are not
          counted in a house above.
        </p>
      )}

      {moves.length > 0 && (
        <details className="mt-4 group">
          <summary className="cursor-pointer text-sm font-medium text-amber-700 dark:text-amber-400 py-2 list-none">History of moves ({moves.length})</summary>
          <ul className="glass rounded-2xl divide-y divide-border mt-1">
            {moves.map((m) => (
              <li key={m.id} className="p-3 flex items-start gap-3 text-sm">
                <span className="text-xs text-foreground/55 w-14 flex-shrink-0 pt-0.5">{dayMonth(m.date)}</span>
                <span className="flex-1 min-w-0">
                  <span className="font-medium inline-flex flex-wrap items-center gap-1">
                    {num(m.birds)} birds · {m.from_house_name ?? (m.reason === "Arrival" ? "arrived" : "placed")}
                    {m.from_house_name && <ArrowRight className="h-3.5 w-3.5" />}
                    {m.from_house_name ? m.to_house_name : ` in ${m.to_house_name}`}
                  </span>
                  <span className="block text-xs text-foreground/60">{[m.reason !== "Arrival" && m.reason, m.created_by?.name].filter(Boolean).join(" · ")}</span>
                </span>
                {manage && m.from_house && (
                  <button type="button" onClick={() => setDeleting(m.id)} className="text-foreground/50 hover:text-red-600 p-2 -m-1" aria-label="Delete this move">
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        </details>
      )}

      {moving !== undefined && <MoveSheet batch={batch} from={moving} onClose={() => setMoving(undefined)} />}
      {deleting !== null && (
        <ReasonDialog
          title="Delete this move?"
          description="The birds count again in the house they came from. The move goes to Deleted items, from where it can be restored."
          confirmLabel="Delete the move"
          pending={remove.isPending}
          onConfirm={(reason) =>
            remove.mutate(
              { id: deleting, reason },
              {
                onSuccess: () => setDeleting(null),
                onError: (error) => toast({ variant: "destructive", title: "Not deleted", description: serverMessage(error, "Please try again.") }),
              },
            )
          }
          onClose={() => setDeleting(null)}
        />
      )}
    </section>
  )
}
