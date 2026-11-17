import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  BriefcaseBusiness,
  CircleDollarSign,
  ClipboardCheck,
  Clock3,
  Package,
  Plus,
  ShieldAlert,
  UsersRound,
} from "lucide-react"
import { useMemo, useState } from "react"
import type { DamageReport, JobRecord, StockMovement } from "./types"

interface DashboardProps {
  jobs: JobRecord[]
  usageCount: number
  amountPaidToStaff: number
  totalStaff: number
  activeStaff: number
  stockedMaterialLines: number
  custodyMaterialLines: number
  issuedMovementCount: number
  returnedMovementCount: number
  pendingDamageCount: number
  approvedDamageCount: number
  recentIssuance: StockMovement[]
  pendingDamageReports: DamageReport[]
  onCreateJob: () => void
  onOpenJobs: () => void
  onOpenPage: (page: "staff" | "materials" | "issuance" | "returns" | "damage" | "payments" | "ledger") => void
}

const money = new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 2 })

function MetricCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "default",
  onClick,
}: {
  label: string
  value: string
  hint: string
  icon: typeof BriefcaseBusiness
  tone?: "default" | "green" | "orange"
  onClick?: () => void
}) {
  const card = (
    <>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[#737A75]">{label}</p>
          <p className="mt-3 text-[27px] font-semibold leading-none tracking-[-0.055em] text-[#171C1B]">{value}</p>
        </div>
        <span className={`metric-icon metric-icon-${tone}`}><Icon size={17} strokeWidth={1.8} aria-hidden="true" /></span>
      </div>
      <p className="mt-4 text-[11px] text-[#8A908C]">{hint}</p>
    </>
  )
  return onClick ? <button onClick={onClick} type="button" className="metric-card text-left transition hover:-translate-y-0.5 hover:shadow-md">{card}</button> : <div className="metric-card">{card}</div>
}

function EmptyChart() {
  return (
    <div className="relative flex h-[202px] flex-col items-center justify-center overflow-hidden rounded-sm border border-dashed border-[#E5E5DF] bg-[#FBFAF7] px-5 text-center">
      <div className="chart-grid absolute inset-x-6 top-5 bottom-9 opacity-70" aria-hidden="true" />
      <div className="relative z-10 flex size-10 items-center justify-center rounded-full border border-[#E5E5DF] bg-white text-[#89908B]">
        <ClipboardCheck size={18} strokeWidth={1.6} />
      </div>
      <p className="relative z-10 mt-3 text-xs font-semibold text-[#343B37]">Activity will appear here</p>
      <p className="relative z-10 mt-1 max-w-[260px] text-[11px] leading-relaxed text-[#878E89]">Create an installation job or submit a report to start your operational timeline.</p>
    </div>
  )
}

export function Dashboard({ jobs, usageCount, amountPaidToStaff, totalStaff, activeStaff, stockedMaterialLines, custodyMaterialLines, issuedMovementCount, returnedMovementCount, pendingDamageCount, approvedDamageCount, recentIssuance, pendingDamageReports, onCreateJob, onOpenJobs, onOpenPage }: DashboardProps) {
  const [activityRange, setActivityRange] = useState(7)
  const activityJobs = useMemo(() => {
    const cutoff = Date.now() - activityRange * 24 * 60 * 60 * 1000
    return jobs.filter((job) => new Date(job.createdAt).getTime() >= cutoff)
  }, [activityRange, jobs])
  const completed = jobs.filter((job) => job.status === "Completed").length
  const inProgress = jobs.filter((job) => job.status === "In Progress").length
  const pending = jobs.filter((job) => job.status === "Pending").length
  const awaitingAssignment = jobs.filter((job) => job.status === "Assigned").length
  const paid = jobs.filter((job) => job.paymentStatus === "Paid").length
  const unpaid = jobs.filter((job) => job.paymentStatus === "Unpaid").length
  const activeJobs = jobs.filter((job) => job.status !== "Cancelled")

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="section-kicker">ED ELEKTRIKS · OPERATIONS</p>
          <h2 className="mt-2 text-[27px] font-semibold tracking-[-0.055em] text-[#171C1B] sm:text-[31px]">Operations overview</h2>
          <p className="mt-1.5 text-sm text-[#737A75]">A clear view of your installation operations.</p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={onOpenJobs} className="button-secondary"><ArrowRight size={15} /> View all jobs</button>
          <button type="button" onClick={onCreateJob} className="button-primary"><Plus size={16} /> New installation</button>
        </div>
      </div>

      <div className="session-notice" role="status">
        <span className="session-notice-mark"><ActivityIcon /></span>
        <p><strong>Preview workspace</strong><span> These figures reflect only records created during this open session. No backend is connected.</span></p>
        <span className="session-pill">SESSION ONLY</span>
      </div>

      <section aria-label="Installation statistics" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
        <MetricCard label="Installation jobs" value={String(activeJobs.length)} hint="Created in this session" icon={BriefcaseBusiness} onClick={onOpenJobs} />
        <MetricCard label="Completed jobs" value={String(completed)} hint={`${jobs.length ? Math.round((completed / jobs.length) * 100) : 0}% of session jobs`} icon={ClipboardCheck} tone="green" onClick={onOpenJobs} />
        <MetricCard label="In progress" value={String(inProgress)} hint="Currently on site" icon={Clock3} tone="orange" onClick={onOpenJobs} />
        <MetricCard label="Pending jobs" value={String(pending)} hint={`${awaitingAssignment} assigned`} icon={Clock3} onClick={onOpenJobs} />
        <MetricCard label="Total installers" value={String(totalStaff)} hint="Created in this session" icon={UsersRound} onClick={() => onOpenPage("staff")} />
        <MetricCard label="Active installers" value={String(activeStaff)} hint="Current session" icon={UsersRound} onClick={() => onOpenPage("staff")} />
      </section>

      <div className="grid grid-cols-1 gap-4 2xl:grid-cols-[minmax(0,1.65fr)_minmax(310px,0.9fr)]">
        <section className="surface-card min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EDEDE7] px-5 py-4 sm:px-6">
            <div>
              <h3 className="text-sm font-semibold text-[#202623]">Installation activity</h3>
              <p className="mt-1 text-[11px] text-[#838A85]">Recent job updates from your workspace</p>
            </div>
            <div className="flex items-center gap-1 rounded-md border border-[#E8E8E1] bg-[#FBFAF7] p-1" aria-label="Activity date range">
              {[7, 30, 90].map((range) => <button key={range} type="button" aria-pressed={activityRange === range} onClick={() => setActivityRange(range)} className={activityRange === range ? "range-active" : `range-inactive ${range === 90 ? "hidden sm:block" : ""}`}>{range} days</button>)}
            </div>
          </div>
          <div className="p-4 sm:p-5">
            {activityJobs.length ? (
              <div className="flex flex-col gap-2">
                {activityJobs.slice(0, 4).map((job) => (
                  <div key={job.id} className="flex items-center gap-3 rounded-md border border-[#F0F0EB] p-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-[#F7F1EB] text-[#C65A32]"><BriefcaseBusiness size={16} /></span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-[#252C28]">{job.customer}</p>
                      <p className="mt-1 truncate text-[11px] text-[#858C87]">{job.fn} · {job.type}</p>
                    </div>
                    <span className="status-badge" data-status={job.status}>{job.status}</span>
                  </div>
                ))}
              </div>
            ) : <EmptyChart />}
          </div>
        </section>

        <section className="surface-card">
          <div className="border-b border-[#EDEDE7] px-5 py-4 sm:px-6">
            <h3 className="text-sm font-semibold text-[#202623]">Operational snapshot</h3>
            <p className="mt-1 text-[11px] text-[#838A85]">Activity across this session</p>
          </div>
          <div className="flex flex-col gap-0 px-5 sm:px-6">
            <SnapshotRow icon={CircleDollarSign} label="Jobs with installer payment" value={`${paid}`} note={`${money.format(amountPaidToStaff)} recorded this session`} onClick={() => onOpenPage("payments")} />
            <SnapshotRow icon={ArrowDownRight} label="Jobs unpaid to installers" value={`${unpaid}`} note="Session records" onClick={() => onOpenPage("payments")} />
            <SnapshotRow icon={Package} label="Materials consumed" value={String(usageCount)} note={usageCount ? "Movement lines recorded" : "No usage recorded"} onClick={() => onOpenPage("ledger")} />
            <SnapshotRow icon={ShieldAlert} label="Damage approvals pending" value={String(pendingDamageCount)} note={`${approvedDamageCount} reports approved`} onClick={() => onOpenPage("damage")} />
          </div>
          <div className="mx-5 mb-5 rounded-md bg-[#F7F6F1] px-3.5 py-3 sm:mx-6">
            <p className="text-[11px] font-semibold text-[#4A514D]">Keep records together</p>
            <p className="mt-1 text-[10px] leading-relaxed text-[#7E8580]">Link reports, material usage and payments to a job FN for a complete job history.</p>
          </div>
        </section>
      </div>

      <section className="surface-card">
        <div className="flex items-center justify-between border-b border-[#EDEDE7] px-5 py-4 sm:px-6">
          <div>
            <h3 className="text-sm font-semibold text-[#202623]">Recent installation jobs</h3>
            <p className="mt-1 text-[11px] text-[#838A85]">Latest jobs added to this workspace</p>
          </div>
          <button type="button" onClick={onOpenJobs} className="link-button">All jobs <ArrowUpRight size={14} /></button>
        </div>
        {jobs.length ? (
          <div className="overflow-x-auto">
            <table className="data-table min-w-[700px]">
              <thead><tr><th>FN / Customer</th><th>Installation type</th><th>Staff</th><th>Scheduled</th><th>Job status</th><th>Payment</th></tr></thead>
              <tbody>{jobs.slice(0, 5).map((job) => <tr key={job.id}><td><span className="font-semibold text-[#252C28]">{job.fn}</span><span className="mt-1 block text-[11px] text-[#7C847E]">{job.customer}</span></td><td>{job.type || "—"}</td><td>{job.staff || "Unassigned"}</td><td>{job.scheduledDate || "—"}</td><td><span className="status-badge" data-status={job.status}>{job.status}</span></td><td><span className="status-badge" data-status={job.paymentStatus}>{job.paymentStatus}</span></td></tr>)}</tbody>
            </table>
          </div>
        ) : (
          <div className="flex flex-col items-center px-5 py-10 text-center">
            <span className="flex size-11 items-center justify-center rounded-full border border-[#EAEAE3] bg-[#FBFAF7] text-[#858C87]"><BriefcaseBusiness size={19} /></span>
            <p className="mt-3 text-xs font-semibold text-[#343B37]">No installation jobs yet</p>
            <p className="mt-1 max-w-[300px] text-[11px] leading-relaxed text-[#858C87]">Create a job to begin tracking assignments, reports, materials and payments.</p>
            <button type="button" onClick={onCreateJob} className="button-secondary mt-4"><Plus size={14} /> Create first job</button>
          </div>
        )}
      </section>

      <section className="grid gap-4 2xl:grid-cols-2">
        <div className="surface-card overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#EDEDE7] px-5 py-4 sm:px-6"><div><h3 className="text-sm font-semibold text-[#202623]">Recent material issuance</h3><p className="mt-1 text-[11px] text-[#838A85]">Latest transfers from warehouse to staff custody</p></div><button type="button" className="link-button" onClick={() => onOpenPage("issuance")}>All issuance <ArrowUpRight size={14} /></button></div>
          {recentIssuance.length ? <div className="flex flex-col divide-y divide-[#F0F0EB] px-5 sm:px-6">{recentIssuance.slice(0, 5).map((movement) => <div key={movement.id} className="flex items-center gap-3 py-3"><span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-[#F7F1EB] text-[#C65A32]"><Package size={15} /></span><div className="min-w-0 flex-1"><p className="truncate text-xs font-semibold text-[#303733]">{movement.staffName} · {movement.materialName}</p><p className="mt-1 text-[10px] text-[#858C87]">{movement.relatedReference || movement.reference}{movement.fn ? ` · ${movement.fn}` : ""}</p></div><span className="shrink-0 text-xs font-semibold text-[#343B37]">{movement.quantity} {movement.unit}</span></div>)}</div> : <p className="px-5 py-8 text-center text-xs text-[#858C87]">No materials have been issued in this session.</p>}
        </div>
        <div className="surface-card overflow-hidden">
          <div className="border-b border-[#EDEDE7] px-5 py-4 sm:px-6"><h3 className="text-sm font-semibold text-[#202623]">Material accountability</h3><p className="mt-1 text-[11px] text-[#838A85]">Totals are line counts, not mixed measurement units</p></div>
          <div className="grid grid-cols-2 gap-3 p-4 sm:p-5"><MiniMetric label="Stocked materials" value={stockedMaterialLines} onClick={() => onOpenPage("materials")} /><MiniMetric label="Materials in custody" value={custodyMaterialLines} onClick={() => onOpenPage("materials")} /><MiniMetric label="Issued lines" value={issuedMovementCount} onClick={() => onOpenPage("issuance")} /><MiniMetric label="Returned lines" value={returnedMovementCount} onClick={() => onOpenPage("returns")} /></div>
          <div className="border-t border-[#EDEDE7] px-4 py-4 sm:px-5"><div className="flex items-center justify-between gap-2"><h4 className="text-xs font-semibold text-[#303733]">Pending approvals</h4><button type="button" className="link-button" onClick={() => onOpenPage("damage")}>Review queue <ArrowUpRight size={13} /></button></div>{pendingDamageReports.length ? <div className="mt-2 flex flex-col divide-y divide-[#F0F0EB]">{pendingDamageReports.slice(0, 3).map((report) => <div key={report.id} className="flex items-center justify-between gap-3 py-2 text-[10px]"><span className="min-w-0 truncate text-[#454D47]">{report.staffName} · {report.materialName} · {report.fn}</span><span className="shrink-0 text-[#737A75]">{report.quantity} {report.unit}</span></div>)}</div> : <p className="mt-2 text-[10px] text-[#858C87]">No damage reports awaiting review.</p>}</div>
        </div>
      </section>
    </div>
  )
}

function MiniMetric({ label, value, onClick }: { label: string; value: number; onClick: () => void }) {
  return <button type="button" onClick={onClick} className="rounded-md border border-[#F0F0EB] p-3 text-left transition hover:bg-[#FBFAF7]"><span className="block text-[10px] text-[#737A75]">{label}</span><span className="mt-1 block text-lg font-semibold text-[#252C28]">{value}</span></button>
}

function SnapshotRow({ icon: Icon, label, value, note, onClick }: { icon: typeof CircleDollarSign; label: string; value: string; note: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex items-center gap-3 border-b border-[#F0F0EB] py-3.5 text-left last:border-0">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-[#F7F6F1] text-[#69716B]"><Icon size={15} strokeWidth={1.8} /></span>
      <span className="min-w-0 flex-1"><span className="block text-xs font-medium text-[#3B423E]">{label}</span><span className="mt-1 block text-[10px] text-[#8A908C]">{note}</span></span>
      <span className="text-sm font-semibold tracking-[-0.02em] text-[#252C28]">{value}</span>
    </button>
  )
}

function ActivityIcon() {
  return <span className="block size-2 rounded-full bg-[#F36B38] ring-4 ring-[#F36B38]/10" aria-hidden="true" />
}
