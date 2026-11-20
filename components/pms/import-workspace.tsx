"use client"

import { useRef, useState } from "react"
import { formatMoney } from "@/lib/company-settings"
import { useCompanySettings } from "./company-settings-context"
import { useToast } from "./app-toast"
import { AlertTriangle, Check, Download, FileSpreadsheet, Info, Upload, X } from "lucide-react"
import * as XLSX from "xlsx"
import type { JobRecord, StaffRecord } from "./types"
import type { SessionRecord } from "./create-record-dialog"

type ImportKind = "jobs" | "payments"
type ImportRow = {
  rowNumber: number
  fn: string
  summary: string
  recipient?: string
  outcome: "Ready to review" | "Matched existing FN" | "Invalid"
  issues: string[]
}

const jobStatuses = new Set(["Pending", "Assigned", "In Progress", "Completed", "On Hold", "Cancelled"])
const paymentStatuses = new Set(["Unpaid", "Partially Paid", "Paid"])
const statusTone: Record<ImportRow["outcome"], string> = {
  "Ready to review": "ready",
  "Matched existing FN": "matched",
  Invalid: "invalid",
}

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

function parseDate(value: unknown) {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value.toISOString().slice(0, 10)
  const text = String(value ?? "").trim()
  if (!text) return ""
  const iso = text.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/)
  if (iso) return `${iso[1]}-${iso[2].padStart(2, "0")}-${iso[3].padStart(2, "0")}`
  const parsed = new Date(text)
  return Number.isNaN(parsed.getTime()) ? "" : parsed.toISOString().slice(0, 10)
}

function parseAmount(value: string) {
  const amount = Number(value.replace(/[₦,\s]/g, ""))
  return Number.isFinite(amount) && amount > 0 ? amount : null
}

function safeCsv(value: unknown) {
  const text = String(value ?? "")
  const safe = /^[=+@\-\t\r]/.test(text) ? `'${text}` : text
  return `"${safe.replaceAll('"', '""')}"`
}

