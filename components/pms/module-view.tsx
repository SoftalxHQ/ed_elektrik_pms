"use client"

import { useEffect, useMemo, useState, type ReactNode } from "react"
import { createPortal } from "react-dom"
import { Bell, CircleDollarSign, ClipboardList, Download, Package, Plus, ShieldAlert, Trash2, Upload, UsersRound, Wrench, X } from "lucide-react"
import type { PageKey } from "./sidebar"
import { staffRoles, type DamageReport, type MaterialRecord, type StaffLoan, type StaffQuery, type StaffRecord, type JobRecord, type StockMovement } from "./types"
import type { SessionRecord, RecordKind } from "./create-record-dialog"
import { CompanySettingsCard } from "./company-settings-card"
import { useCompanySettings } from "./company-settings-context"
import { PaymentImportDialog, type PaymentImportResult } from "./payment-import-dialog"
import { PaginationBar } from "./pagination-bar"
import { StaffProfileDialog, StaffProfilePanel } from "./staff-profile-panel"
import { StaffRowMenu } from "./staff-row-menu"
import { companyDatedFilename, companyExportTitle, excelSheetName, formatMoney, type CompanySettings } from "@/lib/company-settings"
import { downloadXlsx } from "@/lib/xlsx-template"
import type { WorkspaceNotice } from "@/lib/workspace-notices"

interface ModuleViewProps {
  page: PageKey
  jobs: JobRecord[]
  staff: StaffRecord[]
  catalog: MaterialRecord[]
  movements: StockMovement[]
  damageReports: DamageReport[]
  damage: SessionRecord[]
  payments: SessionRecord[]
  reports: SessionRecord[]
  onCreate: (kind: RecordKind) => void
  canCreate?: boolean
  onImportPayments?: (input: { filename: string; fns: string[]; clientShareByFn: Record<string, "80" | "20"> }) => Promise<PaymentImportResult>
  pendingPayoutCount?: number
  onOpenPayouts?: () => void
  onUpdateStaff: (id: string, status: StaffRecord["status"]) => void
  onEditStaff?: (member: StaffRecord) => void
  canManageStaff?: boolean
  onReviewDamage: (id: string, status: "Approved" | "Declined", reason: string) => void
  viewer?: StaffRecord
  showCompanySettings?: boolean
  onCompanySettingsSaved?: (settings: CompanySettings) => void
  notices?: WorkspaceNotice[]
  onMarkNoticeRead?: (id: string) => void
  onMarkAllNoticesRead?: () => void
  onDeleteNotice?: (id: string) => void
  onDeleteAllNotices?: () => void
  queries?: StaffQuery[]
  loans?: StaffLoan[]
  canIssueQuery?: boolean
  onIssueQuery?: (staffId: string) => void
}

const configuration: Record<Exclude<PageKey, "overview" | "jobs" | "activity" | "payouts" | "queries" | "loans" | "reports">, { title: string; kicker: string; description: string; icon: typeof Package; action?: { label: string; kind: RecordKind } }> = {
  staff: { title: "Staff", kicker: "WORKFORCE", description: "Manage staff profiles and account status.", icon: UsersRound, action: { label: "Add staff", kind: "staff" } },
  materials: { title: "Material management", kicker: "MATERIAL ACCOUNTABILITY", description: "Keep a clear record of catalogue items and reported usage.", icon: Package, action: { label: "Record usage", kind: "usage" } },
  issuance: { title: "Material issuance", kicker: "PICKUP WORKFLOW", description: "Issue available materials to staff.", icon: Package },
  returns: { title: "Material returns", kicker: "RETURN WORKFLOW", description: "Reconcile unused stock returned by staff.", icon: Package },
  damage: { title: "Material damage reports", kicker: "REVIEW QUEUE", description: "Review reported damage separately from normal material consumption.", icon: ShieldAlert, action: { label: "Report damage", kind: "damage" } },
  ledger: { title: "Stock movement ledger", kicker: "APPEND-ONLY HISTORY", description: "Trace every stock movement and adjustment.", icon: ClipboardList },
  payments: { title: "Staff payments", kicker: "PAYMENT TRACKING · NGN", description: "Track payments to assigned staff separately from job completion.", icon: CircleDollarSign, action: { label: "Record payment", kind: "payment" } },
  notifications: { title: "Notifications", kicker: "YOUR INBOX", description: "Events addressed to your staff account. Company-wide history stays on the activity log.", icon: Bell },
  settings: { title: "Account settings", kicker: "YOUR PROFILE", description: "Your staff profile, jobs, custody, payments and password.", icon: Wrench },
}

