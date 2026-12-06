"use client"

import { ArrowRight, Plus, X } from "lucide-react"
import { useEffect, useState } from "react"
import { useToast } from "./app-toast"
import { api, errorMessage } from "@/lib/api"
import {
  COMPANY_CURRENCIES,
  defaultCompanySettings,
  type CompanySettings,
} from "@/lib/company-settings"

export function CompanySettingsCard({
  settings,
  onSaved,
}: {
  settings: CompanySettings
  onSaved: (settings: CompanySettings) => void
}) {
  const { success } = useToast()
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [name, setName] = useState(settings.name)
  const [currency, setCurrency] = useState(settings.currency)
  const [units, setUnits] = useState(settings.units)
  const [categories, setCategories] = useState(settings.categories)
  const [queryResponseHours, setQueryResponseHours] = useState(String(settings.queryResponseHours))
  const [primaryColor, setPrimaryColor] = useState(settings.primaryColor)
  const [inkColor, setInkColor] = useState(settings.inkColor)
  const [canvasColor, setCanvasColor] = useState(settings.canvasColor)

  useEffect(() => {
    if (!open) return
    setName(settings.name)
    setCurrency(settings.currency)
    setUnits(settings.units)
    setCategories(settings.categories)
    setQueryResponseHours(String(settings.queryResponseHours))
    setPrimaryColor(settings.primaryColor)
    setInkColor(settings.inkColor)
    setCanvasColor(settings.canvasColor)
    setError("")
  }, [open, settings])

  useEffect(() => {
    if (!open) return
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false)
    }
    document.addEventListener("keydown", handleKeyDown)
    return () => document.removeEventListener("keydown", handleKeyDown)
  }, [open])

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const nextUnits = uniqueLabels(units)
    const nextCategories = uniqueLabels(categories)
    if (!name.trim()) {
      setError("Enter a company name.")
      return
    }
    if (!nextUnits.length) {
      setError("Keep at least one material unit.")
      return
    }
    if (!nextCategories.length) {
      setError("Keep at least one material category.")
      return
    }
    const hours = Number(queryResponseHours)
    if (!Number.isInteger(hours) || hours < 1 || hours > 168) {
      setError("Query response time must be a whole number of hours between 1 and 168.")
      return
    }
    if (![primaryColor, inkColor, canvasColor].every((value) => /^#[0-9A-Fa-f]{6}$/.test(value))) {
      setError("Theme colours must be 6-digit hex values such as #F36B38.")
      return
    }
    setSaving(true)
    setError("")
    try {
      const saved = await api<CompanySettings>("/settings", {
        method: "PATCH",
        body: JSON.stringify({
          name: name.trim(),
          currency,
          units: nextUnits,
          categories: nextCategories,
          queryResponseHours: hours,
          primaryColor,
          inkColor,
          canvasColor,
        }),
      })
      onSaved(saved)
      success("Company settings saved.")
      setOpen(false)
    } catch (caught) {
      setError(errorMessage(caught))
    } finally {
      setSaving(false)
    }
  }

  const tiles = [
    [ "Company", settings.name, `${settings.currency} · Business identity` ],
    [ "Installation", "Job reference format", "FN configuration and job categories" ],
    [ "Materials", `${settings.units.length} units · ${settings.categories.length} categories`, "Catalogue and stock preferences" ],
    [ "Queries", `${settings.queryResponseHours} hour${settings.queryResponseHours === 1 ? "" : "s"} to respond`, "Staff query response window" ],
    [ "Theme", `${settings.primaryColor} · ${settings.inkColor} · ${settings.canvasColor}`, "Primary, ink and canvas colours" ],
    [ "Access", "Roles and permissions", "Grant Edit company settings on a staff profile" ],
  ] as const

  return (
    <>
      <section className="surface-card">
        <div className="flex items-start justify-between gap-3 border-b border-[#EDEDE7] px-5 py-4 sm:px-6">
          <div>
            <h3 className="text-sm font-semibold text-[#202623]">Company settings</h3>
            <p className="mt-1 text-[11px] text-[#838A85]">Company preferences for this workspace.</p>
          </div>
          <button type="button" className="button-secondary !min-h-8" onClick={() => setOpen(true)}>Edit</button>
        </div>
        <div className="grid gap-0 divide-y divide-[#F0F0EB] sm:grid-cols-2 sm:divide-y-0 sm:divide-x">
          {tiles.map(([label, value, detail]) => (
            <div key={label} className="flex items-start justify-between gap-3 p-5">
              <div>
                <p className="text-[11px] font-medium text-[#7B837D]">{label}</p>
                <p className="mt-1.5 text-sm font-semibold text-[#303733]">{value}</p>
                <p className="mt-1 text-[11px] text-[#858C87]">{detail}</p>
              </div>
              <ArrowRight size={15} className="mt-1 shrink-0 text-[#A4AAA5]" />
            </div>
          ))}
        </div>
      </section>

      {open ? (
        <div className="dialog-scrim" onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false) }}>
          <section role="dialog" aria-modal="true" aria-labelledby="company-settings-title" className="dialog-panel w-full max-w-[560px]">
            <div className="flex shrink-0 items-start justify-between border-b border-[#EAEAE3] px-5 py-4 sm:px-6">
              <div>
                <p className="section-kicker">WORKSPACE</p>
                <h2 id="company-settings-title" className="mt-1 text-lg font-semibold tracking-[-0.035em] text-foreground">Edit company settings</h2>
              </div>
              <button type="button" onClick={() => setOpen(false)} className="icon-button" aria-label="Close dialog"><X size={17} /></button>
            </div>
            <form onSubmit={save} className="flex min-h-0 flex-1 flex-col">
              <div className="dialog-body form-fields px-5 py-5 sm:px-6">
                {error ? <p role="alert" className="rounded-md border border-[#F2C9BC] bg-[#FFF4F0] px-3 py-2.5 text-xs text-[#A44323]">{error}</p> : null}
                <label className="field-label" htmlFor="company-name">
                  <span className="field-label-copy"><span>Company name</span><span className="field-required" aria-hidden="true">*</span></span>
                  <input id="company-name" className="field-input" value={name} onChange={(event) => setName(event.target.value)} required />
                </label>
                <label className="field-label" htmlFor="company-currency">
                  <span className="field-label-copy"><span>Currency</span></span>
                  <select id="company-currency" className="field-input" value={currency} onChange={(event) => setCurrency(event.target.value)}>
                    {COMPANY_CURRENCIES.map((code) => <option key={code} value={code}>{code === "NGN" ? "NGN · Nigerian naira" : code}</option>)}
                  </select>
                </label>
                <label className="field-label" htmlFor="query-response-hours">
                  <span className="field-label-copy"><span>Query response time (hours)</span><span className="field-required" aria-hidden="true">*</span></span>
                  <input id="query-response-hours" className="field-input" type="number" min={1} max={168} step={1} value={queryResponseHours} onChange={(event) => setQueryResponseHours(event.target.value)} required />
                  <span className="mt-1 text-[10px] text-[#838A85]">Staff must respond before this window closes, or the query is approved automatically. 1–168 hours.</span>
                </label>
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] font-medium text-[#5D655F]">Theme colours</p>
                    <button
                      type="button"
                      className="text-[10px] font-medium text-primary"
                      onClick={() => {
                        setPrimaryColor(defaultCompanySettings.primaryColor)
                        setInkColor(defaultCompanySettings.inkColor)
                        setCanvasColor(defaultCompanySettings.canvasColor)
                      }}
                    >
                      Reset to defaults
                    </button>
                  </div>
                  <div className="mt-3 grid gap-3 sm:grid-cols-3">
                    <ColorField label="Primary" value={primaryColor} onChange={setPrimaryColor} />
                    <ColorField label="Ink" value={inkColor} onChange={setInkColor} />
                    <ColorField label="Canvas" value={canvasColor} onChange={setCanvasColor} />
                  </div>
                  <div
                    className="mt-3 flex items-center gap-3 rounded-md border border-[#E5E5DF] px-3 py-2.5"
                    style={{ background: canvasColor, ["--primary" as string]: primaryColor }}
                  >
                    <span aria-hidden="true" className="brand-mark">
                      <span /><span /><span /><span />
                    </span>
                    <button type="button" className="button-primary !min-h-8 pointer-events-none">Primary</button>
                    <span className="ml-auto size-7 rounded border border-[#E5E5DF]" style={{ background: inkColor }} />
                  </div>
                </div>
                <EditableList label="Material units" values={units} onChange={setUnits} placeholder="Add a unit" fallback={defaultCompanySettings.units} />
                <EditableList label="Material categories" values={categories} onChange={setCategories} placeholder="Add a category" fallback={defaultCompanySettings.categories} />
              </div>
              <div className="dialog-actions">
                <button type="button" className="button-secondary" onClick={() => setOpen(false)}>Cancel</button>
                <button type="submit" className="button-primary" disabled={saving}>{saving ? "Saving…" : "Save settings"}</button>
              </div>
            </form>
          </section>
        </div>
      ) : null}
    </>
  )
}

