import { measurementUnits } from "./measurement-units"

export const COMPANY_CURRENCIES = ["NGN", "USD", "GBP", "EUR"] as const
export type CompanyCurrency = (typeof COMPANY_CURRENCIES)[number]

export type CompanySettings = {
  name: string
  currency: string
  units: string[]
  categories: string[]
  queryResponseHours: number
  primaryColor: string
  inkColor: string
  canvasColor: string
}

export const defaultCompanySettings: CompanySettings = {
  name: "ED Elektrik",
  currency: "NGN",
  units: [...measurementUnits],
  categories: ["Drop cable", "Distribution cable", "ONT", "Patch cord", "Accessories", "Cable", "Conduit", "Protection", "General"],
  queryResponseHours: 24,
  primaryColor: "#F36B38",
  inkColor: "#171C1B",
  canvasColor: "#F5F3ED",
}

const HEX_COLOR = /^#[0-9A-Fa-f]{6}$/

export function companyNameSlug(name: string) {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
  return slug || "workspace"
}

export function companyDatedFilename(name: string, kind: string, date = new Date()) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  const hours = String(date.getHours()).padStart(2, "0")
  const minutes = String(date.getMinutes()).padStart(2, "0")
  const seconds = String(date.getSeconds()).padStart(2, "0")
  return `${companyNameSlug(name)}-${kind}-${year}-${month}-${day}-${hours}${minutes}${seconds}.xlsx`
}

export function companyTemplateFilename(name: string, kind: "job-import" | "payout-import") {
  return companyDatedFilename(name, `${kind}-template`)
}

export function companyExportTitle(name: string, kind: string) {
  return `${name.trim() || defaultCompanySettings.name} ${kind}`
}

export function excelSheetName(title: string) {
  const safe = title.replace(/[\\/?*[\]:]/g, " ").replace(/\s+/g, " ").trim()
  return safe.slice(0, 31) || "Sheet1"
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
    primaryColor: HEX_COLOR.test(value?.primaryColor ?? "")
      ? value!.primaryColor!
      : defaultCompanySettings.primaryColor,
    inkColor: HEX_COLOR.test(value?.inkColor ?? "")
      ? value!.inkColor!
      : defaultCompanySettings.inkColor,
    canvasColor: HEX_COLOR.test(value?.canvasColor ?? "")
      ? value!.canvasColor!
      : defaultCompanySettings.canvasColor,
  }
}
