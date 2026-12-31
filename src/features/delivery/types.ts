import type { Person } from "@/features/accounts/types"

export type ProjectStatus = "planning" | "active" | "on_hold" | "completed" | "cancelled"
export type Health = "on_track" | "at_risk" | "off_track"
export type PhaseStatus = "not_started" | "in_progress" | "completed" | "skipped"
export type DocStatus = "missing" | "draft" | "in_review" | "approved" | "changes" | "not_needed"
export type TaskStatus = "todo" | "in_progress" | "review" | "done"

export type Counts = {
  documents_required: number
  documents_done: number
  documents_in_review: number
  documents_changes: number
  tasks_total: number
  tasks_done: number
  tasks_overdue: number
  milestones_total: number
  milestones_done: number
  milestones_overdue: number
  risks_open: number
  issues_open: number
  risks_high: number
  risk_actions_open?: number
  risk_actions_overdue?: number
  risk_reviews_due?: number
}

export type Phase = {
  id: number
  project: string
  name: string
  description: string
  order: number
  status: PhaseStatus
  status_label: string
  planned_start: string | null
  planned_end: string | null
  started_on: string | null
  completed_on: string | null
  gate_approved_by: Person | null
  gate_note: string
  progress: number
  /** Required documents not approved yet: what stops the sign-off */
  blockers: string[]
}

export type Member = { id: number; project: string; user: Person; role: string; role_label: string }

export type Project = {
  id: string
  code: string
  name: string
  kind: "client" | "internal"
  kind_label: string
  client: string | null
  client_name: string | null
  service: string | null
  service_title: string | null
  summary: string
  objectives: string
  scope_in: string
  scope_out: string
  methodology: "waterfall" | "agile" | "hybrid"
  priority: "low" | "medium" | "high" | "critical"
  status: ProjectStatus
  status_label: string
  health: Health
  manager: Person | null
  start_date: string | null
  target_date: string | null
  completed_on: string | null
  budget: number | null
  currency: string
  repository_url: string
  live_url: string
  enforce_gates: boolean
  progress: number
  template: number | null
  template_name: string | null
  current_phase: { id: number; name: string; status: PhaseStatus } | null
  counts: Counts
  suggested_health: { health: Health; reasons: string[] }
  created_at: string
  updated_at: string
  phases?: Phase[]
  members?: Member[]
}

export type Review = { id: number; decision: "approved" | "changes"; comment: string; reviewer: Person | null; reviewed_at: string }

export type Version = {
  id: number
  number: number
  has_file: boolean
  link: string
  original_name: string
  size: number
  checksum: string
  note: string
  uploaded_by: Person | null
  uploaded_at: string
  reviews: Review[]
}

export type ProjectDocument = {
  id: number
  project: string
  phase: number
  phase_name: string
  doc_type: number | null
  title: string
  description: string
  required: boolean
  status: DocStatus
  status_label: string
  owner: Person | null
  due_date: string | null
  status_note: string
  template_url: string
  versions: Version[]
  created_at: string
  updated_at: string
}

export type Milestone = {
  id: number
  project: string
  phase: number | null
  title: string
  description: string
  due_date: string | null
  completed_on: string | null
  is_payment: boolean
}

export type Task = {
  id: number
  project: string
  phase: number | null
  title: string
  description: string
  assignee: Person | null
  status: TaskStatus
  status_label: string
  priority: "low" | "medium" | "high"
  due_date: string | null
  completed_at: string | null
  created_by: Person | null
  created_at: string
}

export type RiskCategory = "technical" | "scope" | "schedule" | "cost" | "client" | "people" | "security" | "legal" | "quality" | "external"
export type RiskResponse = "reduce" | "avoid" | "transfer" | "accept"
export type RiskStatus = "open" | "mitigating" | "closed"

