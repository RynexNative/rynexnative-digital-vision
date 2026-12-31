import type { Field, Values } from "./FormSheet"
import { APPLIES_TO, IMPACT, MEMBER_ROLES, PROBABILITY, RISK_CATEGORIES, RISK_STATUS, todayIso, type ProjectTemplate } from "./types"

/** Template cards for a new project: what each brings, phase by phase */
export const templateChoices = (templates: ProjectTemplate[]) => [
  ...templates.map((t) => ({
    value: String(t.id),
    label: t.name,
    meta: `${t.phases.length} phases`,
    detail: t.phases.map((p) => p.name).join(" → ") || t.description,
  })),
  { value: "", label: "No template", meta: "add phases later", detail: "Start empty and add your own phases, or run it as a small job measured by its tasks." },
]

export const projectFields = (clients: { id: string; name: string }[], isNew: boolean, templates: ProjectTemplate[] = []): Field[] => [
  { name: "name", label: "Project name", type: "text", required: true, wide: true, placeholder: "e.g. School management system for Mlimani Academy" },
  ...(isNew
    ? [
        { name: "kind", label: "Type", type: "select", options: { client: "Client project", internal: "Our own project (product, website, tool)" } } as Field,
        {
          name: "template",
          label: "How will it run?",
          type: "cards",
          hint: "The template gives the project its phases and the documents each one needs. You can still add, rename, reorder or remove phases afterwards.",
          options: templateChoices(templates),
        } as Field,
      ]
    : []),
  {
    name: "client",
    label: "Client",
    type: "select",
    required: true,
    allowEmpty: "Choose a client",
    options: Object.fromEntries(clients.map((c) => [c.id, c.name])),
    showIf: (v) => v.kind !== "internal",
    hint: "Not in the list? Add them in Operations → Clients first.",
  },
  { name: "summary", label: "Summary", type: "text", wide: true, placeholder: "One or two sentences: what and for whom" },
  { name: "manager", label: "Project manager", type: "person", allowEmpty: "Choose later" },
  { name: "status", label: "Status", type: "select", options: { planning: "Planning", active: "In progress", on_hold: "On hold", completed: "Completed", cancelled: "Cancelled" } },
  { name: "start_date", label: "Start", type: "date" },
  { name: "target_date", label: "Agreed delivery date", type: "date" },
  { name: "methodology", label: "Way of working", type: "select", options: { waterfall: "Waterfall (phase by phase)", agile: "Agile (sprints)", hybrid: "Hybrid" } },
  { name: "priority", label: "Priority", type: "select", options: { low: "Low", medium: "Medium", high: "High", critical: "Critical" } },
  { name: "budget", label: "Budget", type: "number", hint: "Contract value or internal budget" },
  { name: "currency", label: "Currency", type: "select", options: { TZS: "TZS", USD: "USD" } },
  { name: "objectives", label: "Objectives", type: "textarea", hint: "What the project must achieve, one per line", rows: 3 },
  { name: "scope_in", label: "In scope", type: "textarea", hint: "What we deliver, one per line", rows: 3 },
  { name: "scope_out", label: "Out of scope", type: "textarea", hint: "What we do not deliver, one per line (avoids misunderstandings later)", rows: 2 },
  { name: "repository_url", label: "Code repository", type: "url", placeholder: "https://github.com/..." },
  { name: "live_url", label: "Live system", type: "url", placeholder: "https://..." },
  {
    name: "enforce_gates",
    label: "Strict phase gates",
    type: "switch",
    wide: true,
    hint: "A phase can only be signed off when its required documents are approved (recommended)",
  },
]
export const projectDefaults = (): Values => ({
  kind: "client",
  status: "planning",
  methodology: "hybrid",
  priority: "medium",
  currency: "TZS",
  enforce_gates: true,
  start_date: todayIso(),
})

export const taskFields = (phases: { id: number; name: string }[]): Field[] => [
  { name: "title", label: "Task", type: "text", required: true, wide: true },
  { name: "assignee", label: "Who", type: "person" },
  { name: "due_date", label: "Due", type: "date" },
  { name: "status", label: "Status", type: "select", options: { todo: "To do", in_progress: "In progress", review: "In review", done: "Done" } },
  { name: "priority", label: "Priority", type: "select", options: { low: "Low", medium: "Medium", high: "High" } },
  { name: "phase", label: "Phase", type: "select", allowEmpty: "—", options: Object.fromEntries(phases.map((p) => [String(p.id), p.name])) },
  { name: "description", label: "Details", type: "textarea" },
]
export const taskDefaults = (): Values => ({ status: "todo", priority: "medium" })

