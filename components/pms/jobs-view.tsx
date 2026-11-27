"use client"

import { ArrowDownWideNarrow, BriefcaseBusiness, Download, Plus, Search, SlidersHorizontal, Upload, X } from "lucide-react"
import { useEffect, useMemo, useState } from "react"
import type { JobRecord, JobStatus, StaffRecord } from "./types"
import type { ReportStatus, SessionRecord } from "./create-record-dialog"
import { companyDatedFilename, companyExportTitle, excelSheetName } from "@/lib/company-settings"
import { downloadXlsx } from "@/lib/xlsx-template"
import { JobImportDialog, type JobImportResult } from "./job-import-dialog"
import { StaffSelect } from "./staff-select"

const statuses: JobStatus[] = ["Pending", "Assigned", "In Progress", "Completed", "On Hold", "Cancelled"]

async function exportJobsXlsx(jobs: JobRecord[], includeClientPayment: boolean, companyName: string) {
  const columns = ["Fn", "Customer", "Phone", "Location", "Type", "AssignedStaff", "Status", "PaymentStatus", ...(includeClientPayment ? ["ClientPayment"] : []), "PaymentAmountNgn", "ScheduledDate", "CreatedAt"]
  const rows = jobs.map((job) => [
    job.fn,
    job.customer,
    job.phone,
    job.location,
    job.type,
    job.staff,
    job.status,
    job.paymentStatus,
    ...(includeClientPayment ? [job.clientPaymentShare ?? "Not recorded"] : []),
    job.paymentAmountKobo == null ? "" : (job.paymentAmountKobo / 100).toFixed(2),
    job.scheduledDate,
    job.createdAt,
  ])
  const title = companyExportTitle(companyName, "Jobs")
  await downloadXlsx(companyDatedFilename(companyName, "jobs"), excelSheetName(title), columns, rows, { title })
}