export const RISK_CATEGORIES: Record<RiskCategory, string> = {
  technical: "Technical",
  scope: "Scope & requirements",
  schedule: "Schedule",
  cost: "Cost & payment",
  client: "Client & stakeholders",
  people: "People & skills",
  security: "Security & data",
  legal: "Legal & compliance",
  quality: "Quality",
  external: "Suppliers & external",
}
export const RISK_RESPONSES: Record<RiskResponse, string> = { reduce: "Reduce", avoid: "Avoid", transfer: "Transfer", accept: "Accept" }
export const RISK_STATUS: Record<RiskStatus, string> = { open: "Open", mitigating: "Being handled", closed: "Closed" }
export const PROBABILITY = { 1: "1 · Rare", 2: "2 · Unlikely", 3: "3 · Possible", 4: "4 · Likely", 5: "5 · Almost certain" }
export const IMPACT = { 1: "1 · Minor", 2: "2 · Small", 3: "3 · Moderate", 4: "4 · Major", 5: "5 · Severe" }

export type RiskAction = {
  id: number
  risk: number
  risk_title: string
  project: string
  project_code: string
  title: string
  owner: Person | null
  due_date: string | null
  status: "todo" | "in_progress" | "done"
  note: string
  done_on: string | null
  overdue: boolean
  created_at: string
}

export type Risk = {
  id: number
  project: string
  project_code: string
  project_name: string
  common_risk: number | null
  common_risk_title: string | null
  phase: number | null
  phase_name: string | null
  kind: "risk" | "issue"
  category: RiskCategory
  category_label: string
  title: string
  description: string
  triggers: string
  probability: number
  impact: number
  score: number
  response: RiskResponse
  response_label: string
  mitigation: string
  contingency: string
  target_probability: number | null
  target_impact: number | null
  target_score: number | null
  owner: Person | null
  raised_by: Person | null
  status: RiskStatus
  due_date: string | null
  review_due: boolean
  occurred_on: string | null
  created_at: string
  closed_on: string | null
  actions: RiskAction[]
  actions_open: number
  actions_overdue: number
}

export type RiskUpdate = {
  id: number
  user: Person | null
  kind: "risk" | "issue"
  status: RiskStatus
  probability: number
  impact: number
  score: number
  note: string
  created_at: string
}

export type CommonRisk = {
  id: number
  title: string
  category: RiskCategory
  category_label: string
  description: string
  triggers: string
  response: RiskResponse
  response_label: string
  mitigation: string
  contingency: string
  standard_actions: string[]
  probability: number
  impact: number
  score: number
  lessons: string
  templates: number[]
  template_names: string[]
  is_active: boolean
  stats: { projects: number; open: number; occurred: number; average_score: number | null; highest_score: number | null }
  created_at: string
  updated_at: string
}

export type RiskSummary = {
  risks_open: number
  issues_open: number
  high: number
  reviews_due: number
  no_owner: number
  actions_open: number
  actions_overdue: number
  /** heat[impact - 1][probability - 1] */
  heat: number[][]
  by_category: { category: RiskCategory; label: string; count: number }[]
}

export type ReportSnapshot = Partial<Counts> & {
  taken_at?: string
  progress?: number
  current_phase?: string | null
  target_date?: string | null
  phases?: { name: string; status: PhaseStatus; progress: number; completed_on: string | null }[]
}

export type StatusReport = {
  id: number
  project: string
  period_start: string
  period_end: string
  health: Health
  summary: string
  accomplishments: string
  next_steps: string
  blockers: string
  snapshot: ReportSnapshot
  is_final: boolean
  created_by: Person | null
  created_at: string
  updated_at: string
}

export type ReportDraft = Pick<StatusReport, "period_start" | "period_end" | "health" | "summary" | "accomplishments" | "next_steps" | "blockers">

export type Activity = { id: number; text: string; user: Person | null; at: string }

export type DocumentType = {
  id: number
  key: string
  name: string
  description: string
  template_url: string
  sort_order: number
  is_active: boolean
  /** Templates that ask for it */
  used_in: string[]
}

export type AppliesTo = "all" | "client" | "internal"

export type TemplateDocument = { id: number; phase: number; doc_type: number; name: string; description: string; required: boolean; applies_to: AppliesTo; order: number }
export type TemplatePhase = { id: number; template: number; name: string; description: string; order: number; documents: TemplateDocument[] }
export type ProjectTemplate = {
  id: number
  name: string
  description: string
  methodology: "waterfall" | "agile" | "hybrid"
  sort_order: number
  is_active: boolean
  phases: TemplatePhase[]
  projects: number
  created_at: string
  updated_at: string
}