function downloadCsv(filename: string, headers: string[], rows: unknown[][]) {
  const csv = [headers, ...rows].map((row) => row.map(safeCsv).join(",")).join("\r\n")
  const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" }))
  const link = document.createElement("a")
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

function templateFor(kind: ImportKind, currency: string) {
  if (kind === "jobs") {
    downloadCsv("ed-elektriks-job-import-template.csv", ["FN", "Customer Name", "Customer Phone", "Location", "Installation Type", "Assigned Staff", "Scheduled Date", "Job Status", "Payment Status", `Payment Amount (${currency})`], [])
    return
  }
  downloadCsv("ed-elektriks-payment-import-template.csv", ["FN", "Customer Name", "Paid to Staff", "Payment Date", `Amount (${currency})`, "Payment Reference", "Payment Source", "Payment Status"], [])
}

function buildPreview(kind: ImportKind, rawRows: Record<string, unknown>[], jobs: JobRecord[], staff: StaffRecord[], payments: SessionRecord[], currency: string): ImportRow[] {
  const seenFns = new Set<string>()
  const seenPaymentRefs = new Set(payments.map((payment) => payment.secondary.trim().toLowerCase()).filter(Boolean))
  const stagedPaymentTotals = new Map<string, number>()
  return rawRows.map((row, index) => {
    const fn = getCell(row, "FN", "File Number", "Job Reference", "CustomerID", "Customer Site Code").toUpperCase()
    const issues: string[] = []
    const existingJob = jobs.some((job) => job.fn.trim().toLowerCase() === fn.toLowerCase())
    const duplicateInFile = kind === "jobs" && Boolean(fn && seenFns.has(fn.toLowerCase()))
    if (kind === "jobs" && fn) seenFns.add(fn.toLowerCase())
    if (!fn) issues.push("Missing FN")
    if (duplicateInFile) issues.push("Duplicate FN in this file")

    if (kind === "jobs") {
      const customer = getCell(row, "Customer Name", "Customer")
      const staffNames = getCell(row, "Assigned Staff", "Installer", "Staff").split(/[;,]/).map((name) => name.trim()).filter(Boolean)
      const unknownStaff = staffNames.filter((name) => !staff.some((member) => member.name.toLowerCase() === name.toLowerCase()))
      const scheduledDateRaw = getCell(row, "Scheduled Date")
      const scheduledDate = parseDate(scheduledDateRaw)
      const status = getCell(row, "Job Status", "Status")
      const paymentStatus = getCell(row, "Payment Status")
      const amount = getCell(row, `Payment Amount (${currency})`, "Payment Amount (NGN)", "Payment Amount", "Amount")
      if (!customer) issues.push("Missing customer name")
      if (staffNames.length && unknownStaff.length) issues.push(`Unknown staff: ${unknownStaff.join(", ")}`)
      if (scheduledDateRaw && !scheduledDate) issues.push("Invalid scheduled date")
      if (status && !jobStatuses.has(status)) issues.push(`Invalid job status: ${status}`)
      if (paymentStatus && paymentStatus !== "Not recorded" && !paymentStatuses.has(paymentStatus)) issues.push(`Invalid payment status: ${paymentStatus}`)
      if (amount && parseAmount(amount) === null) issues.push("Payment amount must be greater than zero")
      return {
        rowNumber: index + 2,
        fn: fn || "—",
        summary: customer || "Customer missing",
        outcome: issues.length ? "Invalid" : existingJob ? "Matched existing FN" : "Ready to review",
        issues: existingJob && !issues.length ? ["This FN already exists. Review manually; no record will be overwritten."] : issues,
      }
    }

    const amount = parseAmount(getCell(row, `Amount (${currency})`, "Amount (NGN)", "Amount", "Payment Amount"))
    const paymentDate = parseDate(row[Object.keys(row).find((key) => normalizeHeader(key) === "paymentdate") ?? ""] ?? getCell(row, "Payment Date", "Date"))
    const reference = getCell(row, "Payment Reference", "Reference")
    const paymentStatus = getCell(row, "Payment Status", "Status")
    const staffName = getCell(row, "Paid to Staff", "Paid to Installer", "Installer", "Staff")
    const matchedJob = jobs.find((job) => job.fn.trim().toLowerCase() === fn.toLowerCase())
    const matchedStaff = staff.find((member) => member.name.toLowerCase() === staffName.toLowerCase())
    if (fn && !matchedJob) issues.push("Unknown job FN")
    if (amount === null) issues.push("Payment amount must be greater than zero")
    if (!paymentDate) issues.push("Missing or invalid payment date")
    if (!staffName) issues.push("Missing paid-to staff")
    else if (!matchedStaff) issues.push(`Unknown staff: ${staffName}`)
    else if (matchedJob && !matchedJob.staffIds?.includes(matchedStaff.id) && !matchedJob.staff.split(",").some((name) => name.trim().toLowerCase() === matchedStaff.name.toLowerCase())) issues.push("Staff member is not assigned to this job")
    if (paymentStatus && !paymentStatuses.has(paymentStatus)) issues.push(`Invalid payment status: ${paymentStatus}`)
    if (reference && seenPaymentRefs.has(reference.toLowerCase())) issues.push("Duplicate payment reference")
    if (reference) seenPaymentRefs.add(reference.toLowerCase())
    const normalizedFn = fn.toLowerCase()
    const alreadyPaidKobo = payments.filter((payment) => payment.primary.trim().toLowerCase() === normalizedFn).reduce((sum, payment) => sum + (payment.amountKobo ?? 0), 0)
    const stagedPaidKobo = stagedPaymentTotals.get(normalizedFn) ?? 0
    const amountKobo = amount === null ? null : Math.round(amount * 100)
    if (matchedJob?.paymentAmountKobo != null && amountKobo !== null && alreadyPaidKobo + stagedPaidKobo + amountKobo > matchedJob.paymentAmountKobo) issues.push("Payment exceeds the remaining job amount")
    if (matchedJob && amountKobo !== null && issues.length === 0) stagedPaymentTotals.set(normalizedFn, stagedPaidKobo + amountKobo)
    const existingPayment = Boolean(matchedJob && payments.some((payment) => payment.primary.trim().toLowerCase() === normalizedFn))
    return {
      rowNumber: index + 2,
      fn: fn || "—",
      summary: amount === null ? "Invalid amount" : formatMoney(amount, currency),
      recipient: staffName || "Missing staff",
      outcome: issues.length ? "Invalid" : existingPayment ? "Matched existing FN" : "Ready to review",
      issues: existingPayment && !issues.length ? ["This FN has payment history. Import must be reviewed without replacing existing records."] : issues,
    }
  })
}

export function ImportWorkspace({ jobs, staff, payments }: { jobs: JobRecord[]; staff: StaffRecord[]; payments: SessionRecord[] }) {
  const company = useCompanySettings()
  const { success } = useToast()
  const inputRef = useRef<HTMLInputElement>(null)
  const [kind, setKind] = useState<ImportKind>("jobs")
  const [rows, setRows] = useState<ImportRow[]>([])
  const [filename, setFilename] = useState("")
  const [error, setError] = useState("")
  const [isReading, setIsReading] = useState(false)

  async function readFile(file?: File) {
    if (!file) return
    setRows([])
    setError("")
    if (!/\.(xlsx|xls|csv)$/i.test(file.name)) {
      setError("Choose an .xlsx, .xls or .csv file.")
      return
    }
    if (file.size > 10 * 1024 * 1024) {
      setError("Files must be 10 MB or smaller in this preview.")
      return
    }
    setIsReading(true)
    setFilename(file.name)
    try {
      const workbook = XLSX.read(await file.arrayBuffer(), { type: "array", cellDates: true })
      const firstSheet = workbook.Sheets[workbook.SheetNames[0]]
      if (!firstSheet) throw new Error("The workbook does not contain a worksheet.")
      const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet, { defval: "", raw: false, dateNF: "yyyy-mm-dd" })
      if (!rawRows.length) throw new Error("The first worksheet is empty.")
      const headers = Object.keys(rawRows[0]).map(normalizeHeader)
      const hasAny = (...names: string[]) => names.some((name) => headers.includes(normalizeHeader(name)))
      const missing = kind === "jobs"
        ? [...(!hasAny("FN", "File Number", "Job Reference", "CustomerID", "Customer Site Code") ? ["FN"] : []), ...(!hasAny("Customer Name", "Customer") ? ["Customer Name"] : [])]
        : [...(!hasAny("FN", "File Number", "Job Reference", "CustomerID", "Customer Site Code") ? ["FN"] : []), ...(!hasAny(`Amount (${company.currency})`, "Amount (NGN)", "Amount", "Payment Amount") ? [`Amount (${company.currency})`] : []), ...(!hasAny("Payment Date", "Date") ? ["Payment Date"] : []), ...(!hasAny("Paid to Staff", "Paid to Installer", "Installer", "Staff") ? ["Paid to Staff"] : [])]
      if (missing.length) throw new Error(`Missing required columns: ${missing.join(", ")}.`)
      const nextRows = buildPreview(kind, rawRows, jobs, staff, payments, company.currency)
      setRows(nextRows)
      success("Spreadsheet preview ready")
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "This file could not be read.")
    } finally {
      setIsReading(false)
      if (inputRef.current) inputRef.current.value = ""
    }
  }

  const validCount = rows.filter((row) => row.outcome === "Ready to review").length
  const matchedCount = rows.filter((row) => row.outcome === "Matched existing FN").length
  const invalidCount = rows.filter((row) => row.outcome === "Invalid").length
  const errorRows = rows.filter((row) => row.issues.length > 0)

  function downloadErrors() {
    const exportRows = errorRows.map((row) => kind === "payments"
      ? [row.rowNumber, row.fn, row.summary, row.recipient ?? "", row.outcome, row.issues.join("; ")]
      : [row.rowNumber, row.fn, row.summary, row.outcome, row.issues.join("; ")])
    const headers = kind === "payments"
      ? ["Source row", "FN", `Amount (${company.currency})`, "Paid to staff", "Outcome", "Issues"]
      : ["Source row", "FN", "Summary", "Outcome", "Issues"]
    downloadCsv(`${kind}-import-review.csv`, headers, exportRows)
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="section-kicker">DATA MANAGEMENT</p>
          <h2 className="mt-2 text-[27px] font-semibold tracking-[-0.055em] text-[#171C1B] sm:text-[31px]">Import Centre</h2>
          <p className="mt-1.5 text-sm text-[#737A75]">Validate job and payment spreadsheets before connecting a data store.</p>
        </div>
        <button type="button" onClick={() => templateFor(kind, company.currency)} className="button-secondary self-start sm:self-auto"><Download size={14} /> Download {kind === "jobs" ? "job" : "payment"} template</button>
      </div>

      <div className="session-notice" role="status">
        <span className="session-notice-mark"><Info size={16} /></span>
        <p><strong>Preview only.</strong><span> Files are checked in this browser session. No records are saved or changed, and import confirmation stays disabled until a persistent backend is connected.</span></p>
        <span className="session-pill">NO COMMIT</span>
      </div>

      <section className="surface-card overflow-hidden">
        <div className="border-b border-[#EDEDE7] px-5 py-4 sm:px-6">
          <h3 className="text-sm font-semibold text-[#202623]">Choose what to validate</h3>
          <p className="mt-1 text-[11px] text-[#838A85]">The template includes supported columns and accepted values.</p>
        </div>
        <div className="grid gap-3 p-4 sm:grid-cols-2 sm:p-5">
          <button type="button" aria-pressed={kind === "jobs"} onClick={() => { setKind("jobs"); setRows([]); setFilename(""); setError("") }} className={`import-type-card ${kind === "jobs" ? "import-type-card-active" : ""}`}>
            <span className="import-type-icon"><FileSpreadsheet size={18} /></span><span className="min-w-0 text-left"><span className="block text-xs font-semibold text-[#303733]">Installation jobs</span><span className="mt-1 block text-[10px] leading-relaxed text-[#858C87]">Create or review job rows by unique FN.</span></span><span className="sr-only">{kind === "jobs" ? "Selected" : ""}</span>
          </button>
          <button type="button" aria-pressed={kind === "payments"} onClick={() => { setKind("payments"); setRows([]); setFilename(""); setError("") }} className={`import-type-card ${kind === "payments" ? "import-type-card-active" : ""}`}>
            <span className="import-type-icon"><FileSpreadsheet size={18} /></span><span className="min-w-0 text-left"><span className="block text-xs font-semibold text-[#303733]">Payment updates</span><span className="mt-1 block text-[10px] leading-relaxed text-[#858C87]">Match payments to known FNs and assigned staff while preserving history.</span></span><span className="sr-only">{kind === "payments" ? "Selected" : ""}</span>
          </button>
        </div>
      </section>

      <section className="surface-card p-4 sm:p-5">
        {error ? <p role="alert" className="mb-4 rounded-md border border-[#F2C9BC] bg-[#FFF4F0] px-3 py-2.5 text-xs text-[#A44323]">{error}</p> : null}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3"><span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-[#F7F1EB] text-[#C65A32]"><Upload size={17} /></span><div><h3 className="text-xs font-semibold text-[#303733]">Upload a spreadsheet</h3><p className="mt-1 text-[10px] text-[#858C87]">.xlsx, .xls or .csv · maximum 10 MB · first worksheet only</p>{filename && <p className="mt-1.5 truncate text-[10px] font-medium text-[#59615B]">{filename}</p>}</div></div>
          <div className="flex flex-wrap items-center gap-2">
            {rows.length > 0 && <button type="button" className="button-quiet" onClick={() => { setRows([]); setFilename(""); setError("") }}><X size={14} /> Clear preview</button>}
            <input ref={inputRef} className="sr-only" type="file" accept=".xlsx,.xls,.csv" aria-label="Choose spreadsheet to preview" onChange={(event) => { void readFile(event.currentTarget.files?.[0]) }} />
            <button type="button" className="button-primary" onClick={() => inputRef.current?.click()} disabled={isReading}><Upload size={14} />{isReading ? "Reading file…" : "Choose file"}</button>
          </div>
        </div>
      </section>

      {rows.length > 0 && <>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="surface-card p-4"><p className="text-[10px] text-[#737A75]">Ready to review</p><p className="mt-2 text-xl font-semibold text-[#3F7550]">{validCount}</p></div>
          <div className="surface-card p-4"><p className="text-[10px] text-[#737A75]">Existing FNs</p><p className="mt-2 text-xl font-semibold text-[#9A6A35]">{matchedCount}</p></div>
          <div className="surface-card p-4"><p className="text-[10px] text-[#737A75]">Rows with errors</p><p className="mt-2 text-xl font-semibold text-[#A44323]">{invalidCount}</p></div>
        </div>
        <section className="surface-card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EDEDE7] px-5 py-4 sm:px-6">
            <div><h3 className="text-sm font-semibold text-[#202623]">Import preview</h3><p className="mt-1 text-[11px] text-[#838A85]">{rows.length} rows inspected · no changes applied</p></div>
            {errorRows.length > 0 && <button type="button" onClick={downloadErrors} className="button-secondary h-9"><Download size={14} /> Download review CSV</button>}
          </div>
          <div className="overflow-x-auto"><table className="data-table min-w-[780px]"><thead><tr><th>Row</th><th>FN</th><th>{kind === "jobs" ? "Customer" : "Amount"}</th>{kind === "payments" && <th>Paid to staff</th>}<th>Review</th><th>Validation details</th></tr></thead><tbody>{rows.map((row) => <tr key={row.rowNumber}><td>{row.rowNumber}</td><td className="font-semibold text-[#252C28]">{row.fn}</td><td>{row.summary}</td>{kind === "payments" && <td>{row.recipient}</td>}<td><span className={`import-outcome import-outcome-${statusTone[row.outcome]}`}>{row.outcome === "Ready to review" ? <Check size={12} /> : row.outcome === "Invalid" ? <AlertTriangle size={12} /> : <Info size={12} />}{row.outcome}</span></td><td>{row.issues.length ? row.issues.join(" · ") : <span className="text-[#4E795A]">Required fields look valid.</span>}</td></tr>)}</tbody></table></div>
          <div className="flex flex-col gap-3 border-t border-[#EDEDE7] bg-[#FBFAF7] px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <p className="max-w-2xl text-[10px] leading-relaxed text-[#777E78]">Existing records are flagged for manual review. The preview does not create, update, or import any records.</p>
            <button type="button" disabled className="button-primary" title="A connected persistent backend is required"><Upload size={14} /> Apply import unavailable</button>
          </div>
        </section>
      </>}
    </div>
  )
}
