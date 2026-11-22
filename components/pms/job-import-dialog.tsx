"use client"

import { useRef, useState } from "react"
import { Download, Upload, X } from "lucide-react"
import * as XLSX from "xlsx"
import { companyTemplateFilename } from "@/lib/company-settings"
import { downloadThemedTemplate } from "@/lib/xlsx-template"
import type { JobRecord, JobStatus, StaffRecord } from "./types"

export type JobImportResult = {
  created: number
  skippedExisting: number
  invalid: number
  skips: { fn: string; reason: string }[]
}

type PaymentStatusValue = JobRecord["paymentStatus"]

type PreviewRow = {
  rowNumber: number
  fn: string
  customer: string
  status?: JobStatus
  paymentStatus: PaymentStatusValue
  installer: string
  location: string
  outcome: "Ready" | "Already exists" | "Invalid"
  reason: string
}

const JOB_STATUSES = new Set<string>(["Pending", "Assigned", "In Progress", "Completed", "On Hold", "Cancelled"])
const PAYMENT_STATUSES = new Set<string>(["Not recorded", "Unpaid", "Partially Paid", "Paid"])

function normalizeHeader(value: string) {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, "")
}

function getCell(row: Record<string, unknown>, ...names: string[]) {
  const keys = new Map(Object.keys(row).map((key) => [normalizeHeader(key), row[key]]))
  for (const name of names) {
    const value = keys.get(normalizeHeader(name))
    if (value !== undefined && value !== null && String(value).trim() !== "") return String(value).trim()
  }
  return ""
}

