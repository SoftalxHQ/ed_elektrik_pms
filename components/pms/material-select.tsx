"use client"

import { SearchableSelect } from "./searchable-select"

export type MaterialOption = {
  id: string
  name: string
  unit?: string
  code?: string
  hint?: string
}

export function MaterialSelect({
  id,
  label,
  value,
  onChange,
  materials,
  emptyLabel = "Select a material",
  allowEmpty = false,
  required = false,
  hideLabel = false,
  compact = false,
}: {
  id?: string
  label: string
  value: string
  onChange: (value: string) => void
  materials: MaterialOption[]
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
      emptyMessage="No materials match that search."
      options={materials.map((material) => ({
        id: material.id,
        label: material.unit ? `${material.name} (${material.unit})` : material.name,
        detail: material.hint ?? material.code,
        keywords: `${material.name} ${material.unit ?? ""} ${material.code ?? ""} ${material.hint ?? ""}`,
      }))}
    />
  )
}