export const milestoneFields = (phases: { id: number; name: string }[]): Field[] => [
  { name: "title", label: "Milestone", type: "text", required: true, wide: true, placeholder: "e.g. Prototype approved, System live" },
  { name: "due_date", label: "Due", type: "date" },
  { name: "completed_on", label: "Reached on", type: "date", hint: "Leave empty until reached" },
  { name: "phase", label: "Phase", type: "select", allowEmpty: "—", options: Object.fromEntries(phases.map((p) => [String(p.id), p.name])) },
  { name: "is_payment", label: "Payment milestone", type: "switch", hint: "The client pays when this is reached" },
  { name: "description", label: "Details", type: "textarea" },
]

const CATEGORY_OPTIONS = RISK_CATEGORIES as Record<string, string>
const RESPONSE_OPTIONS = {
  reduce: "Reduce: act to make it less likely or smaller",
  avoid: "Avoid: change the plan so it cannot happen",
  transfer: "Transfer: contract, insurance, supplier",
  accept: "Accept: watch it, act if it happens",
}

/** A project's risk or issue, written as cause → what may happen → effect, with its plan */
export const riskFields = (phases: { id: number; name: string }[]): Field[] => [
  { name: "title", label: "Risk", type: "text", required: true, wide: true, placeholder: "e.g. Client sends data late" },
  { name: "kind", label: "Type", type: "select", options: { risk: "Risk (could happen)", issue: "Issue (already happening)" } },
  { name: "category", label: "Category", type: "select", options: CATEGORY_OPTIONS },
  { name: "description", label: "Cause and effect", type: "textarea", rows: 2, placeholder: "Because …, … may happen, so that …" },
  { name: "probability", label: "Probability now", type: "select", options: PROBABILITY },
  { name: "impact", label: "Impact now", type: "select", options: IMPACT },
  { name: "owner", label: "Owner", type: "person" },
  { name: "due_date", label: "Next review", type: "date" },
  { name: "response", label: "Response", type: "select", options: RESPONSE_OPTIONS, wide: true },
  { name: "mitigation", label: "Plan to prevent it", type: "textarea", rows: 2 },
  { name: "contingency", label: "If it happens", type: "textarea", rows: 2, hint: "The fallback plan" },
  { name: "triggers", label: "Early warning signs", type: "text", wide: true },
  { name: "target_probability", label: "Probability once the actions are done", type: "select", options: PROBABILITY, allowEmpty: "Not set" },
  { name: "target_impact", label: "Impact once the actions are done", type: "select", options: IMPACT, allowEmpty: "Not set" },
  // Only where the project's phases are known (from the register they are left as they are)
  ...(phases.length
    ? [{ name: "phase", label: "Phase", type: "select", options: Object.fromEntries(phases.map((p) => [String(p.id), p.name])), allowEmpty: "Whole project" } as Field]
    : []),
  { name: "status", label: "Status", type: "select", options: RISK_STATUS },
]
export const riskDefaults = (): Values => ({ kind: "risk", status: "open", category: "technical", response: "reduce", probability: "3", impact: "3" })

/** A risk met in many projects, written once */
export const commonRiskFields = (templates: { id: number; name: string }[]): Field[] => [
  { name: "title", label: "Risk", type: "text", required: true, wide: true },
  { name: "category", label: "Category", type: "select", options: CATEGORY_OPTIONS },
  { name: "response", label: "Usual response", type: "select", options: RESPONSE_OPTIONS },
  { name: "description", label: "Cause and effect", type: "textarea", rows: 2 },
  { name: "probability", label: "Usual probability", type: "select", options: PROBABILITY },
  { name: "impact", label: "Usual impact", type: "select", options: IMPACT },
  { name: "mitigation", label: "Plan to prevent it", type: "textarea", rows: 2 },
  { name: "contingency", label: "If it happens", type: "textarea", rows: 2 },
  { name: "triggers", label: "Early warning signs", type: "text", wide: true },
  { name: "standard_actions", label: "Standard actions", type: "lines", hint: "One per line. Each project that raises this risk gets these steps in its action plan." },
  { name: "templates", label: "Add it to new projects made from", type: "checks", options: Object.fromEntries(templates.map((t) => [String(t.id), t.name])) },
  { name: "lessons", label: "Lessons learned", type: "textarea", rows: 3, hint: "What worked, and what did not, across projects" },
  { name: "is_active", label: "Offered to projects", type: "switch" },
]

