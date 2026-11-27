"use client"

import { useRef, useState } from "react"
import { AlertTriangle, Check, Download, Upload, X } from "lucide-react"
import * as XLSX from "xlsx"
import { displayFn, findJobByFn } from "@/lib/job-fn"
import { downloadThemedTemplate } from "@/lib/xlsx-template"
import { companyTemplateFilename, formatMoney } from "@/lib/company-settings"
import { useCompanySettings } from "./company-settings-context"
import type { JobRecord, StaffRecord } from "./types"

export type ClientShareTranche = "80" | "20"

export type PaymentImportResult = {
  imported: number
  matchedFns?: number
  alreadyPaid: number
  unknownFn: number
  missingStaffOrRate: number
  clientEighty?: number
  clientRemainder?: number
  clientSkipped?: number
}

type PreviewRow = {
  rowNumber: number
  fn: string
  summary: string
  outcome: "Ready" | "Already paid" | "Unknown FN" | "Missing staff or rate"
  currentShare: "Not recorded" | "80%" | "100%" | ""
  share: ClientShareTranche | ""
  shareWarning: string
}

function normalizeHeader(value: string) {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, "")
}

const FN_ALIASES = ["fnnumber", "fn", "filenumber", "jobreference", "customersitecode", "customerid"]
const SHARE_ALIASES = ["share", "percent", "percentage", "tranche", "clientshare", "80100", "balance"]

function findHeader(headers: string[], aliases: string[]) {
  const map = new Map(headers.map((header) => [normalizeHeader(header), header]))
  for (const alias of aliases) {
    const match = map.get(alias)
    if (match) return match
  }
  return ""
}

function cellText(value: unknown) {
  return String(value ?? "").trim()
}

function parseShare(value: string): ClientShareTranche | "" {
  const normalized = value.trim().toLowerCase().replace(/\s+/g, "")
  if (["80", "80%", "first", "firstpayment"].includes(normalized)) return "80"
  if (["20", "20%", "remainder", "balance", "remaining"].includes(normalized)) return "20"
  return ""
}

function rowsFromSheet(sheet: XLSX.WorkSheet) {
  const matrix = XLSX.utils.sheet_to_json<(string | number)[]>(sheet, { header: 1, defval: "", raw: false }) as unknown[][]
  const headerIndex = matrix.findIndex((row) =>
    (row ?? []).some((cell) => FN_ALIASES.includes(normalizeHeader(String(cell ?? "")))),
  )
  if (headerIndex < 0) return { headers: [] as string[], records: [] as Record<string, unknown>[], headerIndex: 0 }
  const headers = (matrix[headerIndex] ?? []).map((cell, index) => String(cell ?? "").trim() || `Column${index + 1}`)
  const records = matrix.slice(headerIndex + 1).map((line) => {
    const record: Record<string, unknown> = {}
    headers.forEach((header, index) => {
      record[header] = (line ?? [])[index] ?? ""
    })
    return record
  })
  return { headers, records, headerIndex }
}

function pickFnHeader(headers: string[], records: Record<string, unknown>[], jobs: JobRecord[]) {
  const candidates = [...new Set(FN_ALIASES.map((alias) => findHeader(headers, [alias])).filter(Boolean))]
  if (!candidates.length) return ""
  let best = candidates[0]
  let bestScore = -1
  for (const header of candidates) {
    let matches = 0
    for (const row of records.slice(0, 50)) {
      if (findJobByFn(jobs, cellText(row[header]))) matches += 1
    }
    const score = matches + (/fn/.test(normalizeHeader(header)) ? 0.5 : 0)
    if (score > bestScore) {
      best = header
      bestScore = score
    }
  }
  return best
}

