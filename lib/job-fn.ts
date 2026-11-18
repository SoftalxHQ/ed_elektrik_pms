import type { JobRecord } from "@/components/pms/types"

export function normalizeFn(value: string) {
  return String(value ?? "").trim().toLowerCase().replace(/^fn-/, "")
}

export function findJobByFn(jobs: JobRecord[], value: string) {
  const typed = normalizeFn(value)
  if (!typed) return undefined
  return jobs.find((job) => normalizeFn(job.fn) === typed)
}
