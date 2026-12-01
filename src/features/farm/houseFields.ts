import { useBatches } from "./api"
import type { FarmField, Values } from "./form"
import { num } from "./types"

type Occupied = { id: number; name: string; birds: number }

/** For forms: the houses holding birds of a batch now (batches still on the farm) */
export function useHousesOf() {
  const { data: batches = [] } = useBatches({ status: "open" })
  return (batch: number): Occupied[] => (batches.find((b) => b.id === batch)?.houses?.houses ?? []).filter((h) => h.birds > 0)
}

/**
 * "Which house?": shown only when the batch is in more than one house (with one house the
 * record goes to it by itself). `when` limits it further, e.g. deaths only.
 */
export function houseField(housesOf: (batch: number) => Occupied[], fixedBatch?: number, when?: (v: Values) => boolean): FarmField {
  const batchOf = (v: Values) => Number(v.batch) || fixedBatch || 0
  return {
    name: "house",
    label: "House (banda)",
    type: "choice",
    required: true,
    allowEmpty: "Which house?",
    optionsFor: (v) => {
      const options: Record<string, string> = Object.fromEntries(housesOf(batchOf(v)).map((h) => [String(h.id), `${h.name} · ${num(h.birds)} birds`]))
      // Editing an older record: keep its house even if empty now
      if (v.house && !options[String(v.house)]) options[String(v.house)] = String(v.house_name ?? "Its house")
      return options
    },
    showIf: (v) => (when ? when(v) : true) && (housesOf(batchOf(v)).length > 1 || Boolean(v.house)),
  }
}