function EditableList({
  label,
  values,
  onChange,
  placeholder,
  fallback,
}: {
  label: string
  values: string[]
  onChange: (values: string[]) => void
  placeholder: string
  fallback: readonly string[]
}) {
  const [draft, setDraft] = useState("")

  function add() {
    const next = draft.trim()
    if (!next) return
    if (values.some((value) => value.toLowerCase() === next.toLowerCase())) {
      setDraft("")
      return
    }
    onChange([...values, next])
    setDraft("")
  }

  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-medium text-[#5D655F]">{label}</p>
        <button type="button" className="text-[10px] font-medium text-[#C65A32]" onClick={() => onChange([...fallback])}>Reset to defaults</button>
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {values.map((value) => (
          <span key={value} className="inline-flex items-center gap-1 rounded-md border border-[#E5E5DF] bg-[#FBFAF7] px-2 py-1 text-[11px] text-[#303733]">
            {value}
            <button type="button" className="text-[#8A908C]" aria-label={`Remove ${value}`} onClick={() => onChange(values.filter((item) => item !== value))}>
              <X size={11} />
            </button>
          </span>
        ))}
      </div>
      <div className="mt-2 flex gap-2">
        <input
          className="field-input"
          value={draft}
          placeholder={placeholder}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault()
              add()
            }
          }}
        />
        <button type="button" className="button-secondary !min-h-10" onClick={add}><Plus size={14} />Add</button>
      </div>
    </div>
  )
}

function ColorField({
  label,
  value,
  onChange,
}: {
  label: string
  value: string
  onChange: (value: string) => void
}) {
  return (
    <label className="field-label">
      <span className="field-label-copy"><span>{label}</span></span>
      <span className="flex items-center gap-2">
        <input
          type="color"
          value={/^#[0-9A-Fa-f]{6}$/.test(value) ? value : "#000000"}
          onChange={(event) => onChange(event.target.value.toUpperCase())}
          className="h-10 w-10 shrink-0 cursor-pointer rounded border border-[#E5E5DF] bg-white p-0.5"
          aria-label={`${label} colour`}
        />
        <input
          className="field-input font-mono uppercase"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          maxLength={7}
          spellCheck={false}
        />
      </span>
    </label>
  )
}

function uniqueLabels(values: string[]) {
  const seen = new Set<string>()
  const result: string[] = []
  for (const raw of values) {
    const value = raw.trim()
    if (!value) continue
    const key = value.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    result.push(value)
  }
  return result
}
