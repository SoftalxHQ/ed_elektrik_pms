"use client"

import { Bell, Menu, Search, X } from "lucide-react"
import { usePathname, useRouter } from "next/navigation"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { CreateRecordDialog, type RecordKind, type RecordSave, type ReportStatus, type SessionRecord } from "./create-record-dialog"
import { StaffDialog } from "./staff-dialog"
import { can } from "@/lib/permissions"
import { Sidebar, canOpenPage, isPageKey, type PageKey } from "./sidebar"
import { AccountMenu } from "./account-menu"
import { Dashboard } from "./dashboard"
import { InstallerJobReports } from "./installer-job-reports"
import { NewJobReportDialog, type JobReportSource, type NewJobReportSave } from "./new-job-report-dialog"
import { ActivityLog, type ActivityEvent } from "./activity-log"
import { InstallerWorkspace } from "./installer-workspace"
import { JobsView } from "./jobs-view"
import type { JobImportResult } from "./job-import-dialog"
import { ModuleView } from "./module-view"
import { PayoutsWorkspace, type PendingPayouts } from "./payouts-workspace"
import { LoansWorkspace } from "./loans-workspace"
import { QueriesWorkspace } from "./queries-workspace"
import { ReportsWorkspace } from "./reports-workspace"
import type { PaymentImportResult } from "./payment-import-dialog"
import { InventoryWorkspace } from "./inventory-workspace"
import { WAREHOUSE_LOCATION, getLocationBalance, getMaterialBalances } from "./inventory-ledger"
import type { DamageReport, DamageStatus, MaterialRecord, StaffLoan, StaffQuery, StaffRecord, JobRecord, JobStatus, StaffRole, StockMovement } from "./types"
import { useToast } from "./app-toast"
import { api, ApiError, errorMessage, tryGet } from "@/lib/api"
import { findJobByFn } from "@/lib/job-fn"
import { clearToken, getToken, type AuthUser } from "@/lib/auth"
import { applyCompanyTheme } from "@/lib/company-theme"
import { defaultCompanySettings, normalizeCompanySettings, type CompanySettings } from "@/lib/company-settings"
import { CompanySettingsProvider } from "./company-settings-context"
import { newId } from "@/lib/utils"
import { mapNotifications, type ApiNotification, type WorkspaceNotice } from "@/lib/workspace-notices"
import {
  mapMaterial,
  mapPayment,
  mapReport,
  mapStaff,
  materialCodeFrom,
  requiredText,
  type ApiDamage,
  type ApiJob,
  type ApiMaterial,
  type ApiMovement,
  type ApiPayment,
  type ApiReport,
  type ApiStaff,
} from "@/lib/mappers"

const pageLabels: Record<PageKey, string> = {
  overview: "Overview",
  jobs: "Jobs",
  staff: "Staff",
  materials: "Material catalogue",
  issuance: "Material issuance",
  returns: "Material returns",
  damage: "Damage reports",
  queries: "Staff queries",
  loans: "Loans",
  ledger: "Stock ledger",
  payments: "Payments",
  payouts: "Pending payouts",
  reports: "Reports & analytics",
  notifications: "Notifications",
  activity: "Activity log",
  settings: "Settings",
}

function pageHref(page: PageKey) {
  return page === "overview" ? "/" : `/${page}`
}

export function payoutImportToast(result: PaymentImportResult) {
  const parts: string[] = []
  if (result.imported > 0) {
    parts.push(`${result.imported} pending payout ${result.imported === 1 ? "line" : "lines"} queued`)
  }
  if ((result.clientEighty ?? 0) > 0) {
    parts.push(`${result.clientEighty} ${result.clientEighty === 1 ? "job" : "jobs"} marked 80% received`)
  }
  if ((result.clientRemainder ?? 0) > 0) {
    parts.push(`${result.clientRemainder} ${result.clientRemainder === 1 ? "job" : "jobs"} completed to 100%`)
  }
  return parts.length ? parts.join(" · ") : "No new payouts or client shares to record"
}