export const riskActionFields: Field[] = [
  { name: "title", label: "Action", type: "text", required: true, wide: true, placeholder: "e.g. Send the content checklist" },
  { name: "owner", label: "Who", type: "person" },
  { name: "due_date", label: "By when", type: "date" },
  { name: "status", label: "Status", type: "select", options: { todo: "To do", in_progress: "In progress", done: "Done" } },
  { name: "note", label: "Note", type: "textarea", rows: 2 },
]

export const memberFields: Field[] = [
  { name: "user", label: "Team member", type: "person", required: true, allowEmpty: "Choose" },
  { name: "role", label: "Role", type: "select", options: MEMBER_ROLES },
]

export const documentFields = (phases: { id: number; name: string }[]): Field[] => [
  { name: "title", label: "Document", type: "text", required: true, wide: true },
  { name: "phase", label: "Phase", type: "select", required: true, options: Object.fromEntries(phases.map((p) => [String(p.id), p.name])) },
  { name: "owner", label: "Prepared by", type: "person" },
  { name: "due_date", label: "Due", type: "date" },
  { name: "required", label: "Required for the phase gate", type: "switch" },
  { name: "description", label: "What it should contain", type: "textarea" },
]

export const phaseFields: Field[] = [
  { name: "name", label: "Phase", type: "text", required: true, wide: true, placeholder: "e.g. Data migration, Pilot, SEO & analytics" },
  { name: "description", label: "What happens in it", type: "text", wide: true },
  { name: "planned_start", label: "Planned start", type: "date" },
  { name: "planned_end", label: "Planned end", type: "date" },
]

export const documentTypeFields: Field[] = [
  { name: "name", label: "Document", type: "text", required: true, wide: true },
  { name: "key", label: "Short code", type: "text", required: true, hint: "Lower case, no spaces, e.g. data_protection_plan" },
  { name: "sort_order", label: "Order in the library", type: "number" },
  { name: "is_active", label: "In use", type: "switch", hint: "Off: new projects no longer get it" },
  { name: "template_url", label: "Template link", type: "url", wide: true, placeholder: "https://docs.google.com/..." },
  { name: "description", label: "What it should contain", type: "textarea", rows: 4 },
]

export const templateFields: Field[] = [
  { name: "name", label: "Template", type: "text", required: true, wide: true, placeholder: "e.g. E-commerce website, ERP implementation" },
  { name: "description", label: "When to use it", type: "textarea", rows: 2 },
  { name: "methodology", label: "Way of working", type: "select", options: { waterfall: "Waterfall (phase by phase)", agile: "Agile (sprints)", hybrid: "Hybrid" } },
  { name: "sort_order", label: "Order in the list", type: "number" },
  { name: "is_active", label: "Offered for new projects", type: "switch" },
]

export const templatePhaseFields: Field[] = [
  { name: "name", label: "Phase", type: "text", required: true, wide: true },
  { name: "description", label: "What happens in it", type: "text", wide: true },
]

export const templateDocumentFields = (library: { id: number; name: string }[], isNew: boolean): Field[] => [
  ...(isNew
    ? [
        {
          name: "doc_type",
          label: "Document",
          type: "select",
          required: true,
          allowEmpty: "Choose from the library",
          options: Object.fromEntries(library.map((d) => [String(d.id), d.name])),
          wide: true,
        } as Field,
      ]
    : []),
  { name: "applies_to", label: "For", type: "select", options: APPLIES_TO },
  { name: "required", label: "Required for the phase gate", type: "switch" },
]

export const reportFields: Field[] = [
  { name: "period_start", label: "From", type: "date", required: true },
  { name: "period_end", label: "To", type: "date", required: true },
  { name: "health", label: "Overall", type: "select", options: { on_track: "🟢 On track", at_risk: "🟠 At risk", off_track: "🔴 Off track" } },
  { name: "summary", label: "Summary", type: "textarea", required: true, rows: 3 },
  { name: "accomplishments", label: "Done in this period", type: "textarea", rows: 5, hint: "One per line" },
  { name: "next_steps", label: "Next steps", type: "textarea", rows: 4, hint: "One per line" },
  { name: "blockers", label: "Risks, issues and decisions needed", type: "textarea", rows: 3, hint: "One per line" },
]
