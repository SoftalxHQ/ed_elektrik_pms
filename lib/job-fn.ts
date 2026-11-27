import type { JobRecord } from "@/components/pms/types"

export function normalizeFn(value: string) {
  const trimmed = String(value ?? "").trim().toLowerCase()
  if (!trimmed) return ""
  const compact = trimmed.replace(/[\s_-]+/g, "")
  const digits = compact.replace(/^fn/, "")
  if (/^\d+$/.test(digits)) return `fn${digits}`
  return trimmed
}

export function displayFn(value: string) {
  const key = normalizeFn(value)
  if (!key) return ""
  return key.startsWith("fn") && /^\d+$/.test(key.slice(2)) ? `FN${key.slice(2)}` : value.trim()
}

export function findJobByFn(jobs: JobRecord[], value: string) {
  const typed = normalizeFn(value)
  if (!typed) return undefined
  return jobs.find((job) => normalizeFn(job.fn) === typed)
}
