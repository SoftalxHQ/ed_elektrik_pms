"use client"

import { useRef, useState } from "react"
import { AlertTriangle, Check, Download, Upload, X } from "lucide-react"
import * as XLSX from "xlsx"
import { formatMoney } from "@/lib/company-settings"
import { useCompanySettings } from "./company-settings-context"
import type { JobRecord, StaffRecord } from "./types"

export type PaymentImportResult = {
  imported: number
  matchedFns?: number
  alreadyPaid: number
  unknownFn: number
  missingStaffOrRate: number
}

type PreviewRow = {
  rowNumber: number
  fn: string
  summary: string
  outcome: "Ready" | "Already paid" | "Unknown FN" | "Missing staff or rate"
}

function normalizeHeader(value: string) {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, "")
}

const FN_ALIASES = ["customerid", "customersitecode", "fnnumber", "fn", "filenumber", "jobreference"]

function findFnHeader(headers: string[]) {
  const map = new Map(headers.map((header) => [normalizeHeader(header), header]))
  for (const alias of FN_ALIASES) {
    const match = map.get(alias)
    if (match) return match
  }
  return ""
}

function cellText(value: unknown) {
  return String(value ?? "").trim()
}

function safeCsv(value: unknown) {
  const text = String(value ?? "")
  const safe = /^[=+@\-\t\r]/.test(text) ? `'${text}` : text
  return `"${safe.replaceAll('"', '""')}"`
}

function downloadTemplate() {
  const csv = ["CustomerID", "FN Number"].map((header) => safeCsv(header)).join(",")
  const url = URL.createObjectURL(new Blob([`\uFEFF${csv}\r\n`], { type: "text/csv;charset=utf-8" }))
  const link = document.createElement("a")
  link.href = url
  link.download = "ed-elektriks-payout-import-template.csv"
  link.click()
  URL.revokeObjectURL(url)
}

function classifyFn(fn: string, jobs: JobRecord[], staff: StaffRecord[]): PreviewRow["outcome"] {
  const job = jobs.find((entry) => entry.fn.trim().toLowerCase() === fn.toLowerCase())
  if (!job) return "Unknown FN"
  if (job.paymentStatus === "Paid") return "Already paid"
  const assignedIds = job.staffIds?.length
    ? job.staffIds
    : staff.filter((member) => job.staff.split(",").some((name) => name.trim().toLowerCase() === member.name.toLowerCase())).map((member) => member.id)
  if (!assignedIds.length) return "Missing staff or rate"
  const assigned = staff.filter((member) => assignedIds.includes(member.id))
  if (!assigned.some((member) => (member.payoutRateKobo ?? 0) > 0)) return "Missing staff or rate"
  return "Ready"
}

