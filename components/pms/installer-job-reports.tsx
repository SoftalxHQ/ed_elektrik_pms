import { useState } from "react"
import { FileText, Plus } from "lucide-react"
import type { SessionRecord, ReportStatus } from "./create-record-dialog"
import { NewJobReportDialog, type NewJobReportSave } from "./new-job-report-dialog"
import type { JobRecord, MaterialRecord, StaffRecord, StockMovement } from "./types"

export function InstallerJobReports({
  reports,
  jobs,
  materials,
  movements,
  member,
  onCreateReport,
  onSaveNewReport,
}: {
  reports: SessionRecord[]
  jobs: JobRecord[]
  materials: MaterialRecord[]
  movements: StockMovement[]
  member?: StaffRecord
  onCreateReport: (jobFn?: string, status?: ReportStatus) => void
  onSaveNewReport: (input: NewJobReportSave) => Promise<string>
}) {
  const [newReportOpen, setNewReportOpen] = useState(false)

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="section-kicker">FIELD REPORTS</p>
          <h2 className="mt-2 text-[27px] font-semibold tracking-[-0.055em] text-[#171C1B] sm:text-[31px]">Job reports</h2>
          <p className="mt-1.5 text-sm text-[#737A75]">Work updates you submitted for your assigned installations.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => onCreateReport()} className="button-secondary self-start sm:self-auto">
            <FileText size={14} /> Submit job report
          </button>
          <button type="button" onClick={() => setNewReportOpen(true)} className="button-primary self-start sm:self-auto">
            <Plus size={14} /> New job report
          </button>
        </div>
      </div>

      <section className="surface-card overflow-hidden" aria-labelledby="installer-job-reports-title">
        <div className="border-b border-[#EDEDE7] px-4 py-4 sm:px-5">
          <h3 id="installer-job-reports-title" className="text-sm font-semibold text-[#202623]">My job reports</h3>
          <p className="mt-1 text-[11px] text-[#838A85]">{reports.length} {reports.length === 1 ? "report" : "reports"}</p>
        </div>
        {reports.length ? (
          <div className="overflow-x-auto">
            <table className="data-table min-w-[720px]">
              <thead>
                <tr>
                  <th>FN / Customer</th>
                  <th>Installation date</th>
                  <th>Work completed</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {reports.map((report) => {
                  const job = jobs.find((entry) => entry.fn.toLowerCase() === report.primary.toLowerCase())
                  return (
                  <tr key={report.id}>
                    <td>
                      <span className="font-semibold text-[#252C28]">{report.primary}</span>
                      <span className="mt-1 block text-[11px] text-[#8A908C]">{report.customer || job?.customer || "Unknown customer"}</span>
                    </td>
                    <td>
                      {report.installationDate
                        ? new Date(`${report.installationDate}T00:00:00`).toLocaleDateString("en-GB")
                        : "Not recorded"}
                      <span className="mt-1 block text-[11px] text-[#8A908C]">Submitted {new Date(report.createdAt).toLocaleDateString("en-GB")}</span>
                    </td>
                    <td className="max-w-[380px] whitespace-normal">{report.detail || "—"}</td>
                    <td><span className="status-badge" data-status={report.status}>{report.status}</span></td>
                  </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="px-5 py-12 text-center">
            <span className="mx-auto flex size-11 items-center justify-center rounded-full border border-[#EAEAE3] bg-[#FBFAF7] text-[#858C87]"><FileText size={19} strokeWidth={1.7} /></span>
            <p className="mt-3 text-xs font-semibold text-[#343B37]">No job reports yet</p>
            <p className="mt-1 text-[11px] text-[#858C87]">Submit a report from an assigned job to keep its work history up to date.</p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <button type="button" onClick={() => onCreateReport()} className="button-secondary"><FileText size={14} /> Submit job report</button>
              <button type="button" onClick={() => setNewReportOpen(true)} className="button-primary"><Plus size={14} /> New job report</button>
            </div>
          </div>
        )}
      </section>

      {newReportOpen && (
        <NewJobReportDialog
          jobs={jobs}
          materials={materials}
          movements={movements}
          member={member}
          onClose={() => setNewReportOpen(false)}
          onSave={onSaveNewReport}
        />
      )}
    </div>
  )
}
