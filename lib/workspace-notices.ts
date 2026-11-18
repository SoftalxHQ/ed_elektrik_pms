import type { SessionRecord } from "@/components/pms/create-record-dialog"
import type { DamageReport, JobRecord } from "@/components/pms/types"

export type WorkspaceNotice = {
  id: string
  title: string
  detail: string
  date: string
}

function storageKey(userId: string) {
  return `ed-elektriks.notifRead.${userId}`
}

export function buildWorkspaceNotices(input: {
  jobs: JobRecord[]
  damageReports: DamageReport[]
  payments: SessionRecord[]
  reports: SessionRecord[]
}): WorkspaceNotice[] {
  return [
    ...input.jobs.map((entry) => ({
      id: `job:${entry.id}`,
      title: `Job ${entry.fn} created`,
      detail: entry.customer,
      date: entry.createdAt,
    })),
    ...input.damageReports.map((entry) => ({
      id: `damage:${entry.id}`,
      title: `Damage report submitted for ${entry.fn}`,
      detail: `${entry.materialName} · ${entry.quantity} ${entry.unit}`,
      date: entry.createdAt,
    })),
    ...input.payments.map((entry) => ({
      id: `payment:${entry.id}`,
      title: `Payment recorded for ${entry.primary}`,
      detail: entry.detail,
      date: entry.createdAt,
    })),
    ...input.reports.map((entry) => ({
      id: `report:${entry.id}`,
      title: `Daily report submitted for ${entry.primary}`,
      detail: entry.detail,
      date: entry.createdAt,
    })),
  ].sort((a, b) => b.date.localeCompare(a.date))
}

export function loadReadNoticeIds(userId: string) {
  if (typeof window === "undefined") return new Set<string>()
  try {
    const raw = window.localStorage.getItem(storageKey(userId))
    const parsed = raw ? (JSON.parse(raw) as unknown) : []
    return new Set(Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === "string") : [])
  } catch {
    return new Set<string>()
  }
}

export function persistReadNoticeIds(userId: string, ids: Set<string>) {
  if (typeof window === "undefined") return
  window.localStorage.setItem(storageKey(userId), JSON.stringify([...ids]))
}