export function JobsView({ jobs, staff, search, onCreate, onUpdateStatus, canManage = true, reports = [], onCreateReport, staffDirectory = [], companyName, onImportJobs }: {
  jobs: JobRecord[]
  staff: string[]
  search: string
  onCreate: () => void
  onUpdateStatus: (id: string, status: JobStatus) => void
  canManage?: boolean
  reports?: SessionRecord[]
  onCreateReport?: (jobFn: string, status?: ReportStatus) => void
  staffDirectory?: StaffRecord[]
  companyName: string
  onImportJobs?: (input: { filename: string; rows: { fn: string; customer: string; status?: JobStatus; paymentStatus?: JobRecord["paymentStatus"]; installer?: string; location?: string }[] }) => Promise<JobImportResult>
}) {
  const [importOpen, setImportOpen] = useState(false)
  const [statusFilter, setStatusFilter] = useState("All statuses")
  const [staffFilter, setStaffFilter] = useState("All staff")
  const [paymentFilter, setPaymentFilter] = useState("All payments")
  const [sortNewest, setSortNewest] = useState(true)
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null)
  const allFiltered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return [...jobs]
      .filter((job) => !term || `${job.fn} ${job.customer} ${job.staff} ${job.location}`.toLowerCase().includes(term))
      .filter((job) => statusFilter === "All statuses" || job.status === statusFilter)
      .filter((job) => staffFilter === "All staff" || job.staff.split(",").some((name) => name.trim() === staffFilter))
      .filter((job) => {
        if (paymentFilter === "Pending 20%") return job.clientPaymentShare === "80%"
        return paymentFilter === "All payments" || job.paymentStatus === paymentFilter
      })
      .sort((a, b) => sortNewest ? b.createdAt.localeCompare(a.createdAt) : a.createdAt.localeCompare(b.createdAt))
  }, [jobs, search, statusFilter, staffFilter, paymentFilter, sortNewest])
  const filtered = useMemo(() => allFiltered.filter((job) => paymentFilter !== "Not recorded" || job.paymentStatus === "Not recorded"), [allFiltered, paymentFilter])
  const selectedJob = jobs.find((job) => job.id === selectedJobId)
  const selectedJobReports = selectedJob ? reports.filter((report) => report.primary.toLowerCase() === selectedJob.fn.toLowerCase()).sort((a, b) => a.createdAt.localeCompare(b.createdAt)) : []

  useEffect(() => {
    if (!selectedJob) return
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setSelectedJobId(null)
    }
    document.addEventListener("keydown", closeOnEscape)
    return () => document.removeEventListener("keydown", closeOnEscape)
  }, [selectedJob])

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="section-kicker">{companyName.toUpperCase()} · OPERATIONS</p>
          <h2 className="mt-2 text-[27px] font-semibold tracking-[-0.055em] text-[#171C1B] sm:text-[31px]">{companyName} jobs</h2>
          <p className="mt-1.5 text-sm text-[#737A75]">{canManage ? "Create, assign and track every job by its unique FN." : "View your assigned jobs and report completed field work."}</p>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button type="button" disabled={!jobs.length} onClick={() => { void exportJobsXlsx(filtered, canManage, companyName) }} className="button-secondary disabled:cursor-not-allowed disabled:opacity-45"><Download size={14} /> Export XLSX</button>
          {canManage && onImportJobs && <button type="button" onClick={() => setImportOpen(true)} className="button-secondary"><Upload size={14} /> Import jobs</button>}
          {canManage && <button type="button" onClick={onCreate} className="button-primary"><Plus size={16} /> New job</button>}
        </div>
      </div>

      <div className="flex flex-col gap-3 rounded-md border border-[#E5E5DF] bg-white p-3 sm:flex-row sm:items-center sm:justify-between sm:p-3.5">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor="job-status-filter">Filter by job status</label>
          <select id="job-status-filter" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="filter-select"><option>All statuses</option>{statuses.map((status) => <option key={status}>{status}</option>)}</select>
          <StaffSelect
            id="staff-filter"
            label="Filter by staff"
            hideLabel
            compact
            value={staffFilter === "" ? "__unassigned__" : staffFilter}
            onChange={(value) => setStaffFilter(value === "__unassigned__" ? "" : value)}
            staff={[{ id: "All staff", name: "All staff" }, { id: "__unassigned__", name: "Unassigned" }, ...staff.map((name) => ({ id: name, name }))]}
            emptyLabel="All staff"
          />
          <label className="sr-only" htmlFor="payment-status-filter">Filter by payment status</label>
          <select id="payment-status-filter" value={paymentFilter} onChange={(event) => setPaymentFilter(event.target.value)} className="filter-select"><option>All payments</option><option>Not recorded</option><option>Unpaid</option><option>Partially Paid</option><option>Paid</option>{canManage ? <option>Pending 20%</option> : null}</select>
          <span className="ml-1 hidden items-center gap-1.5 text-[11px] text-[#8A908C] md:inline-flex"><SlidersHorizontal size={13} /> Filters apply to listed jobs</span>
        </div>
        <button type="button" onClick={() => setSortNewest((value) => !value)} className="button-secondary h-9"><ArrowDownWideNarrow size={14} /> {sortNewest ? "Newest first" : "Oldest first"}</button>
      </div>

      <section className="surface-card overflow-hidden" aria-label="Job records">
        <div className="flex items-center justify-between border-b border-[#EDEDE7] px-5 py-4 sm:px-6">
          <div><h3 className="text-sm font-semibold text-[#202623]">All jobs</h3><p className="mt-1 text-[11px] text-[#838A85]">{filtered.length} {filtered.length === 1 ? "record" : "records"}</p></div>
          <span className="hidden items-center gap-1.5 text-[11px] text-[#8A908C] sm:inline-flex"><Search size={13} /> Search by FN or customer</span>
        </div>
        {filtered.length ? <div className="overflow-x-auto">
          <table className="data-table min-w-[850px]">
            <thead><tr><th>FN / Customer</th><th>Installation</th><th>Assigned staff</th><th>Scheduled date</th><th>Job status</th><th>Payment status</th>{canManage ? <th>Client payment</th> : null}</tr></thead>
            <tbody>{filtered.map((job) => <tr key={job.id}>
              <td><button type="button" onClick={() => setSelectedJobId(job.id)} className="text-left" aria-label={`View job details for ${job.fn}`}><span className="block font-semibold text-[#252C28] underline decoration-transparent underline-offset-2 hover:decoration-current">{job.fn}</span><span className="mt-1 block text-[11px] text-[#7C847E]">{job.customer}</span></button></td>
              <td><span className="font-medium text-[#434A46]">{job.type || "—"}</span><span className="mt-1 block max-w-[180px] truncate text-[11px] text-[#8A908C]">{job.location || "Location not provided"}</span></td>
              <td>{job.staff || <span className="text-[#9A9F9B]">Unassigned</span>}</td>
              <td>{job.scheduledDate ? new Date(`${job.scheduledDate}T00:00:00`).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "—"}</td>
              <td>{canManage ? <><label className="sr-only" htmlFor={`status-${job.id}`}>Job status for {job.fn}</label><select id={`status-${job.id}`} value={job.status} onChange={(event) => onUpdateStatus(job.id, event.target.value as JobStatus)} className="status-select" data-status={job.status}>{statuses.map((status) => <option key={status}>{status}</option>)}</select></> : <span className="status-badge" data-status={job.status}>{job.status}</span>}</td>
              <td><span className="status-badge" data-status={job.paymentStatus}>{job.paymentStatus}</span></td>
              {canManage ? <td><span className="status-badge">{job.clientPaymentShare === "80%" ? "80% · 20% pending" : job.clientPaymentShare === "100%" ? "Complete (100%)" : "Not recorded"}</span></td> : null}
            </tr>)}</tbody>
          </table>
        </div> : <div className="flex flex-col items-center px-5 py-14 text-center">
          <span className="flex size-11 items-center justify-center rounded-full border border-[#EAEAE3] bg-[#FBFAF7] text-[#858C87]"><BriefcaseBusiness size={19} /></span>
          <p className="mt-3 text-xs font-semibold text-[#343B37]">{jobs.length ? "No jobs match these filters" : "No jobs yet"}</p>
          <p className="mt-1 max-w-[320px] text-[11px] leading-relaxed text-[#858C87]">{jobs.length ? "Adjust the search or filters to see your records." : "Add a job to start tracking customer details, staff assignments and completion status."}</p>
          {canManage && !jobs.length && <button type="button" onClick={onCreate} className="button-secondary mt-4"><Plus size={14} /> Create job</button>}
        </div>}
      </section>

      {selectedJob && <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#101513]/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-5" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedJobId(null) }}>
        <section role="dialog" aria-modal="true" aria-labelledby="job-detail-title" className="dialog-panel w-full max-w-[760px]">
          <div className="flex items-start justify-between gap-4 border-b border-[#EAEAE3] px-5 py-4 sm:px-6"><div><p className="section-kicker">JOB RECORD</p><h2 id="job-detail-title" className="mt-1 text-lg font-semibold tracking-[-0.035em] text-[#171C1B]">{selectedJob.fn} · {selectedJob.customer}</h2><p className="mt-1 text-[10px] text-[#838A85]">{selectedJob.staff || "No staff assigned"}</p></div><button type="button" onClick={() => setSelectedJobId(null)} className="icon-button" aria-label="Close job details"><X size={17} /></button></div>
          <div className="max-h-[calc(100dvh-130px)] overflow-y-auto px-5 py-5 sm:px-6">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"><DetailValue label="Customer phone" value={selectedJob.phone || "Not provided"} /><DetailValue label="Installation type" value={selectedJob.type || "Not provided"} /><DetailValue label="Location" value={selectedJob.location || "Not provided"} /><DetailValue label="Scheduled date" value={selectedJob.scheduledDate || "Not scheduled"} /><DetailValue label="Job status" value={selectedJob.status} /><DetailValue label="Payment status" value={selectedJob.paymentStatus} />{canManage ? <DetailValue label="Client payment" value={selectedJob.clientPaymentShare === "80%" ? "80% received · 20% pending" : selectedJob.clientPaymentShare === "100%" ? "Complete (100%)" : "Not recorded"} /> : null}</div>
            {!canManage && onCreateReport && selectedJob.status !== "Completed" && <button type="button" className="button-primary mt-4" onClick={() => { setSelectedJobId(null); onCreateReport(selectedJob.fn, "Completed") }}>Report job completion</button>}
            <div className="mt-6"><div className="flex items-center justify-between gap-3"><div><h3 className="text-xs font-semibold text-[#303733]">Daily report history</h3><p className="mt-1 text-[10px] text-[#838A85]">Each visit remains a separate entry against this FN.</p></div><span className="status-badge">{selectedJobReports.length} {selectedJobReports.length === 1 ? "report" : "reports"}</span></div>
              {selectedJobReports.length ? <div className="mt-3 flex flex-col gap-2">{selectedJobReports.map((report) => <article key={report.id} className="rounded-md border border-[#E9E9E3] bg-white p-3.5 sm:p-4"><div className="flex flex-wrap items-start justify-between gap-2"><div><p className="text-[10px] font-semibold text-[#303733]">{report.reference || "Installation report"} · {report.staffName || "Assigned staff"}</p><p className="mt-1 text-[10px] text-[#838A85]">{report.secondary} · Installation {report.installationDate || "date not recorded"}</p></div><span className="status-badge" data-status={report.status}>{report.status}</span></div><p className="mt-3 whitespace-pre-wrap text-[11px] leading-relaxed text-[#59615B]">{report.detail}</p>{report.materialsUsed && <p className="mt-2 text-[10px] text-[#737A75]"><strong className="text-[#454D47]">Materials:</strong> {report.materialsUsed}</p>}{report.challenges && <p className="mt-2 text-[10px] text-[#737A75]"><strong className="text-[#454D47]">Challenges:</strong> {report.challenges}</p>}{report.remarks && <p className="mt-2 text-[10px] text-[#737A75]"><strong className="text-[#454D47]">Remarks:</strong> {report.remarks}</p>}</article>)}</div> : <div className="mt-3 rounded-md border border-dashed border-[#E5E5DF] bg-[#FBFAF7] px-4 py-7 text-center text-[11px] text-[#858C87]">No daily reports have been added to this job yet.</div>}
            </div>
          </div>
        </section>
      </div>}
      <p className="text-[11px] text-[#878E89]">Job status and payment status are tracked independently.</p>
      {importOpen && onImportJobs && (
        <JobImportDialog
          jobs={jobs}
          staff={staffDirectory}
          companyName={companyName}
          onClose={() => setImportOpen(false)}
          onImport={onImportJobs}
        />
      )}
    </div>
  )
}

function DetailValue({ label, value }: { label: string; value: string }) {
  return <div className="rounded-md border border-[#F0F0EB] bg-[#FBFAF7] p-3"><p className="text-[9px] font-semibold uppercase tracking-[0.09em] text-[#838A85]">{label}</p><p className="mt-1.5 break-words text-[11px] font-medium text-[#454D47]">{value}</p></div>
}
