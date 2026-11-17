import { Activity, ArrowRight, BriefcaseBusiness, CircleDollarSign, ClipboardCheck, FileText, Package, ShieldAlert } from "lucide-react"
import type { JobRecord, StaffRecord, StockMovement } from "./types"
import type { ReportStatus, SessionRecord } from "./create-record-dialog"

const money = new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 2 })

export function InstallerWorkspace({
  member,
  jobs,
  reports,
  payments,
  movements,
  pendingDamageCount,
  onOpenJobs,
  onOpenPayments,
  onCreateReport,
  onCreateUsage,
  onCreateDamage,
}: {
  member?: StaffRecord
  jobs: JobRecord[]
  reports: SessionRecord[]
  payments: SessionRecord[]
  movements: StockMovement[]
  pendingDamageCount: number
  onOpenJobs: () => void
  onOpenPayments: () => void
  onCreateReport: (jobFn?: string, status?: ReportStatus) => void
  onCreateUsage: () => void
  onCreateDamage: () => void
}) {
  const fnSet = new Set(jobs.map((job) => job.fn.toLowerCase()))
  const ownReports = reports.filter((report) => (member ? report.staffId === member.id : false) || fnSet.has(report.primary.toLowerCase()))
  const ownPayments = payments.filter((payment) => fnSet.has(payment.primary.toLowerCase()))
  const completed = jobs.filter((job) => job.status === "Completed").length
  const active = jobs.filter((job) => job.status === "In Progress").length
  const paid = jobs.filter((job) => job.paymentStatus === "Paid").length
  const unpaid = jobs.filter((job) => job.paymentStatus === "Unpaid").length
  const totalPaidKobo = ownPayments.reduce((sum, payment) => sum + (payment.amountKobo ?? 0), 0)
  const usedLines = movements.filter((movement) => movement.type === "Consumed on Installation" && (!member || movement.staffId === member.id)).length

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="section-kicker">INSTALLER WORKSPACE</p>
          <h2 className="mt-2 text-[27px] font-semibold tracking-[-0.055em] text-[#171C1B] sm:text-[31px]">Good day{member ? `, ${member.name.split(" ")[0]}` : ""}</h2>
          <p className="mt-1.5 text-sm text-[#737A75]">Your assigned installations, field reports and payment updates.</p>
        </div>
        <button type="button" onClick={onOpenJobs} className="button-secondary self-start sm:self-auto"><BriefcaseBusiness size={14} /> Find an installation</button>
      </div>

      <div className="session-notice" role="status">
        <span className="session-notice-mark"><Activity size={15} /></span>
        <p><strong>Role preview only.</strong><span> This screen filters session data for the selected staff profile; it is not authentication or a security boundary.</span></p>
        <span className="session-pill">SESSION ONLY</span>
      </div>

      {!member && <div role="status" className="rounded-md border border-[#E9E3D8] bg-white px-4 py-4 text-xs text-[#737A75]"><strong className="text-[#343B37]">No staff profile is available.</strong> Create an active staff member in the administrator preview, then select that profile from the account menu.</div>}

      <section aria-label="My installation statistics" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Metric icon={BriefcaseBusiness} label="Assigned jobs" value={jobs.length} />
        <Metric icon={ClipboardCheck} label="Completed" value={completed} />
        <Metric icon={Activity} label="In progress" value={active} />
        <Metric icon={CircleDollarSign} label="Paid jobs" value={paid} detail={`${unpaid} unpaid`} />
      </section>

      <section className="grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(280px,0.8fr)]">
        <div className="surface-card overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#EDEDE7] px-4 py-4 sm:px-5">
            <div><h3 className="text-sm font-semibold text-[#202623]">My recent jobs</h3><p className="mt-1 text-[11px] text-[#838A85]">Only jobs assigned to this session profile</p></div>
            <button type="button" onClick={onOpenJobs} className="link-button">All jobs <ArrowRight size={13} /></button>
          </div>
          {jobs.length ? <div className="flex flex-col divide-y divide-[#F0F0EB] px-4 sm:px-5">{jobs.slice(0, 6).map((job) => <article key={job.id} className="flex flex-wrap items-center gap-3 py-3.5"><span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-[#F7F1EB] text-[#C65A32]"><BriefcaseBusiness size={16} /></span><div className="min-w-[160px] flex-1"><p className="text-xs font-semibold text-[#303733]">{job.fn} · {job.customer}</p><p className="mt-1 truncate text-[10px] text-[#858C87]">{job.type || "Installation"} · {job.scheduledDate || "No scheduled date"}</p></div><div className="flex flex-wrap items-center gap-2"><span className="status-badge" data-status={job.status}>{job.status}</span><span className="status-badge" data-status={job.paymentStatus}>{job.paymentStatus}</span><button type="button" onClick={() => onCreateReport(job.fn, "Completed")} className="button-primary min-h-8 px-2.5 text-[10px]" aria-label={`Submit job report for ${job.fn}`}>Submit job report</button></div></article>)}</div> : <div className="px-5 py-10 text-center"><p className="text-xs font-semibold text-[#343B37]">No assigned jobs in this session</p><p className="mt-1 text-[11px] text-[#858C87]">When a job is assigned to this profile, it will appear here.</p></div>}
        </div>

        <div className="flex flex-col gap-4">
          <section className="surface-card p-4 sm:p-5">
            <h3 className="text-sm font-semibold text-[#202623]">Field actions</h3>
            <p className="mt-1 text-[11px] text-[#838A85]">Submit job reports, record material usage or report field damage.</p>
            <div className="mt-4 grid gap-2">
              <ActionButton icon={FileText} label="Submit job report" onClick={onCreateReport} />
              <ActionButton icon={Package} label="Record material usage" onClick={onCreateUsage} />
              <ActionButton icon={ShieldAlert} label="Report damaged material" onClick={onCreateDamage} />
              <ActionButton icon={CircleDollarSign} label="View payment history" onClick={onOpenPayments} />
            </div>
          </section>
          <section className="surface-card p-4 sm:p-5">
            <h3 className="text-sm font-semibold text-[#202623]">My activity</h3>
            <div className="mt-3 flex flex-col gap-2 text-[11px] text-[#737A75]">
              <ActivityRow label="Job reports" value={ownReports.length} />
              <ActivityRow label="Material usage lines" value={usedLines} />
              <ActivityRow label="Damage awaiting review" value={pendingDamageCount} />
              <ActivityRow label="Payments recorded" value={money.format(totalPaidKobo / 100)} />
            </div>
          </section>
        </div>
      </section>

      <section className="surface-card overflow-hidden" aria-labelledby="installer-job-reports-title">
        <div className="flex flex-col gap-3 border-b border-[#EDEDE7] px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div>
            <h3 id="installer-job-reports-title" className="text-sm font-semibold text-[#202623]">My job reports</h3>
            <p className="mt-1 text-[11px] text-[#838A85]">Work updates submitted for your assigned installations.</p>
          </div>
          <button type="button" onClick={() => onCreateReport()} className="button-secondary self-start sm:self-auto"><FileText size={14} /> Submit job report</button>
        </div>
        {ownReports.length ? (
          <div className="flex flex-col divide-y divide-[#F0F0EB] px-4 sm:px-5">
            {ownReports.slice(0, 6).map((report) => (
              <article key={report.id} className="flex flex-wrap items-start gap-3 py-3.5">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-[#F7F1EB] text-[#C65A32]"><FileText size={15} /></span>
                <div className="min-w-[180px] flex-1">
                  <p className="text-xs font-semibold text-[#303733]">{report.primary}{report.customer ? ` · ${report.customer}` : ""}</p>
                  <p className="mt-1 text-[10px] text-[#858C87]">Installation {report.installationDate ? new Date(`${report.installationDate}T00:00:00`).toLocaleDateString("en-GB") : "date not recorded"} · Submitted {new Date(report.createdAt).toLocaleDateString("en-GB")}</p>
                  {report.detail && <p className="mt-2 line-clamp-2 text-[11px] leading-relaxed text-[#737A75]">{report.detail}</p>}
                </div>
                <span className="status-badge" data-status={report.status}>{report.status}</span>
              </article>
            ))}
          </div>
        ) : (
          <div className="px-5 py-9 text-center">
            <p className="text-xs font-semibold text-[#343B37]">No job reports yet</p>
            <p className="mt-1 text-[11px] text-[#858C87]">Submit a report from an assigned job to keep its work history up to date.</p>
          </div>
        )}
      </section>
    </div>
  )
}

function Metric({ icon: Icon, label, value, detail }: { icon: typeof BriefcaseBusiness; label: string; value: number; detail?: string }) {
  return <div className="metric-card min-h-0 p-4"><div className="flex items-start justify-between gap-2"><div><p className="text-[10px] font-medium text-[#737A75]">{label}</p><p className="mt-2 text-2xl font-semibold leading-none tracking-tight text-[#171C1B]">{value}</p></div><span className="metric-icon"><Icon size={15} /></span></div>{detail && <p className="mt-2 text-[10px] text-[#858C87]">{detail}</p>}</div>
}

function ActionButton({ icon: Icon, label, onClick }: { icon: typeof BriefcaseBusiness; label: string; onClick: () => void }) {
  return <button type="button" onClick={onClick} className="flex min-h-10 items-center gap-2.5 rounded border border-[#E9E9E3] bg-white px-3 text-left text-[11px] font-medium text-[#454D47] transition hover:border-[#D9DAD2] hover:bg-[#FBFAF7]"><Icon size={14} className="text-[#A45D42]" />{label}<ArrowRight size={12} className="ml-auto text-[#9A9F9B]" /></button>
}

function ActivityRow({ label, value }: { label: string; value: number | string }) {
  return <div className="flex items-center justify-between gap-2 border-b border-[#F0F0EB] py-1.5 last:border-0"><span>{label}</span><strong className="font-semibold text-[#303733]">{value}</strong></div>
}
