import { useState } from "react"
import { Link } from "react-router-dom"
import { Home, Pencil, Plus } from "lucide-react"
import { usePermissions } from "@/features/dashboard/access"
import { EmptyState, ErrorState, ListSkeleton, PageHeader, Pill } from "@/features/dashboard/ui"
import { useHouses } from "@/features/farm/api"
import { FarmSheet } from "@/features/farm/FarmSheet"
import { farmButton, toValues } from "@/features/farm/form"
import { houseDefaults, houseFields } from "@/features/farm/fields"
import { num, type House } from "@/features/farm/types"
import { FARM } from "@/features/farm/ui"
import { cn } from "@/lib/utils"

/** The farm's houses (mabanda): how full each one is, and with which batches */
export default function HousesPage() {
  const { can } = usePermissions()
  const manage = can("cp_flocks.manage")
  const { data, isLoading, isError, refetch } = useHouses()
  const [editing, setEditing] = useState<House | "new" | null>(null)
  const houses = [...(data ?? [])].sort((a, b) => Number(b.is_active) - Number(a.is_active) || b.birds - a.birds || a.name.localeCompare(b.name))
  const birds = houses.reduce((s, h) => s + h.birds, 0)

  return (
    <div>
      <PageHeader
        title="Houses (mabanda)"
        subtitle={data ? `${num(birds)} birds on the farm, in ${houses.filter((h) => h.birds > 0).length} of ${houses.filter((h) => h.is_active).length} houses.` : undefined}
        action={
          manage && (
            <button type="button" onClick={() => setEditing("new")} className={farmButton}>
              <Plus className="h-4 w-4" />
              Add a house
            </button>
          )
        }
      />
      <p className="text-sm text-foreground/60 -mt-3 mb-6 max-w-3xl">
        To split a batch over more houses as the birds grow, open the batch and use “Move or split birds”. Deaths and sales then say which house they were in, so every
        house keeps its own count.
      </p>
      {isLoading ? (
        <ListSkeleton rows={3} />
      ) : isError ? (
        <ErrorState onRetry={() => refetch()} />
      ) : houses.length === 0 ? (
        <EmptyState title="No houses yet" text="Add the farm's houses, or give the house when starting a batch." />
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {houses.map((h) => {
            const full = h.capacity ? Math.round((h.birds * 100) / h.capacity) : null
            const over = full !== null && full > 100
            return (
              <article key={h.id} className={cn("glass rounded-2xl p-4", !h.is_active && "opacity-60", over && "border-red-500/50")}>
                <div className="flex items-start justify-between gap-2">
                  <p className="font-semibold flex items-center gap-2">
                    <Home className="h-4 w-4 text-amber-600" />
                    {h.name}
                  </p>
                  <div className="flex items-center gap-1">
                    {!h.is_active && <Pill className="bg-foreground/5 text-foreground/60 border-foreground/15">Not used</Pill>}
                    {manage && (
                      <button type="button" onClick={() => setEditing(h)} className="text-foreground/55 hover:text-foreground p-2 -m-1" aria-label={`Edit ${h.name}`}>
                        <Pencil className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
                <p className="mt-2">
                  <span className="text-3xl font-bold font-poppins tabular-nums">{num(h.birds)}</span>
                  <span className="text-sm text-foreground/60">{h.capacity ? ` of ${num(h.capacity)} birds` : " birds"}</span>
                </p>
                {full !== null && (
                  <div className="mt-2">
                    <div
                      className="h-2 rounded-full bg-foreground/10 overflow-hidden"
                      role="progressbar"
                      aria-valuenow={full}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={`${h.name} is ${full}% full`}
                    >
                      <div className={cn("h-full rounded-full", over ? "bg-red-500" : full >= 90 ? "bg-amber-500" : "bg-emerald-500")} style={{ width: `${Math.min(full, 100)}%` }} />
                    </div>
                    <p className={cn("text-xs mt-1", over ? "text-red-600 font-semibold" : "text-foreground/55")}>
                      {over ? `${num(h.birds - h.capacity!)} birds too many: move some to another house` : `${full}% full · room for ${num(h.capacity! - h.birds)} more`}
                    </p>
                  </div>
                )}
                {h.batches.length > 0 ? (
                  <ul className="mt-3 pt-2 border-t border-border text-sm space-y-1">
                    {h.batches.map((b) => (
                      <li key={b.id} className="flex justify-between gap-2">
                        <Link to={`${FARM}/batches/${b.id}`} className="font-medium hover:text-amber-700">
                          {b.code}
                        </Link>
                        <span className="tabular-nums text-foreground/70">{num(b.birds)} birds</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-3 pt-2 border-t border-border text-sm text-foreground/55">Empty</p>
                )}
                {h.notes && <p className="text-xs text-foreground/55 mt-2">{h.notes}</p>}
              </article>
            )
          })}
        </div>
      )}
      {editing && (
        <FarmSheet
          resource="houses"
          title={editing === "new" ? "Add a house" : `Edit ${editing.name}`}
          fields={houseFields}
          initial={editing === "new" ? houseDefaults() : toValues(houseFields, editing as unknown as Record<string, unknown>)}
          recordId={editing === "new" ? undefined : editing.id}
          deleteText="Only a house that never held birds can be deleted. Otherwise set it to “No longer used”."
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  )
}
