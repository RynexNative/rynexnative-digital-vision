import { useMutation } from "@tanstack/react-query"
import { query, useDashboardQuery, useInvalidate } from "@/features/dashboard/api"
import { dashboardFile, dashboardRequest, dashboardUpload } from "@/lib/api"
import type {
  Activity,
  CommonRisk,
  DocumentType,
  Milestone,
  Overview,
  PersonOption,
  Phase,
  Project,
  ProjectDocument,
  ProjectTemplate,
  ReportDraft,
  Risk,
  RiskAction,
  RiskSummary,
  RiskUpdate,
  StatusReport,
  Task,
} from "./types"

const key = (...parts: unknown[]) => ["dashboard", "delivery", ...parts]

export const useDeliveryOverview = () => useDashboardQuery<Overview>(key("overview"), "/delivery/projects/overview/")
export const useProjects = (params: Record<string, string>) => useDashboardQuery<Project[]>(key("projects", params), `/delivery/projects/${query(params)}`)
export const useProject = (id: string) => useDashboardQuery<Project>(key("project", id), `/delivery/projects/${id}/`)
export const useProjectDocuments = (project: string) => useDashboardQuery<ProjectDocument[]>(key("documents", project), `/delivery/documents/${query({ project })}`)
export const useMilestones = (project: string) => useDashboardQuery<Milestone[]>(key("milestones", project), `/delivery/milestones/${query({ project })}`)
export const useTasks = (project: string) => useDashboardQuery<Task[]>(key("tasks", project), `/delivery/tasks/${query({ project })}`)
export const useRisks = (params: Record<string, string>) => useDashboardQuery<Risk[]>(key("risks", params), `/delivery/risks/${query(params)}`)
export const useRiskHistory = (id: number) => useDashboardQuery<RiskUpdate[]>(key("risk-history", id), `/delivery/risks/${id}/history/`)
export const useRiskSummary = (project?: string) =>
  useDashboardQuery<RiskSummary>(key("risk-summary", project ?? ""), `/delivery/risks/summary/${query(project ? { project } : {})}`)
export const useRiskActions = (params: Record<string, string>) => useDashboardQuery<RiskAction[]>(key("risk-actions", params), `/delivery/risk-actions/${query(params)}`)
export const useCommonRisks = (activeOnly = false) => useDashboardQuery<CommonRisk[]>(key("common-risks", activeOnly), `/delivery/common-risks/${activeOnly ? "?active=1" : ""}`)
export const useCommonRisk = (id: string) => useDashboardQuery<CommonRisk>(key("common-risk", id), `/delivery/common-risks/${id}/`)
export const useCommonRiskOccurrences = (id: string) => useDashboardQuery<Risk[]>(key("common-risk-occurrences", id), `/delivery/common-risks/${id}/occurrences/`)
export const useReports = (project: string) => useDashboardQuery<StatusReport[]>(key("reports", project), `/delivery/reports/${query({ project })}`)
export const useReport = (id: string) => useDashboardQuery<StatusReport>(key("report", id), `/delivery/reports/${id}/`)
export const useReportDraft = (project: string, enabled: boolean) =>
  useDashboardQuery<ReportDraft>(key("report-draft", project), `/delivery/reports/draft/${query({ project })}`, enabled)
export const useActivity = (project: string) => useDashboardQuery<Activity[]>(key("activity", project), `/delivery/activity/${query({ project })}`)
export const useDocumentTypes = () => useDashboardQuery<DocumentType[]>(key("document-types"), "/delivery/document-types/")
export const useTemplates = (activeOnly = false) => useDashboardQuery<ProjectTemplate[]>(key("templates", activeOnly), `/delivery/templates/${activeOnly ? "?active=1" : ""}`)
export const useTemplate = (id: string) => useDashboardQuery<ProjectTemplate>(key("template", id), `/delivery/templates/${id}/`)
export const usePeople = () => useDashboardQuery<PersonOption[]>(key("people"), "/delivery/people/")

export type Resource =
  | "projects"
  | "phases"
  | "documents"
  | "document-types"
  | "templates"
  | "template-phases"
  | "template-documents"
  | "members"
  | "milestones"
  | "tasks"
  | "risks"
  | "risk-actions"
  | "common-risks"
  | "reports"

/** Any change touches progress, health and the history: refresh all delivery data */
function useDone() {
  const invalidate = useInvalidate()
  return () => invalidate("delivery")
}

export function useSave<T = unknown>(resource: Resource) {
  const done = useDone()
  return useMutation({
    mutationFn: ({ id, data }: { id?: number | string; data: Record<string, unknown> }) =>
      id ? dashboardRequest<T>(`/delivery/${resource}/${id}/`, { method: "PATCH", body: data }) : dashboardRequest<T>(`/delivery/${resource}/`, { method: "POST", body: data }),
    onSuccess: done,
  })
}

export function useRemove(resource: Resource) {
  const done = useDone()
  return useMutation({
    mutationFn: (id: number | string) => dashboardRequest<void>(`/delivery/${resource}/${id}/`, { method: "DELETE" }),
    onSuccess: done,
  })
}

/** A step on a record: start, signoff, skip, reopen, move / submit, review, not_needed, reinstate / finalize / apply_template, save_as_template / duplicate */
export function useAction<T = unknown>(resource: Resource) {
  const done = useDone()
  return useMutation({
    mutationFn: ({ id, action, body }: { id: number | string; action: string; body?: Record<string, unknown> }) =>
      dashboardRequest<T>(`/delivery/${resource}/${id}/${action}/`, { method: "POST", body: body ?? {} }),
    onSuccess: done,
  })
}

export function useUpload() {
  const done = useDone()
  return useMutation({
    mutationFn: ({ document, file, link, note, submit }: { document: number; file?: File | null; link?: string; note: string; submit: boolean }) => {
      const form = new FormData()
      if (file) form.append("file", file)
      if (link) form.append("link", link)
      form.append("note", note)
      form.append("submit", submit ? "true" : "false")
      return dashboardUpload<ProjectDocument>(`/delivery/documents/${document}/upload/`, form)
    },
    onSuccess: done,
  })
}

/** Saves a version's file to the computer (downloaded with the login, never through a public link) */
export async function downloadVersion(versionId: number, name: string) {
  const blob = await dashboardFile(`/delivery/versions/${versionId}/download/`)
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = name || "document"
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 2000)
}

export type { Phase }
