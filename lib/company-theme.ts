import {
  defaultCompanySettings,
  type CompanySettings,
} from "./company-settings"

const HEX = /^#[0-9A-Fa-f]{6}$/

export function applyCompanyTheme(
  settings: Pick<CompanySettings, "primaryColor" | "inkColor" | "canvasColor">,
) {
  if (typeof document === "undefined") return
  const primary = asHex(settings.primaryColor, defaultCompanySettings.primaryColor)
  const ink = asHex(settings.inkColor, defaultCompanySettings.inkColor)
  const canvas = asHex(settings.canvasColor, defaultCompanySettings.canvasColor)
  const hover = mixHex(primary, "#000000", 0.12)
  const soft = mixHex(primary, "#FFFFFF", 0.42)
  const onPrimary = contrastOn(primary)
  const root = document.documentElement
  root.style.setProperty("--primary", primary)
  root.style.setProperty("--primary-hover", hover)
  root.style.setProperty("--primary-soft", soft)
  root.style.setProperty("--primary-foreground", onPrimary)
  root.style.setProperty("--ring", primary)
  root.style.setProperty("--chart-1", primary)
  root.style.setProperty("--sidebar-primary", primary)
  root.style.setProperty("--sidebar-ring", primary)
  root.style.setProperty("--foreground", ink)
  root.style.setProperty("--card-foreground", ink)
  root.style.setProperty("--popover-foreground", ink)
  root.style.setProperty("--sidebar", ink)
  root.style.setProperty("--background", canvas)
  const themeMeta = document.querySelector('meta[name="theme-color"]')
  if (themeMeta) themeMeta.setAttribute("content", canvas)
}

function asHex(value: string | undefined, fallback: string) {
  return value && HEX.test(value) ? value : fallback
}

function parseHex(hex: string) {
  return {
    r: Number.parseInt(hex.slice(1, 3), 16),
    g: Number.parseInt(hex.slice(3, 5), 16),
    b: Number.parseInt(hex.slice(5, 7), 16),
  }
}

function mixHex(a: string, b: string, amount: number) {
  const left = parseHex(a)
  const right = parseHex(b)
  const mix = (from: number, to: number) => Math.round(from + (to - from) * amount)
  return `#${[mix(left.r, right.r), mix(left.g, right.g), mix(left.b, right.b)]
    .map((channel) => channel.toString(16).padStart(2, "0"))
    .join("")}`
}

function contrastOn(hex: string) {
  const { r, g, b } = parseHex(hex)
  const luminance = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
  return luminance > 0.58 ? "#171C1B" : "#FFFFFF"
}
