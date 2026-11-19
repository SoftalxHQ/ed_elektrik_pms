"use client"

import { SearchableSelect } from "./searchable-select"

export type StaffOption = {
  id: string
  name: string
  staffId?: string
  email?: string
}

export function StaffSelect({
  id,
  label,
  value,
  onChange,
  staff,
  emptyLabel = "Select staff",
  allowEmpty = false,
  required = false,
  hideLabel = false,
  compact = false,
}: {
  id?: string
  label: string
  value: string
  onChange: (value: string) => void
  staff: StaffOption[]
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
      emptyMessage="No staff match that search."
      options={staff.map((member) => ({
        id: member.id,
        label: member.name,
        detail: member.staffId,
        keywords: `${member.email ?? ""} ${member.staffId ?? ""}`,
      }))}
    />
  )
}