const PAYMENTS_PAGE_SIZE = 15

async function exportPaymentsXlsx(rows: SessionRecord[], jobs: JobRecord[], includeClientPayment: boolean, companyName: string) {
  const columns = ["Fn", "Customer", "Staff", "Reference", "Amount", "PaymentDate", "JobPaymentStatus", ...(includeClientPayment ? ["ClientPayment"] : [])]
  const data = rows.map((entry) => {
    const job = jobs.find((item) => item.fn.trim().toLowerCase() === entry.primary.trim().toLowerCase())
    return [
      entry.primary,
      entry.customer || "",
      entry.staffName || "",
      entry.secondary,
      ((entry.amountKobo ?? 0) / 100).toFixed(2),
      entry.paymentDate || entry.createdAt,
      entry.status,
      ...(includeClientPayment ? [job?.clientPaymentShare ?? "Not recorded"] : []),
    ]
  })
  const title = companyExportTitle(companyName, "Payments")
  await downloadXlsx(companyDatedFilename(companyName, "payments"), excelSheetName(title), columns, data, { title })
}

function PaymentsHistory({
  payments,
  jobs,
  canCreate,
  company,
  onCreate,
}: {
  payments: SessionRecord[]
  jobs: JobRecord[]
  canCreate: boolean
  company: CompanySettings
  onCreate: () => void
}) {
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState("All statuses")
  const [pageIndex, setPageIndex] = useState(1)
  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return payments.filter((entry) => {
      const haystack = `${entry.primary} ${entry.customer ?? ""} ${entry.staffName ?? ""} ${entry.secondary}`.toLowerCase()
      const matchesTerm = !term || haystack.includes(term)
      const matchesStatus = statusFilter === "All statuses" || entry.status === statusFilter
      return matchesTerm && matchesStatus
    })
  }, [payments, search, statusFilter])
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAYMENTS_PAGE_SIZE))
  const safePage = Math.min(pageIndex, pageCount)
  const visible = filtered.slice((safePage - 1) * PAYMENTS_PAGE_SIZE, safePage * PAYMENTS_PAGE_SIZE)

  return (
    <>
      <div className="flex flex-col gap-2 rounded-md border border-[#E5E5DF] bg-white p-3 sm:flex-row sm:items-center">
        <label className="sr-only" htmlFor="payment-search">Search payments</label>
        <input id="payment-search" className="field-input sm:max-w-xs" value={search} onChange={(event) => { setSearch(event.target.value); setPageIndex(1) }} placeholder="Search FN, customer, staff or reference" />
        <label className="sr-only" htmlFor="payment-status-filter">Filter by job payment status</label>
        <select id="payment-status-filter" className="filter-select" value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setPageIndex(1) }}>
          <option>All statuses</option>
          <option>Paid</option>
          <option>Unpaid</option>
          <option>Partially Paid</option>
        </select>
        <button type="button" className="button-secondary sm:ml-auto" disabled={!filtered.length} onClick={() => { void exportPaymentsXlsx(filtered, jobs, canCreate, company.name) }}>
          <Download size={14} /> Export XLSX
        </button>
      </div>
      <section className="surface-card overflow-hidden">
        <div className="border-b border-[#EDEDE7] px-5 py-4 sm:px-6">
          <h3 className="text-sm font-semibold text-[#202623]">Payment history</h3>
          <p className="mt-1 text-[11px] text-[#838A85]">{filtered.length} of {payments.length} records · payments to staff; job completion remains a separate status.</p>
        </div>
        {visible.length ? (
          <div className="overflow-x-auto">
            <table className="data-table min-w-[800px]">
              <thead>
                <tr>
                  <th>FN / Customer</th>
                  <th>Staff</th>
                  <th>Payment reference</th>
                  <th>Amount</th>
                  <th>Payment date</th>
                  <th>Job payment status</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((entry) => (
                  <tr key={entry.id}>
                    <td>
                      <span className="font-semibold text-[#252C28]">{entry.primary}</span>
                      <span className="mt-1 block text-[11px] text-[#8A908C]">{entry.customer || "—"}</span>
                    </td>
                    <td>{entry.staffName || "—"}</td>
                    <td>{entry.secondary}</td>
                    <td>{formatMoney((entry.amountKobo ?? 0) / 100, company.currency)}</td>
                    <td>{entry.paymentDate ? new Date(`${entry.paymentDate}T12:00:00`).toLocaleDateString("en-GB") : new Date(entry.createdAt).toLocaleDateString("en-GB")}</td>
                    <td><span className="status-badge" data-status={entry.status}>{entry.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyPanel
            icon={CircleDollarSign}
            title={payments.length ? "No payments match these filters" : "No staff payments"}
            description={payments.length ? "Adjust the search or status filter to see your records." : "Record a payment to the staff assigned to an installation FN. Unknown amounts are never assumed."}
            action={!payments.length && canCreate ? { label: "Record payment", onClick: onCreate } : undefined}
          />
        )}
      </section>
      {filtered.length > 0 ? <PaginationBar page={safePage} pageCount={pageCount} onPageChange={setPageIndex} /> : null}
    </>
  )
}

function EmptyPanel({ icon: Icon, title, description, action }: { icon: typeof Package; title: string; description: string; action?: { label: string; onClick: () => void } }) {
  return <div className="flex flex-col items-center px-5 py-14 text-center"><span className="flex size-11 items-center justify-center rounded-full border border-[#EAEAE3] bg-[#FBFAF7] text-[#858C87]"><Icon size={19} strokeWidth={1.7} /></span><p className="mt-3 text-xs font-semibold text-[#343B37]">{title}</p><p className="mt-1 max-w-[360px] text-[11px] leading-relaxed text-[#858C87]">{description}</p>{action && <button type="button" className="button-secondary mt-4" onClick={action.onClick}><Plus size={14} />{action.label}</button>}</div>
}

function Heading({ title, kicker, description, action, extra, onCreate }: { title: string; kicker: string; description: string; action?: { label: string; kind: RecordKind }; extra?: ReactNode; onCreate: (kind: RecordKind) => void }) {
  return <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><p className="section-kicker">{kicker}</p><h2 className="mt-2 text-[27px] font-semibold tracking-[-0.055em] text-foreground sm:text-[31px]">{title}</h2><p className="mt-1.5 text-sm text-[#737A75]">{description}</p></div>{(action || extra) && <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">{extra}{action && <button type="button" onClick={() => onCreate(action.kind)} className="button-primary"><Plus size={16} />{action.label}</button>}</div>}</div>
}

function StaffDirectory({
  heading,
  staff,
  jobs,
  queries,
  loans,
  filteredStaff,
  visibleStaff,
  staffSearch,
  staffRoleFilter,
  staffStatusFilter,
  staffPageIndex,
  pageCount,
  canManageStaff,
  canCreate,
  canIssueQuery,
  onCreate,
  onUpdateStaff,
  onEditStaff,
  onIssueQuery,
  setStaffSearch,
  setStaffRoleFilter,
  setStaffStatusFilter,
  setStaffPageIndex,
  profileStaff,
  catalog,
  movements,
  damageReports,
  payments,
  reports,
  onCloseProfile,
  onOpenProfile,
}: {
  heading: ReactNode
  staff: StaffRecord[]
  jobs: JobRecord[]
  queries: StaffQuery[]
  loans: StaffLoan[]
  filteredStaff: StaffRecord[]
  visibleStaff: StaffRecord[]
  staffSearch: string
  staffRoleFilter: string
  staffStatusFilter: string
  staffPageIndex: number
  pageCount: number
  canManageStaff: boolean
  canCreate: boolean
  canIssueQuery: boolean
  onCreate: (kind: RecordKind) => void
  onUpdateStaff: (id: string, status: StaffRecord["status"]) => void
  onEditStaff?: (member: StaffRecord) => void
  onIssueQuery?: (staffId: string) => void
  setStaffSearch: (value: string) => void
  setStaffRoleFilter: (value: string) => void
  setStaffStatusFilter: (value: string) => void
  setStaffPageIndex: (value: number) => void
  profileStaff?: StaffRecord
  catalog: MaterialRecord[]
  movements: StockMovement[]
  damageReports: DamageReport[]
  payments: SessionRecord[]
  reports: SessionRecord[]
  onCloseProfile: () => void
  onOpenProfile: (id: string) => void
}) {
  function assignedJobs(member: StaffRecord) {
    return jobs.filter((job) => job.staffIds?.includes(member.id) || job.staff.split(",").some((name) => name.trim().toLowerCase() === member.name.toLowerCase()))
  }

  return (
    <div className="flex flex-col gap-5">
      {heading}
      <div className="flex flex-col gap-2 rounded-md border border-[#E5E5DF] bg-white p-3 sm:flex-row sm:items-center">
        <label className="sr-only" htmlFor="staff-search">Search staff</label>
        <input id="staff-search" className="field-input sm:max-w-xs" value={staffSearch} onChange={(event) => { setStaffSearch(event.target.value); setStaffPageIndex(1) }} placeholder="Search name, email or staff ID" />
        <label className="sr-only" htmlFor="staff-role-filter">Filter by role</label>
        <select id="staff-role-filter" className="filter-select w-full sm:w-auto" value={staffRoleFilter} onChange={(event) => { setStaffRoleFilter(event.target.value); setStaffPageIndex(1) }}><option>All roles</option>{staffRoles.map((role) => <option key={role}>{role}</option>)}</select>
        <label className="sr-only" htmlFor="staff-status-filter">Filter by account status</label>
        <select id="staff-status-filter" className="filter-select w-full sm:w-auto" value={staffStatusFilter} onChange={(event) => { setStaffStatusFilter(event.target.value); setStaffPageIndex(1) }}><option>All statuses</option><option>Active</option><option>Pending activation</option><option>Suspended</option></select>
        <span className="text-[10px] text-[#838A85] sm:ml-auto">{filteredStaff.length} results</span>
      </div>
      <section className="surface-card overflow-hidden">
        <div className="border-b border-[#EDEDE7] px-5 py-4 sm:px-6">
          <h3 className="text-sm font-semibold text-[#202623]">Staff directory</h3>
          <p className="mt-1 text-[11px] text-[#838A85]">{filteredStaff.length} of {staff.length} staff members</p>
        </div>
        {filteredStaff.length ? (
          <>
            <div className="divide-y divide-[#F0F0EB] sm:hidden">
              {visibleStaff.map((member) => {
                const jobsForMember = assignedJobs(member)
                return (
                  <article key={member.id} className="flex flex-col gap-3 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-semibold text-[#252C28]">{member.name}</p>
                        <p className="mt-0.5 text-[11px] text-[#8A908C]">{member.staffId} · {member.role}</p>
                        <p className="mt-1 break-words text-[11px] text-[#5F6761]">{member.email}</p>
                        <p className="mt-0.5 text-[11px] text-[#8A908C]">{member.phone || "No phone provided"}</p>
                      </div>
                      <StaffRowMenu member={member} canManageStaff={canManageStaff} canIssueQuery={canIssueQuery} onEdit={onEditStaff} onIssueQuery={onIssueQuery} onView={() => onOpenProfile(member.id)} />
                    </div>
                    <dl className="grid grid-cols-2 gap-2 text-[11px] text-[#5F6761]">
                      <div><dt className="text-[9px] font-semibold uppercase tracking-wide text-[#838A85]">Supervisor</dt><dd className="mt-0.5">{member.supervisor || "—"}</dd></div>
                      <div><dt className="text-[9px] font-semibold uppercase tracking-wide text-[#838A85]">Completed / paid</dt><dd className="mt-0.5">{jobsForMember.filter((job) => job.status === "Completed").length} · {jobsForMember.filter((job) => job.paymentStatus === "Paid").length} paid</dd></div>
                    </dl>
                    {canManageStaff ? (
                      <>
                        <label className="sr-only" htmlFor={`staff-status-card-${member.id}`}>Account status for {member.name}</label>
                        <select id={`staff-status-card-${member.id}`} className="status-select w-full max-w-none" data-status={member.status} value={member.status} onChange={(event) => onUpdateStaff(member.id, event.target.value as StaffRecord["status"])}><option>Active</option><option>Pending activation</option><option>Suspended</option></select>
                      </>
                    ) : (
                      <span className="status-badge self-start" data-status={member.status}>{member.status}</span>
                    )}
                  </article>
                )
              })}
            </div>
            <div className="hidden overflow-x-auto sm:block">
              <table className="data-table min-w-[1080px]">
                <thead>
                  <tr>
                    <th>Staff</th>
                    <th>Contact</th>
                    <th>Role</th>
                    <th>Supervisor</th>
                    <th>Completed</th>
                    <th>Paid</th>
                    <th>Unpaid</th>
                    <th>Queries</th>
                    <th>Account status</th>
                    <th className="w-12"><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {visibleStaff.map((member) => {
                    const jobsForMember = assignedJobs(member)
                    return (
                      <tr key={member.id}>
                        <td><span className="font-semibold text-[#252C28]">{member.name}</span><span className="mt-1 block text-[11px] text-[#8A908C]">{member.staffId}</span></td>
                        <td><span>{member.email}</span><span className="mt-1 block text-[11px] text-[#8A908C]">{member.phone || "No phone provided"}</span></td>
                        <td>{member.role}</td>
                        <td>{member.supervisor || "—"}</td>
                        <td>{jobsForMember.filter((job) => job.status === "Completed").length}</td>
                        <td>{jobsForMember.filter((job) => job.paymentStatus === "Paid").length}</td>
                        <td>{jobsForMember.filter((job) => job.paymentStatus === "Unpaid").length}</td>
                        <td>{queries.filter((query) => query.staffId === member.id && query.status === "Approved").length}</td>
                        <td>{canManageStaff ? <><label className="sr-only" htmlFor={`staff-status-${member.id}`}>Account status for {member.name}</label><select id={`staff-status-${member.id}`} className="status-select" data-status={member.status} value={member.status} onChange={(event) => onUpdateStaff(member.id, event.target.value as StaffRecord["status"])}><option>Active</option><option>Pending activation</option><option>Suspended</option></select></> : <span className="status-badge" data-status={member.status}>{member.status}</span>}</td>
                        <td><StaffRowMenu member={member} canManageStaff={canManageStaff} canIssueQuery={canIssueQuery} onEdit={onEditStaff} onIssueQuery={onIssueQuery} onView={() => onOpenProfile(member.id)} /></td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <EmptyPanel icon={UsersRound} title="No staff members yet" description="Add a staff member. They receive an email with a link to choose a password. There is no public sign-up." action={canCreate ? { label: "Add staff", onClick: () => onCreate("staff") } : undefined} />
        )}
      </section>
      {profileStaff && (
        <StaffProfileDialog
          member={profileStaff}
          jobs={jobs}
          catalog={catalog}
          movements={movements}
          damageReports={damageReports}
          payments={payments}
          reports={reports}
          queries={queries}
          loans={loans}
          onClose={onCloseProfile}
        />
      )}
      <PaginationBar page={Math.min(staffPageIndex, pageCount)} pageCount={pageCount} onPageChange={setStaffPageIndex} />
      <p className="text-[11px] text-[#878E89]">Suspending an account blocks further access until it is set back to Active.</p>
    </div>
  )
}

export function ModuleView({ page, jobs, staff, catalog, movements, damageReports, payments, reports, onCreate, canCreate = true, onImportPayments, pendingPayoutCount = 0, onOpenPayouts, onUpdateStaff, onEditStaff, canManageStaff = false, viewer, showCompanySettings = false, onCompanySettingsSaved, notices = [], onMarkNoticeRead, onMarkAllNoticesRead, onDeleteNotice, onDeleteAllNotices, queries = [], loans = [], canIssueQuery = false, onIssueQuery }: ModuleViewProps) {
  const company = useCompanySettings()
  const [importPaymentsOpen, setImportPaymentsOpen] = useState(false)
  const [staffSearch, setStaffSearch] = useState("")
  const [staffRoleFilter, setStaffRoleFilter] = useState("All roles")
  const [staffStatusFilter, setStaffStatusFilter] = useState("All statuses")
  const [staffPageIndex, setStaffPageIndex] = useState(1)
  const [profileStaffId, setProfileStaffId] = useState<string | null>(null)
  const filteredStaff = staff.filter((member) => `${member.name} ${member.email} ${member.staffId} ${member.department}`.toLowerCase().includes(staffSearch.trim().toLowerCase()) && (staffRoleFilter === "All roles" || member.role === staffRoleFilter) && (staffStatusFilter === "All statuses" || member.status === staffStatusFilter))
  const pageCount = Math.max(1, Math.ceil(filteredStaff.length / 8))
  const visibleStaff = filteredStaff.slice((Math.min(staffPageIndex, pageCount) - 1) * 8, Math.min(staffPageIndex, pageCount) * 8)
  const profileStaff = staff.find((member) => member.id === profileStaffId)
  if (page === "overview" || page === "jobs" || page === "reports" || page === "activity" || page === "payouts" || page === "queries" || page === "loans" || page === "materials" || page === "issuance" || page === "returns" || page === "damage" || page === "ledger") return null
  const config = configuration[page]
  const heading = <Heading title={page === "payments" ? `${company.name} payments` : config.title} kicker={page === "payments" ? `PAYMENT TRACKING · ${company.currency}` : config.kicker} description={config.description} action={canCreate ? config.action : undefined} extra={page === "payments" && canCreate ? <>
    {onImportPayments ? <button type="button" className="button-secondary" onClick={() => setImportPaymentsOpen(true)}><Upload size={16} /> Import payments</button> : null}
    {pendingPayoutCount > 0 && onOpenPayouts ? <button type="button" className="button-secondary" onClick={onOpenPayouts}>View pending payouts{pendingPayoutCount ? ` (${pendingPayoutCount})` : ""}</button> : null}
  </> : undefined} onCreate={onCreate} />

  if (page === "staff") return (
    <StaffDirectory
      heading={heading}
      staff={staff}
      jobs={jobs}
      queries={queries ?? []}
      loans={loans ?? []}
      filteredStaff={filteredStaff}
      visibleStaff={visibleStaff}
      staffSearch={staffSearch}
      staffRoleFilter={staffRoleFilter}
      staffStatusFilter={staffStatusFilter}
      staffPageIndex={staffPageIndex}
      pageCount={pageCount}
      canManageStaff={canManageStaff}
      canCreate={canCreate}
      canIssueQuery={canIssueQuery}
      onCreate={onCreate}
      onUpdateStaff={onUpdateStaff}
      onEditStaff={onEditStaff}
      onIssueQuery={onIssueQuery}
      setStaffSearch={setStaffSearch}
      setStaffRoleFilter={setStaffRoleFilter}
      setStaffStatusFilter={setStaffStatusFilter}
      setStaffPageIndex={setStaffPageIndex}
      profileStaff={profileStaff}
      catalog={catalog}
      movements={movements}
      damageReports={damageReports}
      payments={payments}
      reports={reports}
      onCloseProfile={() => setProfileStaffId(null)}
      onOpenProfile={(id) => setProfileStaffId(id)}
    />
  )

  if (page === "payments") return <div className="flex flex-col gap-5">{heading}{importPaymentsOpen && onImportPayments && <PaymentImportDialog jobs={jobs} staff={staff} companyName={company.name} onClose={() => setImportPaymentsOpen(false)} onImport={onImportPayments} />}<div className={`grid grid-cols-1 gap-3 sm:grid-cols-2 ${canCreate ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}><SmallMetric label="Payment records" value={payments.length} /><SmallMetric label="Paid jobs" value={new Set(payments.filter((entry) => entry.status === "Paid").map((entry) => entry.jobId || entry.primary)).size} /><SmallMetric label="Paid to staff" value={formatMoney(payments.reduce((sum, entry) => sum + (entry.amountKobo ?? 0) / 100, 0), company.currency)} />{canCreate ? <SmallMetric label="Awaiting remaining 20%" value={jobs.filter((job) => job.clientPaymentShare === "80%").length} /> : null}</div><PaymentsHistory payments={payments} jobs={jobs} canCreate={canCreate} company={company} onCreate={() => onCreate("payment")} /></div>


  if (page === "notifications") {
    return (
      <NotificationsInbox
        heading={heading}
        notices={notices}
        onMarkNoticeRead={onMarkNoticeRead}
        onMarkAllNoticesRead={onMarkAllNoticesRead}
        onDeleteNotice={onDeleteNotice}
        onDeleteAllNotices={onDeleteAllNotices}
      />
    )
  }

  return <div className="flex flex-col gap-5">{heading}{viewer && <StaffProfilePanel member={viewer} jobs={jobs} catalog={catalog} movements={movements} damageReports={damageReports} payments={payments} reports={reports} queries={queries} loans={loans} allowPasswordChange />}{showCompanySettings && onCompanySettingsSaved && <CompanySettingsCard settings={company} onSaved={onCompanySettingsSaved} />}</div>
}

function NotificationsInbox({
  heading,
  notices,
  onMarkNoticeRead,
  onMarkAllNoticesRead,
  onDeleteNotice,
  onDeleteAllNotices,
}: {
  heading: ReactNode
  notices: WorkspaceNotice[]
  onMarkNoticeRead?: (id: string) => void
  onMarkAllNoticesRead?: () => void
  onDeleteNotice?: (id: string) => void
  onDeleteAllNotices?: () => void
}) {
  const unread = notices.filter((entry) => !entry.readAt).length
  const [pending, setPending] = useState<{ kind: "one"; notice: WorkspaceNotice } | { kind: "all" } | null>(null)

  useEffect(() => {
    if (!pending) return
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setPending(null)
    }
    document.addEventListener("keydown", closeOnEscape)
    return () => document.removeEventListener("keydown", closeOnEscape)
  }, [pending])

  function confirmDelete() {
    if (pending?.kind === "one") onDeleteNotice?.(pending.notice.id)
    if (pending?.kind === "all") onDeleteAllNotices?.()
    setPending(null)
  }

  return (
    <div className="flex flex-col gap-5">
      {heading}
      <section className="surface-card">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EDEDE7] px-5 py-4 sm:px-6">
          <div>
            <h3 className="text-sm font-semibold text-[#202623]">Your inbox</h3>
            <p className="mt-1 text-[11px] text-[#838A85]">{unread} unread · {notices.length} total</p>
          </div>
          {notices.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2">
              {unread > 0 ? <button type="button" className="button-secondary !min-h-8" onClick={onMarkAllNoticesRead}>Mark all read</button> : null}
              <button type="button" className="button-secondary !min-h-8" onClick={() => setPending({ kind: "all" })}>Clear inbox</button>
            </div>
          ) : null}
        </div>
        {notices.length ? (
          <div className="flex flex-col divide-y divide-[#F0F0EB] px-5 sm:px-6">
            {notices.map((entry) => {
              const read = Boolean(entry.readAt)
              return (
                <div key={entry.id} className={`flex items-start gap-2 py-4 ${read ? "opacity-70" : ""}`}>
                  <button type="button" onClick={() => onMarkNoticeRead?.(entry.id)} className="flex min-w-0 flex-1 items-start gap-3 text-left">
                    <span className={`mt-1 flex size-8 shrink-0 items-center justify-center rounded-full ${read ? "bg-[#F7F6F1] text-[#69716B]" : "bg-primary/10 text-primary"}`}><Bell size={14} /></span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-[#313834]">{entry.title}</p>
                      <p className="mt-1 text-[11px] text-[#838A85]">{entry.detail}</p>
                    </div>
                    <time className="shrink-0 text-[10px] text-[#9A9F9B]">{new Date(entry.date).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}</time>
                  </button>
                  <button type="button" className="icon-button mt-0.5" aria-label={`Delete notification: ${entry.title}`} onClick={() => setPending({ kind: "one", notice: entry })}>
                    <Trash2 size={14} />
                  </button>
                </div>
              )
            })}
          </div>
        ) : (
          <EmptyPanel icon={Bell} title="You are all caught up" description="Nothing in your inbox yet. Company-wide history is on the activity log." />
        )}
      </section>
      {pending && createPortal(
        <div className="dialog-scrim dialog-scrim-raised" onMouseDown={(event) => { if (event.target === event.currentTarget) setPending(null) }}>
          <section role="dialog" aria-modal="true" aria-labelledby="delete-notice-title" className="dialog-panel w-full max-w-[400px]">
            <div className="flex items-start justify-between gap-4 border-b border-[#EAEAE3] px-5 py-4">
              <div>
                <p className="section-kicker">NOTIFICATIONS</p>
                <h2 id="delete-notice-title" className="mt-1 text-lg font-semibold tracking-[-0.035em] text-foreground">
                  {pending.kind === "all" ? "Clear inbox?" : "Delete notification?"}
                </h2>
                <p className="mt-1 text-[11px] text-[#838A85]">
                  {pending.kind === "all"
                    ? `This removes all ${notices.length} ${notices.length === 1 ? "notification" : "notifications"} from your inbox. It cannot be undone.`
                    : "This removes the notification from your inbox. It cannot be undone."}
                </p>
                {pending.kind === "one" ? <p className="mt-2 text-xs font-medium text-[#303733]">{pending.notice.title}</p> : null}
              </div>
              <button type="button" onClick={() => setPending(null)} className="icon-button" aria-label="Cancel delete"><X size={17} /></button>
            </div>
            <div className="dialog-actions">
              <button type="button" className="button-secondary" onClick={() => setPending(null)}>Cancel</button>
              <button type="button" className="button-primary" onClick={confirmDelete}>{pending.kind === "all" ? "Clear inbox" : "Delete"}</button>
            </div>
          </section>
        </div>,
        document.body,
      )}
    </div>
  )
}

function SmallMetric({ label, value }: { label: string; value: number | string }) {
  return <div className="surface-card p-4 sm:p-5"><p className="text-[11px] font-medium text-[#737A75]">{label}</p><p className="mt-2 text-[25px] font-semibold leading-none tracking-[-0.05em] text-foreground">{value}</p><p className="mt-2 text-[10px] text-[#8A908C]">Workspace totals</p></div>
}

