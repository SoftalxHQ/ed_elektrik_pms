import { measurementUnits } from "./measurement-units"

export const COMPANY_CURRENCIES = ["NGN", "USD", "GBP", "EUR"] as const
export type CompanyCurrency = (typeof COMPANY_CURRENCIES)[number]

export type CompanySettings = {
  name: string
  currency: string
  units: string[]
  categories: string[]
  queryResponseHours: number
}

export const defaultCompanySettings: CompanySettings = {
  name: "ED Elektrik",
  currency: "NGN",
  units: [...measurementUnits],
  categories: ["Drop cable", "Distribution cable", "ONT", "Patch cord", "Accessories", "Cable", "Conduit", "Protection", "General"],
  queryResponseHours: 24,
}

export function companyNameSlug(name: string) {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
  return slug || "workspace"
}

export function companyTemplateFilename(name: string, kind: "job-import" | "payout-import") {
  return `${companyNameSlug(name)}-${kind}-template.xlsx`
}

export function formatMoney(amount: number, currency = "NGN") {
  try {
    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(amount)
  } catch {
    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency: "NGN",
      maximumFractionDigits: 2,
    }).format(amount)
  }
}

export function normalizeCompanySettings(value: Partial<CompanySettings> | null | undefined): CompanySettings {
  const units = Array.isArray(value?.units) ? value.units.map((unit) => unit.trim()).filter(Boolean) : []
  const categories = Array.isArray(value?.categories) ? value.categories.map((category) => category.trim()).filter(Boolean) : []
  return {
    name: value?.name?.trim() || defaultCompanySettings.name,
    currency: value?.currency?.trim() || defaultCompanySettings.currency,
    units: units.length ? units : defaultCompanySettings.units,
    categories: categories.length ? categories : defaultCompanySettings.categories,
    queryResponseHours:
      Number.isInteger(value?.queryResponseHours) &&
      value?.queryResponseHours != null &&
      value.queryResponseHours > 0
        ? Math.min(168, value.queryResponseHours)
        : defaultCompanySettings.queryResponseHours,
  }
}