export function JobImportDialog({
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
  onImport: (input: {
    filename: string
    rows: { fn: string; customer: string; status?: JobStatus; paymentStatus?: PaymentStatusValue; installer?: string; location?: string }[]
  }) => Promise<JobImportResult>
}) {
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
    setIsReading(true)
    setFilename(file.name)
    try {
      const workbook = XLSX.read(await file.arrayBuffer(), { type: "array", raw: false })
      const firstSheet = workbook.Sheets[workbook.SheetNames[0]]
      if (!firstSheet) throw new Error("The workbook does not contain a worksheet.")
      const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet, { defval: "" })
      if (!rawRows.length) throw new Error("The first worksheet is empty.")
      const seen = new Set<string>()
      const existing = new Set(jobs.map((job) => job.fn.trim().toLowerCase()))
      const staffNames = staff.map((member) => member.name.trim().toLowerCase())
      setRows(
        rawRows.map((row, index) => {
          const fn = getCell(row, "FN", "FN Number", "Customer ID", "CustomerID", "Customer Site Code", "File Number", "Job Reference")
          const customer = getCell(row, "Customer name", "Customer Name", "Customer")
          const statusRaw = getCell(row, "Job status", "Job Status", "Status")
          const paymentRaw = getCell(row, "Payment status", "Payment Status")
          const installer = getCell(row, "Installer", "Project team", "Project Team", "Assigned Staff")
          const location = getCell(row, "Cluster", "Location")
          const reasons: string[] = []
          if (!fn) reasons.push("Missing FN")
          if (!customer) reasons.push("Missing customer name")
          const status = statusRaw && JOB_STATUSES.has(statusRaw) ? (statusRaw as JobStatus) : undefined
          if (statusRaw && !status) reasons.push(`Invalid job status: ${statusRaw}`)
          const paymentStatus = paymentRaw
            ? PAYMENT_STATUSES.has(paymentRaw)
              ? (paymentRaw as PaymentStatusValue)
              : undefined
            : "Not recorded"
          if (paymentRaw && !paymentStatus) reasons.push(`Invalid payment status: ${paymentRaw}`)
          const names = installer.split(/[;,]/).map((name) => name.trim()).filter(Boolean)
          const unknown = names.filter((name) => !staffNames.includes(name.toLowerCase()))
          if (unknown.length) reasons.push(`Unknown installer: ${unknown.join(", ")}`)
          const key = fn.trim().toLowerCase()
          if (fn && seen.has(key)) reasons.push("Duplicate FN in this file")
          if (fn) seen.add(key)
          let outcome: PreviewRow["outcome"] = "Ready"
          if (reasons.length) outcome = "Invalid"
          else if (existing.has(key)) outcome = "Already exists"
          return {
            rowNumber: index + 2,
            fn: fn || "—",
            customer: customer || "—",
            status,
            paymentStatus: paymentStatus ?? "Not recorded",
            installer,
            location,
            outcome,
            reason: outcome === "Already exists" ? "FN already exists" : reasons.join("; "),
          }
        }),
      )
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "This file could not be read.")
    } finally {
      setIsReading(false)
      if (inputRef.current) inputRef.current.value = ""
    }
  }

  async function importReady() {
    if (!readyRows.length) return
    setIsImporting(true)
    setError("")
    try {
      await onImport({
        filename: filename || "jobs.xlsx",
        rows: readyRows.map((row) => ({
          fn: row.fn,
          customer: row.customer,
          status: row.status,
          paymentStatus: row.paymentStatus,
          installer: row.installer || undefined,
          location: row.location || undefined,
        })),
      })
      onClose()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Jobs could not be imported.")
    } finally {
      setIsImporting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#101513]/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-5" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section role="dialog" aria-modal="true" aria-labelledby="job-import-title" className="dialog-panel flex max-h-[calc(100dvh-24px)] w-full max-w-[860px] flex-col">
        <div className="flex items-start justify-between border-b border-[#EAEAE3] px-5 py-4 sm:px-6">
          <div>
            <p className="section-kicker">INSTALLATION JOBS</p>
            <h2 id="job-import-title" className="mt-1 text-lg font-semibold tracking-[-0.035em] text-[#171C1B]">Import jobs</h2>
            <p className="mt-1 text-[11px] text-[#838A85]">Match FN / FN Number / Customer ID. Installer or project team must match a staff name. Existing FNs are skipped.</p>
          </div>
          <button type="button" onClick={onClose} className="icon-button" aria-label="Close dialog"><X size={17} /></button>
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 py-5 sm:px-6">
          {error ? <p role="alert" className="rounded-md border border-[#F2C9BC] bg-[#FFF4F0] px-3 py-2.5 text-xs text-[#A44323]">{error}</p> : null}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-xs font-semibold text-[#303733]">Upload a spreadsheet</h3>
              <p className="mt-1 text-[10px] text-[#858C87]">{filename || "xlsx, xls or csv"}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="button-secondary" onClick={() => void downloadThemedTemplate(companyTemplateFilename(companyName, "job-import"), "Jobs", ["FN", "Customer name", "Job status", "Payment status", "Installer", "Cluster"], ["FN123456", "Ada Okonkwo", "Assigned", "Not recorded", "Tunde Adeyemi", "Festac"])}><Download size={14} /> Download template</button>
              <input ref={inputRef} className="sr-only" type="file" accept=".xlsx,.xls,.csv" aria-label="Choose job spreadsheet" onChange={(event) => { void readFile(event.currentTarget.files?.[0]) }} />
              <button type="button" className="button-primary" onClick={() => inputRef.current?.click()} disabled={isReading}>
                <Upload size={14} />{isReading ? "Reading file…" : "Choose file"}
              </button>
            </div>
          </div>
          {rows.length > 0 && (
            <>
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-md border border-[#EDEDE7] p-3"><p className="text-[10px] text-[#737A75]">Ready</p><p className="mt-1 text-lg font-semibold text-[#3F7550]">{readyRows.length}</p></div>
                <div className="rounded-md border border-[#EDEDE7] p-3"><p className="text-[10px] text-[#737A75]">Already exists</p><p className="mt-1 text-lg font-semibold text-[#303733]">{rows.filter((row) => row.outcome === "Already exists").length}</p></div>
                <div className="rounded-md border border-[#EDEDE7] p-3"><p className="text-[10px] text-[#737A75]">Invalid</p><p className="mt-1 text-lg font-semibold text-[#A44323]">{rows.filter((row) => row.outcome === "Invalid").length}</p></div>
              </div>
              <div className="overflow-x-auto rounded-md border border-[#EDEDE7]">
                <table className="data-table min-w-[640px]">
                  <thead>
                    <tr>
                      <th>Row</th>
                      <th>FN</th>
                      <th>Customer</th>
                      <th>Payment</th>
                      <th>Review</th>
                      <th>Details</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr key={`${row.rowNumber}-${row.fn}`}>
                        <td>{row.rowNumber}</td>
                        <td>{row.fn}</td>
                        <td>{row.customer}</td>
                        <td>{row.paymentStatus}</td>
                        <td>{row.outcome}</td>
                        <td className="text-[11px] text-[#737A75]">{row.reason || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
        <div className="flex justify-end gap-2 border-t border-[#EAEAE3] px-5 py-4 sm:px-6">
          <button type="button" className="button-secondary" onClick={onClose}>Cancel</button>
          <button type="button" className="button-primary" disabled={!readyRows.length || isImporting} onClick={() => void importReady()}>{isImporting ? "Importing…" : `Import ${readyRows.length} job${readyRows.length === 1 ? "" : "s"}`}</button>
        </div>
      </section>
    </div>
  )
}