export const APPLIES_TO: Record<AppliesTo, string> = { all: "All projects", client: "Client projects only", internal: "Our own projects only" }

export type Overview = {
  by_status: Record<ProjectStatus, number>
  health: Record<Health, number>
  completed_this_year: number
  awaiting_approval: { id: number; title: string; project: string; project_code: string; project_name: string; phase: string; updated_at: string }[]
  my_tasks: { id: number; title: string; status: TaskStatus; due_date: string | null; project: string; project_code: string }[]
  late_milestones: { id: number; title: string; due_date: string; project: string; project_code: string; project_name: string }[]
  tasks_overdue: number
  risk_actions_overdue?: number
}

export type PersonOption = { id: number; username: string; name: string }

export const STATUS: Record<ProjectStatus, { label: string; className: string }> = {
  planning: { label: "Planning", className: "bg-sky-500/10 text-sky-700 border-sky-500/30 dark:text-sky-300" },
  active: { label: "In progress", className: "bg-primary/10 text-primary border-primary/30" },
  on_hold: { label: "On hold", className: "bg-amber-500/15 text-amber-800 border-amber-500/30 dark:text-amber-300" },
  completed: { label: "Completed", className: "bg-emerald-500/10 text-emerald-700 border-emerald-500/30 dark:text-emerald-300" },
  cancelled: { label: "Cancelled", className: "bg-foreground/5 text-foreground/60 border-foreground/15" },
}

export const HEALTH: Record<Health, { label: string; className: string; dot: string }> = {
  on_track: { label: "On track", className: "bg-emerald-500/10 text-emerald-700 border-emerald-500/30 dark:text-emerald-300", dot: "bg-emerald-500" },
  at_risk: { label: "At risk", className: "bg-amber-500/15 text-amber-800 border-amber-500/30 dark:text-amber-300", dot: "bg-amber-500" },
  off_track: { label: "Off track", className: "bg-red-500/10 text-red-700 border-red-500/30 dark:text-red-300", dot: "bg-red-500" },
}

export const DOC_STATUS: Record<DocStatus, { label: string; className: string }> = {
  missing: { label: "Not uploaded", className: "bg-foreground/5 text-foreground/60 border-foreground/15" },
  draft: { label: "Draft", className: "bg-sky-500/10 text-sky-700 border-sky-500/30 dark:text-sky-300" },
  in_review: { label: "Awaiting approval", className: "bg-amber-500/15 text-amber-800 border-amber-500/30 dark:text-amber-300" },
  approved: { label: "Approved", className: "bg-emerald-500/10 text-emerald-700 border-emerald-500/30 dark:text-emerald-300" },
  changes: { label: "Changes requested", className: "bg-red-500/10 text-red-700 border-red-500/30 dark:text-red-300" },
  not_needed: { label: "Not needed", className: "bg-foreground/5 text-foreground/50 border-foreground/15 line-through" },
}

export const PHASE_STATUS: Record<PhaseStatus, { label: string; className: string }> = {
  not_started: { label: "Not started", className: "bg-foreground/5 text-foreground/60 border-foreground/15" },
  in_progress: { label: "In progress", className: "bg-primary/10 text-primary border-primary/30" },
  completed: { label: "Signed off", className: "bg-emerald-500/10 text-emerald-700 border-emerald-500/30 dark:text-emerald-300" },
  skipped: { label: "Not needed", className: "bg-foreground/5 text-foreground/50 border-foreground/15" },
}

export const TASK_STATUS: Record<TaskStatus, string> = { todo: "To do", in_progress: "In progress", review: "In review", done: "Done" }
export const MEMBER_ROLES: Record<string, string> = {
  manager: "Project manager",
  analyst: "Business analyst",
  designer: "UI/UX designer",
  developer: "Developer",
  qa: "QA / tester",
  devops: "DevOps",
  sponsor: "Sponsor",
  other: "Other",
}

export const fmtDate = (value: string | null | undefined) =>
  value ? new Date(`${value.slice(0, 10)}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—"

export const fmtSize = (bytes: number) => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`)

export const todayIso = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}

/** "line one\nline two" -> ["line one", "line two"] */
export const lines = (text: string | null | undefined) =>
  (text ?? "")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