function classifyFn(fn: string, jobs: JobRecord[], staff: StaffRecord[]): PreviewRow["outcome"] {
  const job = findJobByFn(jobs, fn)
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

function currentShareLabel(share: JobRecord["clientPaymentShare"] | undefined) {
  if (share === "80%") return "80%"
  if (share === "100%") return "Complete (100%)"
  return "Not recorded"
}

const SKIP_SHARE_WARNINGS = new Set(["Client payment complete", "Already 80% recorded", "No 80% recorded yet"])

function shareWarning(job: JobRecord | undefined, share: ClientShareTranche | ""): string {
  if (!share || !job) return ""
  const current = job.clientPaymentShare ?? "Not recorded"
  if (current === "100%") return "Client payment complete"
  if (share === "80" && current === "80%") return "Already 80% recorded"
  if (share === "20" && current === "80%") return "Will record remaining 20%"
  if (share === "20" && current !== "80%") return "No 80% recorded yet"
  return ""
}

function shareWouldApply(row: PreviewRow) {
  return Boolean(row.share) && !SKIP_SHARE_WARNINGS.has(row.shareWarning)
}

export function PaymentImportDialog({
  jobs,
  staff,
  companyName,
  onClose,
  onImport,
}: {
  jobs: JobRecord[]
  staff: StaffRecord[]
  companyName: string
  onClose: () => void
  onImport: (input: { filename: string; fns: string[]; clientShareByFn: Record<string, ClientShareTranche> }) => Promise<PaymentImportResult>
}) {
  const company = useCompanySettings()
  const inputRef = useRef<HTMLInputElement>(null)
  const [rows, setRows] = useState<PreviewRow[]>([])
  const [filename, setFilename] = useState("")
  const [error, setError] = useState("")
  const [isReading, setIsReading] = useState(false)
  const [isImporting, setIsImporting] = useState(false)
  const knownRows = rows.filter((row) => row.outcome !== "Unknown FN")
  const readyRows = rows.filter((row) => row.outcome === "Ready")
  const needsShare = knownRows.filter((row) => row.currentShare !== "100%")
  const missingShare = needsShare.some((row) => !row.share)
  const importableRows = knownRows.filter((row) => (row.outcome === "Ready" && Boolean(row.share)) || shareWouldApply(row))

  function setRowShare(fn: string, share: ClientShareTranche | "") {
    setRows((current) =>
      current.map((row) => {
        if (row.fn !== fn) return row
        const job = findJobByFn(jobs, row.fn)
        return { ...row, share, shareWarning: shareWarning(job, share) }
      }),
    )
  }

  function setAllShares(share: ClientShareTranche) {
    setRows((current) =>
      current.map((row) => {
        if (row.outcome === "Unknown FN") return row
        const job = findJobByFn(jobs, row.fn)
        return { ...row, share, shareWarning: shareWarning(job, share) }
      }),
    )
  }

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
      const parsed = rowsFromSheet(firstSheet)
      if (!parsed.headers.length) throw new Error("No FN column found. Use CustomerID, Customer Site Code, FN Number, FN, File Number or Job Reference.")
      const fnHeader = pickFnHeader(parsed.headers, parsed.records, jobs)
      if (!fnHeader) throw new Error("No FN column found. Use CustomerID, Customer Site Code, FN Number, FN, File Number or Job Reference.")
      const shareHeader = findHeader(parsed.headers, SHARE_ALIASES)
      const seen = new Set<string>()
      const nextRows: PreviewRow[] = []
      parsed.records.forEach((row, index) => {
        const rawFn = cellText(row[fnHeader])
        const job = findJobByFn(jobs, rawFn)
        const fn = job?.fn || displayFn(rawFn)
        if (!fn || seen.has(fn.toLowerCase())) return
        seen.add(fn.toLowerCase())
        const outcome = classifyFn(fn, jobs, staff)
        const share = shareHeader ? parseShare(cellText(row[shareHeader])) : ""
        nextRows.push({
          rowNumber: parsed.headerIndex + index + 2,
          fn,
          summary: outcome === "Ready"
            ? `${job?.customer || "Matched"} · ${formatMoney(((staff.find((member) => job?.staffIds?.includes(member.id) && (member.payoutRateKobo ?? 0) > 0)?.payoutRateKobo) ?? 0) / 100, company.currency)}`
            : outcome,
          outcome,
          currentShare: job ? (job.clientPaymentShare ?? "Not recorded") : "",
          share,
          shareWarning: shareWarning(job, share),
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
    const fns = importableRows.map((row) => row.fn)
    if (!fns.length || missingShare) return
    const clientShareByFn = Object.fromEntries(
      importableRows.filter((row) => shareWouldApply(row)).map((row) => [row.fn, row.share as ClientShareTranche]),
    )
    setIsImporting(true)
    setError("")
    try {
      await onImport({ filename: filename || "payout-import.csv", fns, clientShareByFn })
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
            <p className="mt-1 text-[11px] text-[#838A85]">Choose 80% or 20% remainder per FN. Staff payouts still use the rate on each profile.</p>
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
              <button type="button" className="button-secondary" onClick={() => void downloadThemedTemplate(companyTemplateFilename(companyName, "payout-import"), "Payouts", ["CustomerID", "FN Number", "Share"], ["FN123456", "FN123456", "80"])}><Download size={14} /> Download template</button>
              <input ref={inputRef} className="sr-only" type="file" accept=".xlsx,.xls,.csv" aria-label="Choose payment spreadsheet" onChange={(event) => { void readFile(event.currentTarget.files?.[0]) }} />
              <button type="button" className="button-primary" onClick={() => inputRef.current?.click()} disabled={isReading}>
                <Upload size={14} />{isReading ? "Reading file…" : "Choose file"}
              </button>
            </div>
          </div>
          {rows.length > 0 && (
            <>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="button-secondary" onClick={() => setAllShares("80")}>Set all to 80%</button>
                <button type="button" className="button-secondary" onClick={() => setAllShares("20")}>Set all to 20% remainder</button>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-md border border-[#EDEDE7] p-3"><p className="text-[10px] text-[#737A75]">Ready to queue</p><p className="mt-1 text-lg font-semibold text-[#3F7550]">{readyRows.length}</p></div>
                <div className="rounded-md border border-[#E2B13A] bg-[#FFF4D4] p-3"><p className="text-[10px] font-semibold uppercase tracking-wide text-[#8A5A00]">Already paid</p><p className="mt-1 text-lg font-semibold text-[#3D2A00]">{rows.filter((row) => row.outcome === "Already paid").length}</p></div>
                <div className="rounded-md border border-[#EDEDE7] p-3"><p className="text-[10px] text-[#737A75]">Unknown FN</p><p className="mt-1 text-lg font-semibold text-[#A44323]">{rows.filter((row) => row.outcome === "Unknown FN").length}</p></div>
                <div className="rounded-md border border-[#EDEDE7] p-3"><p className="text-[10px] text-[#737A75]">Missing staff/rate</p><p className="mt-1 text-lg font-semibold text-[#A44323]">{rows.filter((row) => row.outcome === "Missing staff or rate").length}</p></div>
              </div>
              <div className="overflow-x-auto rounded-md border border-[#EDEDE7]">
                <table className="data-table min-w-[860px]">
                  <thead>
                    <tr>
                      <th>Row</th>
                      <th>FN</th>
                      <th>Review</th>
                      <th>Current</th>
                      <th>Client tranche</th>
                      <th>Details</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr key={row.fn} className={row.outcome === "Already paid" || (row.shareWarning && row.shareWarning !== "Will record remaining 20%") ? "bg-[#FFF6DC]" : undefined}>
                        <td>{row.rowNumber}</td>
                        <td className="font-semibold text-[#252C28]">{row.fn}</td>
                        <td>
                          {row.outcome === "Ready"
                            ? <span className="import-outcome import-outcome-ready"><Check size={12} /> Ready</span>
                            : row.outcome === "Already paid"
                              ? <span className="import-outcome import-outcome-paid"><AlertTriangle size={12} /> Already paid</span>
                              : <span className="import-outcome import-outcome-invalid"><AlertTriangle size={12} /> {row.outcome}</span>}
                        </td>
                        <td>
                          {row.outcome === "Unknown FN"
                            ? <span className="text-[11px] text-[#8A908C]">—</span>
                            : <span className="status-badge">{currentShareLabel(row.currentShare || undefined)}</span>}
                        </td>
                        <td>
                          {row.outcome === "Unknown FN" ? <span className="text-[11px] text-[#8A908C]">—</span> : (
                            <label className="sr-only" htmlFor={`share-${row.fn}`}>Client tranche for {row.fn}</label>
                          )}
                          {row.outcome !== "Unknown FN" && (
                            <select id={`share-${row.fn}`} className="status-select" value={row.share} onChange={(event) => setRowShare(row.fn, event.target.value as ClientShareTranche | "")}>
                              <option value="">Select</option>
                              <option value="80">80% first</option>
                              <option value="20">20% remainder</option>
                            </select>
                          )}
                          {row.shareWarning ? <p className={`mt-1 text-[10px] font-medium ${row.shareWarning === "Will record remaining 20%" ? "text-[#3F7550]" : "text-[#8A5A00]"}`}>{row.shareWarning}</p> : null}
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
        <div className="flex flex-col gap-2 border-t border-[#EAEAE3] px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p className="text-[10px] text-[#838A85]">{importableRows.length === 0 && rows.length > 0 ? (knownRows.length ? "Nothing to import. These jobs are already paid and client payment is complete." : "Nothing to import. None of these FNs match a job.") : missingShare ? "Set 80% or 20% remainder on every FN that still needs a client tranche." : "Already-paid installer jobs can still record the 20% remainder."}</p>
          <div className="flex gap-2">
            <button type="button" className="button-secondary" onClick={onClose}>Cancel</button>
            <button type="button" className="button-primary" disabled={!importableRows.length || missingShare || isImporting} onClick={() => { void applyImport() }}>
              {isImporting ? "Importing…" : `Import ${importableRows.length} FN${importableRows.length === 1 ? "" : "s"}`}
            </button>
          </div>
        </div>
      </section>
    </div>
  )
}
