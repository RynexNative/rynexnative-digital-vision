import type { Risk } from "./types"

export const HIGH = 15
export const scoreTone = (score: number) => (score >= HIGH ? "high" : score >= 8 ? "medium" : "low")
export const scoreClass = (score: number) => ({ high: "bg-red-500 text-white", medium: "bg-amber-500 text-white", low: "bg-emerald-500 text-white" })[scoreTone(score)]

export type View = "open" | "issues" | "closed" | "all"

export function filterRisks(risks: Risk[], view: View, cell: string | null) {
  return risks
    .filter((r) => (view === "all" ? true : view === "closed" ? r.status === "closed" : view === "issues" ? r.kind === "issue" && r.status !== "closed" : r.status !== "closed"))
    .filter((r) => !cell || (`${r.probability}-${r.impact}` === cell && r.kind === "risk"))
    .sort((a, b) => b.score - a.score)
}