export function PaymentImportDialog({
  jobs,
  staff,
  onClose,
  onImport,
}: {
  jobs: JobRecord[]
  staff: StaffRecord[]
  onClose: () => void
  onImport: (input: { filename: string; fns: string[] }) => Promise<PaymentImportResult>
}) {
  const company = useCompanySettings()
  const inputRef = useRef<HTMLInputElement>(null)
  const [rows, setRows] = useState<PreviewRow[]>([])
  const [filename, setFilename] = useState("")
  const [error, setError] = useState("")
  const [isReading, setIsReading] = useState(false)
  const [isImporting, setIsImporting] = useState(false)
  const readyRows = rows.filter((row) => row.outcome === "Ready")

  async function readFile(file?: File) {
    if (!file) return
    setRows([])
    setError("")
    if (!/\.(xlsx|xls|csv)$/i.test(file.name)) {
      setError("Choose an .xlsx, .xls or .csv file.")
      return
    }
    if (file.size > 10 * 1024 * 1024) {
      setError("Files must be 10 MB or smaller.")
      return
    }
    setIsReading(true)
    setFilename(file.name)
    try {
      const workbook = XLSX.read(await file.arrayBuffer(), { type: "array", cellDates: true })
      const firstSheet = workbook.Sheets[workbook.SheetNames[0]]
      if (!firstSheet) throw new Error("The workbook does not contain a worksheet.")
      const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet, { defval: "", raw: false })
      if (!rawRows.length) throw new Error("The first worksheet is empty.")
      const fnHeader = findFnHeader(Object.keys(rawRows[0]))
      if (!fnHeader) throw new Error("No FN column found. Use CustomerID, Customer Site Code, FN Number, FN, File Number or Job Reference.")
      const seen = new Set<string>()
      const nextRows: PreviewRow[] = []
      rawRows.forEach((row, index) => {
        const fn = cellText(row[fnHeader]).toUpperCase()
        if (!fn || seen.has(fn.toLowerCase())) return
        seen.add(fn.toLowerCase())
        const outcome = classifyFn(fn, jobs, staff)
        const job = jobs.find((entry) => entry.fn.trim().toLowerCase() === fn.toLowerCase())
        nextRows.push({
          rowNumber: index + 2,
          fn,
          summary: outcome === "Ready"
            ? `${job?.customer || "Matched"} · ${formatMoney(((staff.find((member) => job?.staffIds?.includes(member.id) && (member.payoutRateKobo ?? 0) > 0)?.payoutRateKobo) ?? 0) / 100, company.currency)}`
            : outcome,
          outcome,
        })
      })
      if (!nextRows.length) throw new Error("No FN values were found in that column.")
      setRows(nextRows)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "This file could not be read.")
    } finally {
      setIsReading(false)
      if (inputRef.current) inputRef.current.value = ""
    }
  }

  async function applyImport() {
    const fns = readyRows.map((row) => row.fn)
    if (!fns.length) return
    setIsImporting(true)
    setError("")
    try {
      await onImport({ filename: filename || "payout-import.csv", fns })
      onClose()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Payments could not be imported.")
    } finally {
      setIsImporting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#101513]/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-5" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section role="dialog" aria-modal="true" aria-labelledby="payment-import-title" className="dialog-panel flex max-h-[calc(100dvh-24px)] w-full max-w-[860px] flex-col">
        <div className="flex items-start justify-between border-b border-[#EAEAE3] px-5 py-4 sm:px-6">
          <div>
            <p className="section-kicker">PAYMENTS</p>
            <h2 id="payment-import-title" className="mt-1 text-lg font-semibold tracking-[-0.035em] text-[#171C1B]">Import pending payouts</h2>
            <p className="mt-1 text-[11px] text-[#838A85]">Columns are matched by name. Only unpaid jobs that exist in this workspace are queued.</p>
          </div>
          <button type="button" onClick={onClose} className="icon-button" aria-label="Close dialog"><X size={17} /></button>
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 py-5 sm:px-6">
          {error ? <p role="alert" className="rounded-md border border-[#F2C9BC] bg-[#FFF4F0] px-3 py-2.5 text-xs text-[#A44323]">{error}</p> : null}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-xs font-semibold text-[#303733]">Upload a spreadsheet</h3>
              <p className="mt-1 text-[10px] text-[#858C87]">Looks for CustomerID, Customer Site Code or FN Number anywhere in the header row{filename ? ` · ${filename}` : ""}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="button-secondary" onClick={downloadTemplate}><Download size={14} /> Download template</button>
              <input ref={inputRef} className="sr-only" type="file" accept=".xlsx,.xls,.csv" aria-label="Choose payment spreadsheet" onChange={(event) => { void readFile(event.currentTarget.files?.[0]) }} />
              <button type="button" className="button-primary" onClick={() => inputRef.current?.click()} disabled={isReading}>
                <Upload size={14} />{isReading ? "Reading file…" : "Choose file"}
              </button>
            </div>
          </div>
          {rows.length > 0 && (
            <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-md border border-[#EDEDE7] p-3"><p className="text-[10px] text-[#737A75]">Ready to queue</p><p className="mt-1 text-lg font-semibold text-[#3F7550]">{readyRows.length}</p></div>
                <div className="rounded-md border border-[#E2B13A] bg-[#FFF4D4] p-3"><p className="text-[10px] font-semibold uppercase tracking-wide text-[#8A5A00]">Already paid</p><p className="mt-1 text-lg font-semibold text-[#3D2A00]">{rows.filter((row) => row.outcome === "Already paid").length}</p></div>
                <div className="rounded-md border border-[#EDEDE7] p-3"><p className="text-[10px] text-[#737A75]">Unknown FN</p><p className="mt-1 text-lg font-semibold text-[#A44323]">{rows.filter((row) => row.outcome === "Unknown FN").length}</p></div>
                <div className="rounded-md border border-[#EDEDE7] p-3"><p className="text-[10px] text-[#737A75]">Missing staff/rate</p><p className="mt-1 text-lg font-semibold text-[#A44323]">{rows.filter((row) => row.outcome === "Missing staff or rate").length}</p></div>
              </div>
              <div className="overflow-x-auto rounded-md border border-[#EDEDE7]">
                <table className="data-table min-w-[640px]">
                  <thead>
                    <tr>
                      <th>Row</th>
                      <th>FN</th>
                      <th>Review</th>
                      <th>Details</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr key={row.fn} className={row.outcome === "Already paid" ? "bg-[#FFF6DC]" : undefined}>
                        <td>{row.rowNumber}</td>
                        <td className="font-semibold text-[#252C28]">{row.fn}</td>
                        <td>
                          {row.outcome === "Ready"
                            ? <span className="import-outcome import-outcome-ready"><Check size={12} /> Ready</span>
                            : row.outcome === "Already paid"
                              ? <span className="import-outcome import-outcome-paid"><AlertTriangle size={12} /> Already paid</span>
                              : <span className="import-outcome import-outcome-invalid"><AlertTriangle size={12} /> {row.outcome}</span>}
                        </td>
                        <td className={row.outcome === "Already paid" ? "font-medium text-[#8A5A00]" : undefined}>{row.summary}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
        <div className="flex flex-col gap-2 border-t border-[#EAEAE3] px-5 py-4 sm:flex-row sm:items-center sm:justify-end sm:px-6">
          <button type="button" className="button-secondary" onClick={onClose}>Cancel</button>
          <button type="button" className="button-primary" disabled={!readyRows.length || isImporting} onClick={() => { void applyImport() }}>
            {isImporting ? "Importing…" : `Queue ${readyRows.length} unpaid FN${readyRows.length === 1 ? "" : "s"}`}
          </button>
        </div>
      </section>
    </div>
  )
}