function pageFromLocation(pathname: string, search = ""): PageKey {
  const fromQuery = new URLSearchParams(search).get("view")
  if (isPageKey(fromQuery)) return fromQuery
  const segment = pathname.replace(/^\//, "").split("/")[0]
  if (!segment) return "overview"
  if (segment === "imports") return "jobs"
  return isPageKey(segment) ? segment : "overview"
}

export function PmsApp() {
  const router = useRouter()
  const pathname = usePathname()
  const { success } = useToast()
  const [user, setUser] = useState<AuthUser | null>(null)
  const [loadError, setLoadError] = useState("")
  const [bootError, setBootError] = useState("")
  const [activePage, setActivePage] = useState<PageKey>("overview")
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [search, setSearch] = useState("")
  const [dialogKind, setDialogKind] = useState<Exclude<RecordKind, "staff"> | null>(null)
  const [staffDialog, setStaffDialog] = useState<StaffRecord | null | undefined>(undefined)
  const [inventoryLaunch, setInventoryLaunch] = useState<"consume" | "return" | null>(null)
  const [reportJobFn, setReportJobFn] = useState("")
  const [reportInitialStatus, setReportInitialStatus] = useState<ReportStatus>("In Progress")
  const [jobReportOpen, setJobReportOpen] = useState(false)
  const [jobReportSource, setJobReportSource] = useState<JobReportSource>("existing")
  const [jobs, setJobs] = useState<JobRecord[]>([])
  const [staff, setStaff] = useState<StaffRecord[]>([])
  const [roleAudit, setRoleAudit] = useState<{ id: string; staffName: string; from: string; to: string; changedAt: string }[]>([])
  const [catalog, setCatalog] = useState<MaterialRecord[]>([])
  const [movements, setMovements] = useState<StockMovement[]>([])
  const [damageReports, setDamageReports] = useState<DamageReport[]>([])
  const [staffQueries, setStaffQueries] = useState<StaffQuery[]>([])
  const [staffLoans, setStaffLoans] = useState<StaffLoan[]>([])
  const [queryIssueStaffId, setQueryIssueStaffId] = useState("")
  const [payments, setPayments] = useState<SessionRecord[]>([])
  const [pendingPayouts, setPendingPayouts] = useState<PendingPayouts>({ groups: [], pendingCount: 0 })
  const [reports, setReports] = useState<SessionRecord[]>([])
  const [activityEvents, setActivityEvents] = useState<ActivityEvent[]>([])
  const [notices, setNotices] = useState<WorkspaceNotice[]>([])
  const [companySettings, setCompanySettings] = useState<CompanySettings>(defaultCompanySettings)

  const isFieldScoped = Boolean(user && !can(user, "staff.view"))
  const isFieldOverview = Boolean(user && can(user, "reports.create") && !can(user, "jobs.manage"))
  const isInstallerView = isFieldScoped || isFieldOverview
  const activeInstaller = useMemo(() => {
    if (!user) return undefined
    return staff.find((member) => member.id === user.id) ?? staffFromUser(user)
  }, [staff, user])

  const jobCount = jobs.length
  const visibleJobs = useMemo(() => {
    if (!isInstallerView) return jobs
    if (!activeInstaller) return []
    return jobs.filter((job) => job.staffIds?.includes(activeInstaller.id) || job.staff.split(",").some((name) => name.trim().toLowerCase() === activeInstaller.name.toLowerCase()))
  }, [activeInstaller, isInstallerView, jobs])
  const visibleReports = useMemo(() => reports.filter((record) => !isInstallerView || Boolean(activeInstaller && record.staffId === activeInstaller.id)), [activeInstaller, isInstallerView, reports])
  const visiblePayments = useMemo(() => payments.filter((record) => !isInstallerView || Boolean(activeInstaller && record.staffId === activeInstaller.id)), [activeInstaller, isInstallerView, payments])
  const visibleDamageReports = useMemo(() => damageReports.filter((report) => !isInstallerView || Boolean(activeInstaller && report.staffId === activeInstaller.id)), [activeInstaller, damageReports, isInstallerView])
  const visibleQueries = useMemo(() => staffQueries.filter((query) => !isInstallerView || Boolean(activeInstaller && query.staffId === activeInstaller.id)), [activeInstaller, isInstallerView, staffQueries])
  const visibleLoans = useMemo(() => staffLoans.filter((loan) => !isInstallerView || Boolean(activeInstaller && loan.staffId === activeInstaller.id)), [activeInstaller, isInstallerView, staffLoans])
  const pendingQueryCount = (isFieldScoped ? staffQueries.filter((query) => query.staffId === user?.id) : staffQueries).filter((query) => query.status === "Awaiting response" || query.status === "Responded").length
  const unreadNoticeCount = notices.filter((notice) => !notice.readAt).length
  const reload = useCallback(async () => {
    const [nextJobs, nextStaff, nextMaterials, nextMovements, nextDamage, nextPayments, nextReports, nextActivity, nextNotices, nextSettings, nextPayouts, nextQueries, nextLoans] = await Promise.all([
      tryGet<ApiJob[]>("/jobs", []),
      tryGet<ApiStaff[]>("/staff", []),
      tryGet<ApiMaterial[]>("/materials", []),
      tryGet<ApiMovement[]>("/inventory/movements", []),
      tryGet<ApiDamage[]>("/damage-reports", []),
      tryGet<ApiPayment[]>("/payments", []),
      tryGet<ApiReport[]>("/reports", []),
      tryGet<ActivityEvent[]>("/activity", []),
      tryGet<ApiNotification[]>("/notifications", []),
      tryGet<CompanySettings>("/settings", defaultCompanySettings),
      tryGet<PendingPayouts>("/payouts/pending", { groups: [], pendingCount: 0 }),
      tryGet<StaffQuery[]>("/queries", []),
      tryGet<StaffLoan[]>("/loans", []),
    ])
    const mappedStaff = nextStaff.map((member) => mapStaff(member, nextStaff))
    setJobs(nextJobs)
    setStaff(mappedStaff)
    setCatalog(nextMaterials.map(mapMaterial))
    setMovements(nextMovements)
    setDamageReports(nextDamage)
    setPayments(nextPayments.map(mapPayment))
    setReports(nextReports.map(mapReport))
    setActivityEvents(nextActivity)
    setNotices(mapNotifications(nextNotices))
    const loadedSettings = normalizeCompanySettings(nextSettings)
    setCompanySettings(loadedSettings)
    applyCompanyTheme(loadedSettings)
    setPendingPayouts(nextPayouts)
    setStaffQueries(nextQueries)
    setStaffLoans(nextLoans)
  }, [])
  const refresh = useCallback(() => {
    void reload().catch(() => undefined)
  }, [reload])

  useEffect(() => {
    document.title = `${companySettings.name} PMS | Project Operations`
  }, [companySettings.name])

  useEffect(() => {
    if (!getToken()) {
      router.replace("/login")
      return
    }
    let cancelled = false
    ;(async () => {
      try {
        const me = await api<AuthUser>("/me")
        if (cancelled) return
        const page = pageFromLocation(window.location.pathname, window.location.search)
        const allowed = canOpenPage(me, page) ? page : "overview"
        setUser(me)
        setActivePage(allowed)
        const href = pageHref(allowed)
        if (window.location.pathname !== href || window.location.search) {
          router.replace(href)
        }
        await reload()
      } catch (error) {
        if (cancelled) return
        if (error instanceof ApiError && error.status === 401) {
          router.replace("/login")
          return
        }
        setBootError(errorMessage(error))
      }
    })()
    return () => {
      cancelled = true
    }
  }, [reload, router])

  const skipPathRefresh = useRef(true)
  useEffect(() => {
    if (!user) return
    const page = pageFromLocation(pathname, typeof window === "undefined" ? "" : window.location.search)
    if (canOpenPage(user, page)) {
      setActivePage(page)
      if (skipPathRefresh.current) {
        skipPathRefresh.current = false
        return
      }
      refresh()
      return
    }
    skipPathRefresh.current = false
    setActivePage("overview")
    if (pathname !== "/") router.replace("/")
  }, [pathname, refresh, router, user])

  useEffect(() => {
    if (!user) return
    function onVisible() {
      if (document.visibilityState === "visible") refresh()
    }
    window.addEventListener("focus", refresh)
    document.addEventListener("visibilitychange", onVisible)
    return () => {
      window.removeEventListener("focus", refresh)
      document.removeEventListener("visibilitychange", onVisible)
    }
  }, [refresh, user])

  function openPage(page: PageKey) {
    if (user && !canOpenPage(user, page)) return
    if (page !== "queries") setQueryIssueStaffId("")
    setActivePage(page)
    const href = pageHref(page)
    if (pathname !== href) router.push(href)
    else refresh()
    setSearch("")
    setMobileMenuOpen(false)
  }

  async function markNoticeRead(id: string) {
    const current = notices.find((notice) => notice.id === id)
    if (!current || current.readAt) return
    const updated = await api<ApiNotification>(`/notifications/${id}/read`, { method: "PATCH" })
    setNotices((rows) =>
      rows.map((notice) =>
        notice.id === id ? { ...notice, readAt: updated.readAt } : notice,
      ),
    )
  }

  async function markAllNoticesRead() {
    if (!notices.some((notice) => !notice.readAt)) return
    const rows = await api<ApiNotification[]>("/notifications/read-all", { method: "POST" })
    setNotices(mapNotifications(rows))
  }

  async function deleteNotice(id: string) {
    await api(`/notifications/${id}`, { method: "DELETE" })
    setNotices((rows) => rows.filter((notice) => notice.id !== id))
  }

  async function deleteAllNotices() {
    if (!notices.length) return
    const rows = await api<ApiNotification[]>("/notifications", { method: "DELETE" })
    setNotices(mapNotifications(rows))
  }

  async function saveRecord(record: RecordSave) {
    switch (record.kind) {
      case "job": {
        await api("/jobs", {
          method: "POST",
          body: JSON.stringify({
            fn: record.value.fn,
            customer: record.value.customer,
            phone: requiredText(record.value.phone),
            location: requiredText(record.value.location, "Not specified"),
            type: requiredText(record.value.type, "Installation"),
            scheduledDate: record.value.scheduledDate || new Date().toISOString().slice(0, 10),
            staffIds: record.value.staffIds,
            paymentAmountKobo: record.value.paymentAmountKobo ?? null,
            status: record.value.status,
          }),
        })
        break
      }
      case "staff": {
        await api("/staff", {
          method: "POST",
          body: JSON.stringify({
            name: record.value.name,
            email: record.value.email,
            phone: requiredText(record.value.phone),
            address: record.value.address,
            staffId: record.value.staffId || undefined,
            role: record.value.role,
            department: record.value.department,
            jobTitle: record.value.jobTitle,
            employmentDate: record.value.employmentDate,
            password: record.password || undefined,
            status: record.value.status,
            permissions: record.value.permissions,
          }),
        })
        break
      }
      case "material": {
        await api("/materials", {
          method: "POST",
          body: JSON.stringify({
            name: record.value.name,
            code: materialCodeFrom(record.value.name, record.value.code),
            category: record.value.category,
            unit: record.value.unit,
            description: record.value.description,
            reorderThreshold: record.value.reorderThreshold,
            active: true,
          }),
        })
        break
      }
      case "payment": {
        if (!record.value.staffId) throw new Error("Select a staff member.")
        await api("/payments", {
          method: "POST",
          body: JSON.stringify({
            workCode: record.value.primary,
            staffId: record.value.staffId,
            amountKobo: record.value.amountKobo,
            paymentDate: record.value.paymentDate,
            paymentSource: requiredText(record.value.paymentSource ?? "", "Not specified"),
            reference: record.value.reference || undefined,
            clientShare: record.value.clientShare,
          }),
        })
        break
      }
      case "report": {
        const job = jobs.find((entry) => entry.fn.toLowerCase() === record.value.primary.toLowerCase())
        if (!job) throw new Error("Select an existing installation FN.")
        await api("/reports", {
          method: "POST",
          body: JSON.stringify({
            jobId: job.id,
            staffId: record.value.staffId || (isInstallerView ? user?.id : job.staffIds?.[0]),
            status: record.value.status,
            materialsUsed: record.value.materialsUsed,
            challenges: record.value.challenges,
            remarks: [record.value.detail, record.value.remarks].filter(Boolean).join("\n"),
          }),
        })
        break
      }
      default:
        throw new Error("This form is no longer used. Record usage and damage from inventory.")
    }
    await reload()
    setDialogKind(null)
    success(record.kind === "job" ? "Job created" : record.kind === "staff" ? "Staff member added" : record.kind === "material" ? "Material added" : record.kind === "payment" ? "Payment recorded" : "Job report submitted")
  }

  async function importJobs(input: {
    filename: string
    rows: { fn: string; customer: string; status?: JobStatus; paymentStatus?: JobRecord["paymentStatus"]; installer?: string; location?: string }[]
  }): Promise<JobImportResult> {
    const result = await api<JobImportResult>("/jobs/import", {
      method: "POST",
      body: JSON.stringify(input),
    })
    await reload()
    success(`${result.created} ${result.created === 1 ? "job" : "jobs"} imported`)
    return result
  }

  async function importPayments(input: { filename: string; fns: string[]; clientShareByFn: Record<string, "80" | "20"> }): Promise<PaymentImportResult> {
    const result = await api<PaymentImportResult>("/payouts/import", {
      method: "POST",
      body: JSON.stringify(input),
    })
    await reload()
    success(payoutImportToast(result))
    return result
  }

  async function payStaffPayout(input: { staffId: string; amountKobo: number; paymentDate: string; paymentSource: string; reference?: string; loanDeductionKobo?: number }) {
    await api(`/payouts/${input.staffId}/pay`, {
      method: "POST",
      body: JSON.stringify({
        amountKobo: input.amountKobo,
        paymentDate: input.paymentDate,
        paymentSource: input.paymentSource,
        reference: input.reference,
        loanDeductionKobo: input.loanDeductionKobo,
      }),
    })
    await reload()
    success("Payout recorded")
  }

  async function updateJobStatus(id: string, status: JobStatus) {
    try {
      await api(`/jobs/${id}/status`, { method: "PATCH", body: JSON.stringify({ status }) })
      await reload()
      success("Job status updated")
    } catch (error) {
      setLoadError(errorMessage(error))
    }
  }

  async function updateStaffStatus(id: string, status: StaffRecord["status"]) {
    try {
      await api(`/staff/${id}/status`, { method: "PATCH", body: JSON.stringify({ status }) })
      await reload()
      success("Staff status updated")
    } catch (error) {
      setLoadError(errorMessage(error))
    }
  }

  async function receiveStock(input: { notes: string; items: { materialId: string; quantity: number }[] }) {
    try {
      await api("/inventory/receipts", { method: "POST", body: JSON.stringify(input) })
      await reload()
      success("Stock receipt recorded")
      return ""
    } catch (error) {
      return errorMessage(error)
    }
  }

  async function issueMaterials(input: { staffId: string; fn: string; notes: string; items: { materialId: string; quantity: number }[] }) {
    try {
      await api("/inventory/issuances", { method: "POST", body: JSON.stringify({ ...input, fn: input.fn || undefined }) })
      await reload()
      success("Issuance recorded")
      return ""
    } catch (error) {
      return errorMessage(error)
    }
  }

  async function transferMaterials(input: { fromStaffId: string; toStaffId: string; notes: string; items: { materialId: string; quantity: number }[] }) {
    try {
      await api("/inventory/transfers", { method: "POST", body: JSON.stringify(input) })
      await reload()
      success("Transfer recorded")
      return ""
    } catch (error) {
      return errorMessage(error)
    }
  }

  async function saveNewJobReport(input: NewJobReportSave) {
    if (!user) return "Sign in again to submit this report."
    try {
      let job = findJobByFn(visibleJobs, input.jobFn) ?? findJobByFn(jobs, input.jobFn)
      if (input.newJob) {
        job = await api("/jobs", {
          method: "POST",
          body: JSON.stringify({
            fn: input.jobFn,
            customer: input.newJob.customer,
            phone: requiredText(input.newJob.phone, "Not provided"),
            location: requiredText(input.newJob.location, "Not specified"),
            type: requiredText(input.newJob.type, "Installation"),
            scheduledDate: input.newJob.scheduledDate || new Date().toISOString().slice(0, 10),
            staffIds: [user.id],
            status: "Assigned",
          }),
        })
      }
      if (!job) return "Select an assigned job, or create a new job first."
      if (job.status === "Completed") return "This job is already completed."
      await api("/inventory/consumptions", {
        method: "POST",
        body: JSON.stringify({
          staffId: user.id,
          fn: job.fn,
          notes: input.work,
          items: input.items,
        }),
      })
      await api("/reports", {
        method: "POST",
        body: JSON.stringify({
          jobId: job.id,
          staffId: user.id,
          status: input.status,
          materialsUsed: input.materialsUsed,
          challenges: input.challenges,
          remarks: [input.work, input.remarks].filter(Boolean).join("\n"),
        }),
      })
      await reload()
      success("Job report submitted")
      return ""
    } catch (error) {
      return errorMessage(error)
    }
  }

  async function consumeMaterials(input: { staffId: string; fn: string; notes: string; items: { materialId: string; quantity: number }[] }) {
    try {
      await api("/inventory/consumptions", {
        method: "POST",
        body: JSON.stringify({
          ...input,
          staffId: isInstallerView ? user?.id : input.staffId,
          fn: input.fn || undefined,
        }),
      })
      await reload()
      success("Material usage recorded")
      return ""
    } catch (error) {
      return errorMessage(error)
    }
  }

  async function returnMaterials(input: { staffId: string; fn: string; notes: string; items: { materialId: string; quantity: number }[] }) {
    try {
      await api("/inventory/returns", {
        method: "POST",
        body: JSON.stringify({
          ...input,
          staffId: isInstallerView ? user?.id : input.staffId,
          fn: input.fn || undefined,
        }),
      })
      await reload()
      success("Return recorded")
      return ""
    } catch (error) {
      return errorMessage(error)
    }
  }

  async function submitDamageReport(input: { staffId: string; fn: string; materialId: string; quantity: number; category: string; explanation: string }) {
    try {
      await api("/damage-reports", {
        method: "POST",
        body: JSON.stringify({
          ...input,
          staffId: isInstallerView ? user?.id : input.staffId,
          fn: input.fn || undefined,
        }),
      })
      await reload()
      success("Damage report submitted")
      return ""
    } catch (error) {
      return errorMessage(error)
    }
  }

  async function issueStaffQuery(input: { staffId: string; reason: string; loanAmountKobo?: number }) {
    try {
      await api("/queries", { method: "POST", body: JSON.stringify(input) })
      setQueryIssueStaffId("")
      await reload()
      success("Query issued")
    } catch (error) {
      throw new Error(errorMessage(error))
    }
  }

  async function respondToQuery(id: string, response: string) {
    try {
      await api(`/queries/${id}/respond`, { method: "POST", body: JSON.stringify({ response }) })
      await reload()
      success("Response submitted")
    } catch (error) {
      throw new Error(errorMessage(error))
    }
  }

  async function approveQuery(id: string, note?: string) {
    try {
      await api(`/queries/${id}/approve`, { method: "POST", body: JSON.stringify({ note }) })
      await reload()
      success("Query approved")
    } catch (error) {
      throw new Error(errorMessage(error))
    }
  }

  async function recordStaffLoan(input: { staffId: string; reason: string; amountKobo: number }) {
    try {
      await api("/loans", { method: "POST", body: JSON.stringify(input) })
      await reload()
      success("Loan recorded")
    } catch (error) {
      throw new Error(errorMessage(error))
    }
  }

  async function recordLoanRepayment(input: { staffId: string; amountKobo: number; paymentSource: string }) {
    try {
      await api("/loans/repayments", { method: "POST", body: JSON.stringify(input) })
      await reload()
      success("Loan repayment recorded")
    } catch (error) {
      throw new Error(errorMessage(error))
    }
  }

  async function cancelQuery(id: string, note?: string) {
    try {
      await api(`/queries/${id}/cancel`, { method: "POST", body: JSON.stringify({ note }) })
      await reload()
      success("Query cancelled")
    } catch (error) {
      throw new Error(errorMessage(error))
    }
  }

  async function reviewDamageReport(id: string, status: Exclude<DamageStatus, "Pending Approval">, quantity: number, reason: string) {
    try {
      if (status === "Declined") {
        await api(`/damage-reports/${id}/decline`, { method: "POST", body: JSON.stringify({ reason }) })
      } else {
        await api(`/damage-reports/${id}/approve`, { method: "POST", body: JSON.stringify({ quantity, reason }) })
      }
      await reload()
      success(status === "Declined" ? "Damage report declined" : "Damage report approved")
      return ""
    } catch (error) {
      return errorMessage(error)
    }
  }

  function openWorkReport(jobFn = "", status: ReportStatus = "In Progress", source: JobReportSource = "existing") {
    const fn = typeof jobFn === "string" ? jobFn : ""
    if (fn) {
      const job = findJobByFn(visibleJobs, fn)
      if (job?.status === "Completed") return
    }
    setReportJobFn(fn)
    setReportInitialStatus(typeof status === "string" ? status : "In Progress")
    setJobReportSource(fn ? "existing" : source)
    setJobReportOpen(true)
  }

  function onGlobalSearch(value: string) {
    setSearch(value)
    if (value && activePage !== "jobs") openPage("jobs")
  }

  function openConsume() {
    openPage("returns")
    setInventoryLaunch("consume")
  }

  if (!user) {
    if (bootError) {
      return (
        <div className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-background px-6 text-center">
          <p className="max-w-sm text-sm text-[#A44323]">{bootError}</p>
          <p className="max-w-sm text-[11px] text-[#737A75]">If you are on this computer, confirm the API is running. On a phone on the same Wi-Fi, open this computer&apos;s LAN address, not localhost. On pms.edelektrik.com, set NEXT_PUBLIC_API_URL to https://api-v1.edelektrik.com/api.</p>
          <button type="button" className="button-primary" onClick={() => { clearToken(); router.replace("/login") }}>Sign in</button>
        </div>
      )
    }
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-background">
        <div className="brand-mark" aria-hidden="true">
          <span />
          <span />
          <span />
          <span />
        </div>
        <p className="text-sm text-[#737A75]">Loading workspace…</p>
      </div>
    )
  }

  return (
    <CompanySettingsProvider value={companySettings}>
    <div className="pms-app">
      <Sidebar
        companyName={companySettings.name}
        activePage={activePage}
        profileName={user.name}
        profileRole={user.role}
        collapsed={sidebarCollapsed}
        mobileOpen={mobileMenuOpen}
        onNavigate={openPage}
        onToggle={() => setSidebarCollapsed((current) => !current)}
        onCloseMobile={() => setMobileMenuOpen(false)}
        pendingDamageCount={isFieldScoped ? damageReports.filter((entry) => entry.status === "Pending Approval" && entry.staffId === user.id).length : damageReports.filter((entry) => entry.status === "Pending Approval").length}
        pendingQueryCount={pendingQueryCount}
        permissions={user.permissions ?? []}
      />
      <div className={`app-main ${sidebarCollapsed ? "app-main-collapsed" : ""}`}>
        <header className="topbar">
          <div className="flex min-w-0 items-center gap-3">
            <button type="button" aria-label="Open navigation" className="icon-button topbar-nav-toggle lg:hidden" onClick={() => setMobileMenuOpen(true)}><Menu size={19} /></button>
            <div className="min-w-0">
              <p className="hidden items-center gap-2 text-[10px] font-medium tracking-wide text-[#8B918D] sm:flex"><span>{companySettings.name.toUpperCase()} PMS</span><span className="text-[#C2C5C1]">/</span><span className="truncate text-[#5D655F]">{isInstallerView && activePage === "reports" ? "Job reports" : pageLabels[activePage]}</span></p>
              <p className="truncate text-sm font-semibold text-[#252C28] sm:hidden">{isInstallerView && activePage === "reports" ? "Job reports" : pageLabels[activePage]}</p>
            </div>
          </div>
          <div className="topbar-actions">
            <label className="global-search">
              <Search size={15} strokeWidth={1.8} aria-hidden="true" />
              <span className="sr-only">Search jobs</span>
              <input value={search} onChange={(event) => onGlobalSearch(event.target.value)} placeholder="Search by FN or customer" aria-label="Search jobs by FN or customer" />
              {search && <button type="button" className="search-clear" onClick={() => setSearch("")} aria-label="Clear search"><X size={13} /></button>}
            </label>
            <button type="button" onClick={() => openPage("notifications")} className="icon-button topbar-icon relative" aria-label={unreadNoticeCount ? `Open notifications, ${unreadNoticeCount} unread` : "Open notifications"}><Bell size={17} strokeWidth={1.8} />{unreadNoticeCount > 0 && <span className="topbar-bell-count">{unreadNoticeCount > 99 ? "99+" : unreadNoticeCount}</span>}</button>
            <span className="topbar-divider" aria-hidden="true" />
            <AccountMenu name={user.name} role={user.role as StaffRole} email={user.email} onSettings={() => openPage("settings")} />
          </div>
        </header>

        <main className="page-content">
          {loadError && <p role="alert" className="rounded-md border border-[#F2C9BC] bg-[#FFF4F0] px-3 py-2 text-xs text-[#A44323]">{loadError}</p>}
          {activePage === "overview" && isFieldOverview ? (
            <InstallerWorkspace
              member={activeInstaller}
              jobs={visibleJobs}
              reports={visibleReports}
              payments={visiblePayments}
              movements={activeInstaller ? movements.filter((movement) => movement.staffId === activeInstaller.id) : []}
              pendingDamageCount={activeInstaller ? damageReports.filter((report) => report.status === "Pending Approval" && report.staffId === activeInstaller.id).length : 0}
              onOpenJobs={() => openPage("jobs")}
              onOpenReports={() => openPage("reports")}
              onOpenPayments={() => openPage("payments")}
              onOpenLoans={can(user, "loans.view") ? () => openPage("loans") : undefined}
              outstandingLoanKobo={visibleLoans.reduce((sum, loan) => sum + loan.remainingKobo, 0)}
              onCreateReport={openWorkReport}
              onCreateUsage={openConsume}
              onCreateDamage={() => openPage("damage")}
              canCreateReport={can(user, "reports.create")}
              canConsume={can(user, "inventory.consume")}
              canSubmitDamage={can(user, "damage.submit")}
              canViewPayments={can(user, "payments.view")}
            />
          ) : activePage === "overview" ? (
            <Dashboard
              jobs={jobs}
              usageCount={movements.filter((movement) => movement.type === "Consumed on Installation").length}
              amountPaidToStaff={payments.reduce((sum, payment) => sum + (payment.amountKobo ?? 0) / 100, 0)}
              totalStaff={staff.length}
              activeStaff={staff.filter((member) => member.status === "Active").length}
              stockedMaterialLines={catalog.filter((material) => getLocationBalance(movements, material.id, WAREHOUSE_LOCATION) > 0).length}
              custodyMaterialLines={catalog.filter((material) => getMaterialBalances(movements, material.id).staffCustody > 0).length}
              issuedMovementCount={movements.filter((movement) => movement.type === "Issued to Staff").length}
              returnedMovementCount={movements.filter((movement) => movement.type === "Returned to Warehouse").length}
              pendingDamageCount={damageReports.filter((report) => report.status === "Pending Approval").length}
              approvedDamageCount={damageReports.filter((report) => report.status === "Approved").length}
              recentIssuance={movements.filter((movement) => movement.type === "Issued to Staff")}
              pendingDamageReports={damageReports.filter((report) => report.status === "Pending Approval")}
              onCreateJob={can(user, "jobs.manage") ? () => setDialogKind("job") : undefined}
              onOpenJobs={() => openPage("jobs")}
              onOpenPage={openPage}
            />
          ) : activePage === "reports" && isFieldOverview ? (
            <InstallerJobReports
              reports={visibleReports}
              jobs={visibleJobs}
              onCreateReport={(jobFn, source) => openWorkReport(jobFn, "In Progress", source ?? "existing")}
            />
          ) : activePage === "jobs" ? (
            <JobsView jobs={visibleJobs} staff={isFieldScoped ? (activeInstaller ? [activeInstaller.name] : []) : [...new Set(staff.map((member) => member.name))]} search={search} onCreate={() => setDialogKind("job")} onUpdateStatus={updateJobStatus} canManage={can(user, "jobs.manage")} reports={visibleReports} onCreateReport={can(user, "reports.create") ? openWorkReport : undefined} staffDirectory={staff} companyName={companySettings.name} onImportJobs={can(user, "jobs.manage") ? importJobs : undefined} />
          ) : activePage === "reports" && !isFieldOverview ? (
            <ReportsWorkspace />
          ) : activePage === "payouts" ? (
            <PayoutsWorkspace groups={pendingPayouts.groups} onPay={payStaffPayout} />
          ) : activePage === "loans" ? (
            <LoansWorkspace
              loans={visibleLoans}
              staff={staff}
              currentStaffId={user.id}
              canCreate={can(user, "loans.create")}
              onRecord={recordStaffLoan}
              onRepay={recordLoanRepayment}
            />
          ) : activePage === "queries" ? (
            <QueriesWorkspace
              queries={visibleQueries}
              staff={isInstallerView ? (activeInstaller ? [activeInstaller] : []) : staff}
              currentStaffId={user.id}
              canIssue={can(user, "queries.issue")}
              canReview={can(user, "queries.review")}
              initialStaffId={queryIssueStaffId}
              onIssue={issueStaffQuery}
              onRespond={respondToQuery}
              onApprove={approveQuery}
              onCancel={cancelQuery}
            />
          ) : activePage === "activity" ? (
            <ActivityLog events={activityEvents} companyName={companySettings.name} />
          ) : ["materials", "issuance", "returns", "damage", "ledger"].includes(activePage) ? (
            <InventoryWorkspace
              page={activePage as "materials" | "issuance" | "returns" | "damage" | "ledger"}
              materials={catalog}
              staff={isInstallerView ? (activeInstaller ? [activeInstaller] : []) : staff}
              jobs={isInstallerView ? visibleJobs : jobs}
              movements={isInstallerView ? movements.filter((movement) => movement.staffId === activeInstaller?.id) : movements}
              damageReports={isInstallerView ? damageReports.filter((report) => report.staffId === activeInstaller?.id) : damageReports}
              canReviewDamage={can(user, "damage.review")}
              canReceive={can(user, "inventory.receive")}
              canIssue={can(user, "inventory.issue")}
              canTransfer={can(user, "inventory.transfer")}
              canConsume={can(user, "inventory.consume")}
              canReturn={can(user, "inventory.return")}
              canManageMaterials={can(user, "materials.manage")}
              canSubmitDamage={can(user, "damage.submit")}
              launchDialog={inventoryLaunch}
              onLaunchHandled={() => setInventoryLaunch(null)}
              onCreateMaterial={() => setDialogKind("material")}
              onReceive={receiveStock}
              onIssue={issueMaterials}
              onTransfer={transferMaterials}
              onConsume={consumeMaterials}
              onReturn={returnMaterials}
              onSubmitDamage={submitDamageReport}
              onReviewDamage={reviewDamageReport}
            />
          ) : (
            <ModuleView
              page={activePage}
              jobs={visibleJobs}
              staff={isInstallerView ? (activeInstaller ? [activeInstaller] : []) : staff}
              catalog={catalog}
              movements={movements.filter((movement) => !isInstallerView || Boolean(activeInstaller && movement.staffId === activeInstaller.id))}
              damageReports={damageReports.filter((report) => !isInstallerView || Boolean(activeInstaller && report.staffId === activeInstaller.id))}
              damage={[]}
              payments={visiblePayments}
              reports={visibleReports}
              onCreate={(kind) => {
                if (kind === "staff") {
                  setStaffDialog(null)
                  return
                }
                setDialogKind(kind)
              }}
              canCreate={
                (activePage === "staff" && can(user, "staff.manage")) ||
                (activePage === "payments" && can(user, "payments.create")) ||
                (activePage === "reports" && can(user, "reports.create")) ||
                (activePage === "damage" && can(user, "damage.submit"))
              }
              onImportPayments={can(user, "payments.create") ? importPayments : undefined}
              pendingPayoutCount={pendingPayouts.pendingCount}
              onOpenPayouts={() => openPage("payouts")}
              onUpdateStaff={updateStaffStatus}
              onEditStaff={(member) => setStaffDialog(member)}
              canManageStaff={can(user, "staff.manage")}
              onReviewDamage={() => undefined}
              queries={visibleQueries}
              loans={visibleLoans}
              canIssueQuery={can(user, "queries.issue")}
              onIssueQuery={(staffId) => {
                setQueryIssueStaffId(staffId)
                openPage("queries")
              }}
              viewer={activeInstaller}
              showCompanySettings={can(user, "settings.company")}
              onCompanySettingsSaved={(settings) => {
                const next = normalizeCompanySettings(settings)
                setCompanySettings(next)
                applyCompanyTheme(next)
              }}
              notices={notices}
              onMarkNoticeRead={markNoticeRead}
              onMarkAllNoticesRead={markAllNoticesRead}
              onDeleteNotice={deleteNotice}
              onDeleteAllNotices={deleteAllNotices}
            />
          )}
          {!isInstallerView && activePage === "staff" && <section className="surface-card p-4 sm:p-5"><div className="flex items-center justify-between gap-3"><div><h3 className="text-sm font-semibold text-[#202623]">Recent role changes</h3><p className="mt-1 text-[11px] text-[#838A85]">Role updates recorded during this session</p></div><span className="status-badge">{roleAudit.length} changes</span></div>{roleAudit.length ? <div className="mt-3 flex flex-col divide-y divide-[#F0F0EB]">{roleAudit.slice(0, 6).map((entry) => <div key={entry.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-[11px]"><span className="font-medium text-[#303733]">{entry.staffName}</span><span className="text-[#737A75]">{entry.from} → {entry.to}</span><time className="text-[#8A908C]">{new Date(entry.changedAt).toLocaleString("en-GB")}</time></div>)}</div> : <p className="mt-3 text-[11px] text-[#858C87]">Role changes made in this workspace will be listed here.</p>}</section>}
          <footer className="page-footer"><span>{companySettings.name} PMS</span><span>{user.role} · {jobCount} {jobCount === 1 ? "job" : "jobs"}</span></footer>
        </main>
      </div>

      {dialogKind && <CreateRecordDialog kind={dialogKind} jobs={isInstallerView ? visibleJobs : jobs} staff={isInstallerView ? (activeInstaller ? [activeInstaller] : []) : staff} materials={catalog} units={companySettings.units} categories={companySettings.categories} currency={companySettings.currency} currentStaffId={user.id} onClose={() => setDialogKind(null)} onSave={saveRecord} />}
      {jobReportOpen && (
        <NewJobReportDialog
          key={`${jobReportSource}-${reportJobFn}-${reportInitialStatus}`}
          jobs={isInstallerView ? visibleJobs : jobs}
          materials={catalog}
          movements={activeInstaller ? movements.filter((movement) => movement.staffId === activeInstaller.id) : movements}
          member={activeInstaller}
          initialJobFn={reportJobFn}
          initialStatus={reportInitialStatus}
          initialSource={jobReportSource}
          onClose={() => setJobReportOpen(false)}
          onSave={saveNewJobReport}
        />
      )}
      {staffDialog !== undefined && (
        <StaffDialog
          member={staffDialog}
          staff={staff}
          editor={user}
          onClose={() => setStaffDialog(undefined)}
          onSave={async ({ member, password, permissions }) => {
            if (staffDialog) {
              await api(`/staff/${member.id}`, {
                method: "PATCH",
                body: JSON.stringify({
                  name: member.name,
                  email: member.email,
                  phone: requiredText(member.phone),
                  address: member.address,
                  staffId: member.staffId || undefined,
                  role: member.role,
                  department: member.department,
                  jobTitle: member.jobTitle,
                  employmentDate: member.employmentDate,
                  supervisorId: member.supervisorId || null,
                  password: password || undefined,
                  status: member.status,
                  permissions,
                  payoutRateKobo: member.payoutRateKobo ?? null,
                }),
              })
            } else {
              await api("/staff", {
                method: "POST",
                body: JSON.stringify({
                  name: member.name,
                  email: member.email,
                  phone: requiredText(member.phone),
                  address: member.address,
                  staffId: member.staffId || undefined,
                  role: member.role,
                  department: member.department,
                  jobTitle: member.jobTitle,
                  employmentDate: member.employmentDate,
                  supervisorId: member.supervisorId || undefined,
                  status: member.status,
                  permissions,
                  payoutRateKobo: member.payoutRateKobo ?? null,
                }),
              })
            }
            if (staffDialog && staffDialog.role !== member.role) {
              setRoleAudit((current) => [{ id: newId(), staffName: member.name, from: staffDialog.role, to: member.role, changedAt: new Date().toISOString() }, ...current])
            }
            setStaffDialog(undefined)
            await reload()
            success(staffDialog ? "Staff member updated" : "Staff member added")
            if (staffDialog?.id === user.id) {
              const me = await api<AuthUser>("/me")
              setUser(me)
            }
          }}
        />
      )}
    </div>
    </CompanySettingsProvider>
  )
}

function staffFromUser(user: AuthUser): StaffRecord {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: "-",
    staffId: user.staffCode,
    role: user.role as StaffRole,
    department: "",
    jobTitle: user.role,
    employmentDate: "",
    supervisor: "",
    status: user.status as StaffRecord["status"],
    permissions: user.permissions ?? [],
    payoutRateKobo: null,
    createdAt: new Date().toISOString(),
  }
}
