import {
  defaultCompanySettings,
  type CompanySettings,
} from "./company-settings"

const HEX = /^#[0-9A-Fa-f]{6}$/
export const THEME_STORAGE_KEY = "pms-theme-css"
const THEME_STYLE_ID = "pms-theme"

export const THEME_BOOT_SCRIPT = `(function(){try{var v=JSON.parse(localStorage.getItem("${THEME_STORAGE_KEY}")||"{}");var css="";for(var k in v){if(Object.prototype.hasOwnProperty.call(v,k)&&typeof v[k]==="string")css+=k+":"+v[k]+";";}if(!css)return;var el=document.getElementById("${THEME_STYLE_ID}");if(!el){el=document.createElement("style");el.id="${THEME_STYLE_ID}";document.head.appendChild(el);}el.textContent=":root{"+css+"}";if(v["--background"]){var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute("content",v["--background"]);}}catch(e){}})();`

function writeThemeStyle(vars: Record<string, string>) {
  if (typeof document === "undefined") return
  const css = Object.entries(vars)
    .filter(([, value]) => typeof value === "string")
    .map(([name, value]) => `${name}:${value};`)
    .join("")
  if (!css) return
  let el = document.getElementById(THEME_STYLE_ID) as HTMLStyleElement | null
  if (!el) {
    el = document.createElement("style")
    el.id = THEME_STYLE_ID
    document.head.appendChild(el)
  }
  el.textContent = `:root{${css}}`
}

export function applyCompanyTheme(
  settings: Pick<CompanySettings, "primaryColor" | "inkColor" | "canvasColor">,
  options?: { persist?: boolean },
) {
  if (typeof document === "undefined") return
  const primary = asHex(settings.primaryColor, defaultCompanySettings.primaryColor)
  const ink = asHex(settings.inkColor, defaultCompanySettings.inkColor)
  const canvas = asHex(settings.canvasColor, defaultCompanySettings.canvasColor)
  const hover = mixHex(primary, "#000000", 0.12)
  const soft = mixHex(primary, "#FFFFFF", 0.42)
  const onPrimary = contrastOn(primary)
  const vars: Record<string, string> = {
    "--primary": primary,
    "--primary-hover": hover,
    "--primary-soft": soft,
    "--primary-foreground": onPrimary,
    "--ring": primary,
    "--chart-1": primary,
    "--sidebar-primary": primary,
    "--sidebar-ring": primary,
    "--foreground": ink,
    "--card-foreground": ink,
    "--popover-foreground": ink,
    "--sidebar": ink,
    "--background": canvas,
  }
  writeThemeStyle(vars)
  const themeMeta = document.querySelector('meta[name="theme-color"]')
  if (themeMeta) themeMeta.setAttribute("content", canvas)
  if (options?.persist !== false) {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(vars))
    } catch {
      /* private mode */
    }
  }
}

export function applyStoredCompanyTheme() {
  if (typeof document === "undefined") return
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY)
    if (!raw) return
    const vars = JSON.parse(raw) as Record<string, string>
    writeThemeStyle(vars)
  } catch {
    /* ignore */
  }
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
