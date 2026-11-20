"use client"

import { SearchableSelect } from "./searchable-select"
import { installationTypes } from "./types"

export function InstallationTypeSelect({
  id,
  label = "Installation type",
  value,
  onChange,
  extraTypes = [],
  emptyLabel = "Select installation type",
  required = false,
}: {
  id?: string
  label?: string
  value: string
  onChange: (value: string) => void
  extraTypes?: string[]
  emptyLabel?: string
  required?: boolean
}) {
  const extras = [...new Set(extraTypes.map((type) => type.trim()).filter(Boolean))]
    .filter((type) => !installationTypes.some((option) => option.value === type))
  const options = [
    ...installationTypes.map((option) => ({
      id: option.value,
      label: option.value,
      detail: option.category,
      keywords: `${option.value} ${option.category}`,
    })),
    ...extras.map((type) => ({
      id: type,
      label: type,
      detail: "Other",
      keywords: `${type} other`,
    })),
  ]

  return (
    <SearchableSelect
      id={id}
      label={label}
      value={value}
      onChange={onChange}
      emptyLabel={emptyLabel}
      required={required}
      emptyMessage="No installation types match that search."
      options={options}
    />
  )
}
