"use client"

import { SearchableSelect } from "./searchable-select"

export type JobOption = {
  fn: string
  customer?: string
  location?: string
}

export function JobSelect({
  id,
  label,
  value,
  onChange,
  jobs,
  emptyLabel = "Select an installation FN",
  allowEmpty = false,
  required = false,
  hideLabel = false,
  compact = false,
}: {
  id?: string
  label: string
  value: string
  onChange: (value: string) => void
  jobs: JobOption[]
  emptyLabel?: string
  allowEmpty?: boolean
  required?: boolean
  hideLabel?: boolean
  compact?: boolean
}) {
  return (
    <SearchableSelect
      id={id}
      label={label}
      value={value}
      onChange={onChange}
      emptyLabel={emptyLabel}
      allowEmpty={allowEmpty}
      required={required}
      hideLabel={hideLabel}
      compact={compact}
      emptyMessage="No installation FN matches that search."
      options={jobs.map((job) => ({
        id: job.fn,
        label: job.fn,
        detail: job.customer,
        keywords: `${job.customer ?? ""} ${job.location ?? ""}`,
      }))}
    />
  )
}
