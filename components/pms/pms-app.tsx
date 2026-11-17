"use client"

import { Bell, Menu, Search, X } from "lucide-react"
import { useMemo, useState } from "react"
import { CreateRecordDialog, type RecordKind, type RecordSave, type ReportStatus, type SessionRecord } from "./create-record-dialog"
import { AccountMenu, type WorkspaceRole } from "./account-menu"
import { Dashboard } from "./dashboard"
import { InstallerWorkspace } from "./installer-workspace"
import { JobsView } from "./jobs-view"
import { ModuleView } from "./module-view"
import { InventoryWorkspace } from "./inventory-workspace"
import { ImportWorkspace } from "./import-workspace"
import { Sidebar, type PageKey } from "./sidebar"
import { WAREHOUSE_LOCATION, appendMovement, buildMovement, getLocationBalance, getMaterialBalances, staffLocation } from "./inventory-ledger"
import type { DamageReport, DamageStatus, MaterialRecord, StaffRecord, JobRecord, JobStatus, StockMovement } from "./types"

const pageLabels: Record<PageKey, string> = {
  overview: "Overview",
  jobs: "Installation jobs",
  staff: "Installers",
  materials: "Material catalogue",
  issuance: "Material issuance",
  returns: "Material returns",
  damage: "Damage reports",
  ledger: "Stock ledger",
  payments: "Payments",
  reports: "Reports & analytics",
  imports: "Import Centre",
  notifications: "Notifications",
  settings: "Settings",
}

export function PmsApp() {
  const [activePage, setActivePage] = useState<PageKey>("overview")
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [search, setSearch] = useState("")
  const [dialogKind, setDialogKind] = useState<RecordKind | null>(null)
  const [reportJobFn, setReportJobFn] = useState("")
  const [reportInitialStatus, setReportInitialStatus] = useState<ReportStatus>("In Progress")
  const [workspaceRole, setWorkspaceRole] = useState<WorkspaceRole>("Administrator")
  const [selectedStaffId, setSelectedStaffId] = useState("")
  const [jobs, setJobs] = useState<JobRecord[]>([])
  const [staff, setStaff] = useState<StaffRecord[]>([])
  const [roleAudit, setRoleAudit] = useState<{ id: string; staffName: string; from: string; to: string; changedAt: string }[]>([])
  const [materials, setMaterials] = useState<SessionRecord[]>([])
  const [catalog, setCatalog] = useState<MaterialRecord[]>([])
  const [movements, setMovements] = useState<StockMovement[]>([])
  const [damageReports, setDamageReports] = useState<DamageReport[]>([])
  const [materialUsage, setMaterialUsage] = useState<SessionRecord[]>([])
  const [damage, setDamage] = useState<SessionRecord[]>([])
  const [payments, setPayments] = useState<SessionRecord[]>([])
  const [reports, setReports] = useState<SessionRecord[]>([])

  const jobCount = useMemo(() => jobs.length, [jobs])
  const activeInstaller = staff.find((member) => member.id === selectedStaffId && member.status === "Active")
  const isInstallerView = workspaceRole === "Installation Staff"
  const visibleJobs = useMemo(() => {
    if (!isInstallerView) return jobs
    if (!activeInstaller) return []
    return jobs.filter((job) => job.staffIds?.includes(activeInstaller.id) || job.staff.split(",").some((name) => name.trim().toLowerCase() === activeInstaller.name.toLowerCase()))
  }, [activeInstaller, isInstallerView, jobs])
  const visibleReports = useMemo(() => reports.filter((record) => !isInstallerView || Boolean(activeInstaller && (record.staffId === activeInstaller.id || visibleJobs.some((job) => job.fn.toLowerCase() === record.primary.toLowerCase())))), [activeInstaller, isInstallerView, reports, visibleJobs])
  const visiblePayments = useMemo(() => payments.filter((record) => !isInstallerView || Boolean(activeInstaller && record.staffId === activeInstaller.id)), [activeInstaller, isInstallerView, payments])
  const visibleMaterialUsage = useMemo(() => materialUsage.filter((record) => !isInstallerView || Boolean(activeInstaller && record.staffId === activeInstaller.id)), [activeInstaller, isInstallerView, materialUsage])
  const visibleDamage = useMemo(() => damage.filter((record) => !isInstallerView || Boolean(activeInstaller && record.staffId === activeInstaller.id)), [activeInstaller, damage, isInstallerView])

  function openPage(page: PageKey) {
    const installerPages: PageKey[] = ["overview", "jobs", "damage", "reports", "payments", "notifications", "settings"]
    if (isInstallerView && !installerPages.includes(page)) return
    setActivePage(page)
    setSearch("")
  }

  function saveRecord(record: RecordSave) {
    switch (record.kind) {
      case "job":
        setJobs((current) => [record.value, ...current])
        break
      case "staff":
        setStaff((current) => [record.value, ...current])
        break
      case "material":
        setCatalog((current) => [record.value, ...current])
        setMaterials((current) => [{ id: record.value.id, primary: record.value.name, secondary: record.value.code || "No code", detail: record.value.unit, status: "Active", createdAt: record.value.createdAt }, ...current])
        break
      case "usage":
        setMaterialUsage((current) => [{ ...record.value, staffId: isInstallerView ? activeInstaller?.id : record.value.staffId }, ...current])
        break
      case "damage":
        setDamage((current) => [{ ...record.value, staffId: isInstallerView ? activeInstaller?.id : record.value.staffId }, ...current])
        break
      case "payment": {
        const job = jobs.find((entry) => entry.fn.toLowerCase() === record.value.primary.toLowerCase())
        const expectedKobo = job?.paymentAmountKobo
        const paidSoFarKobo = payments
          .filter((payment) => payment.primary.toLowerCase() === record.value.primary.toLowerCase())
          .reduce((sum, payment) => sum + (payment.amountKobo ?? 0), 0)
        const newTotalKobo = paidSoFarKobo + (record.value.amountKobo ?? 0)
        if (job && typeof expectedKobo === "number" && expectedKobo > 0) {
          const paymentStatus = newTotalKobo >= expectedKobo ? "Paid" : newTotalKobo > 0 ? "Partially Paid" : "Unpaid"
          setJobs((currentJobs) => currentJobs.map((entry) => entry.id === job.id ? { ...entry, paymentStatus, updatedAt: new Date().toISOString() } : entry))
        }
        setPayments((current) => [record.value, ...current])
        break
      }
      case "report": {
        const job = jobs.find((entry) => entry.fn.toLowerCase() === record.value.primary.toLowerCase())
        const report = { ...record.value, staffId: isInstallerView ? activeInstaller?.id : record.value.staffId || job?.staffIds?.[0] }
        setReports((current) => [report, ...current])
        if (job && record.value.status === "Completed") {
          setJobs((current) => current.map((entry) => entry.id === job.id ? { ...entry, status: "Completed", completionDate: record.value.secondary, updatedAt: new Date().toISOString() } : entry))
        } else if (job && record.value.status === "In Progress" && !["Completed", "Cancelled"].includes(job.status)) {
          setJobs((current) => current.map((entry) => entry.id === job.id ? { ...entry, status: "In Progress", updatedAt: new Date().toISOString() } : entry))
        }
        break
      }
    }
    setDialogKind(null)
  }

  function updateJobStatus(id: string, status: JobStatus) {
    setJobs((current) => current.map((job) => job.id === id ? { ...job, status } : job))
  }

  function updateStaffStatus(id: string, status: StaffRecord["status"]) {
    setStaff((current) => current.map((member) => member.id === id ? { ...member, status } : member))
  }

  function updateStaffRole(id: string, role: StaffRecord["role"]) {
    const member = staff.find((entry) => entry.id === id)
    if (!member || member.role === role) return
    setStaff((current) => current.map((entry) => entry.id === id ? { ...entry, role } : entry))
    setRoleAudit((current) => [{ id: crypto.randomUUID(), staffName: member.name, from: member.role, to: role, changedAt: new Date().toISOString() }, ...current])
  }

  function commitMovementBatch(inputs: Omit<StockMovement, "id" | "reference" | "createdAt">[]) {
    let nextMovements = movements
    for (const input of inputs) {
      const result = appendMovement(nextMovements, buildMovement(input))
      if (result.error) return result.error
      nextMovements = result.movements
    }
    setMovements(nextMovements)
    return ""
  }

  function receiveStock(input: { materialId: string; quantity: number; notes: string }) {
    const material = catalog.find((entry) => entry.id === input.materialId)
    if (!material || !Number.isFinite(input.quantity) || input.quantity <= 0) return "Choose a material and enter a positive quantity."
    return commitMovementBatch([{ materialId: material.id, materialName: material.name, unit: material.unit, quantity: input.quantity, type: "Stock Received", source: "external", destination: WAREHOUSE_LOCATION, recordedBy: "ED Admin", notes: input.notes }])
  }

  function issueMaterials(input: { staffId: string; fn: string; notes: string; items: { materialId: string; quantity: number }[] }) {
    const member = staff.find((entry) => entry.id === input.staffId && entry.status === "Active")
    if (!member) return "Choose an active staff member."
    if (input.fn && !jobs.some((job) => job.fn.toLowerCase() === input.fn.toLowerCase())) return "Select an existing installation FN or leave it unassigned."
    const pickupReference = `PUP-${new Date().getFullYear()}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`
    const items = input.items.map((line) => {
      const material = catalog.find((entry) => entry.id === line.materialId)
      return material ? { materialId: material.id, materialName: material.name, unit: material.unit, quantity: line.quantity, type: "Issued to Staff" as const, source: WAREHOUSE_LOCATION, destination: staffLocation(member.id), staffId: member.id, staffName: member.name, fn: input.fn || undefined, relatedReference: pickupReference, recordedBy: "ED Admin", notes: input.notes } : null
    })
    if (items.some((item) => !item)) return "One or more selected materials no longer exist."
    return commitMovementBatch(items as Omit<StockMovement, "id" | "reference" | "createdAt">[])
  }

  function consumeMaterials(input: { staffId: string; fn: string; notes: string; items: { materialId: string; quantity: number }[] }) {
    const member = staff.find((entry) => entry.id === input.staffId && entry.status === "Active")
    if (!member) return "Choose an active staff member."
    const job = jobs.find((entry) => entry.fn.toLowerCase() === input.fn.toLowerCase())
    if (!job) return "Select an existing installation FN."
    const usageReference = `USG-${new Date().getFullYear()}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`
    const items = input.items.map((line) => {
      const material = catalog.find((entry) => entry.id === line.materialId)
      return material ? { materialId: material.id, materialName: material.name, unit: material.unit, quantity: line.quantity, type: "Consumed on Installation" as const, source: staffLocation(member.id), destination: "installation", staffId: member.id, staffName: member.name, fn: job.fn, relatedReference: usageReference, recordedBy: member.name, notes: input.notes } : null
    })
    if (items.some((item) => !item)) return "One or more selected materials no longer exist."
    const result = commitMovementBatch(items as Omit<StockMovement, "id" | "reference" | "createdAt">[])
    if (result) return result
    const createdAt = new Date().toISOString()
    setMaterialUsage((current) => [...input.items.map((line) => {
      const material = catalog.find((entry) => entry.id === line.materialId)
      return { id: `${usageReference}-${line.materialId}`, primary: job.fn, secondary: material?.name ?? "Material", detail: `${line.quantity} ${material?.unit ?? "units"}`, status: "Recorded", staffId: member.id, staffName: member.name, createdAt }
    }), ...current])
    return ""
  }

  function returnMaterials(input: { staffId: string; fn: string; notes: string; items: { materialId: string; quantity: number }[] }) {
    const member = staff.find((entry) => entry.id === input.staffId)
    if (!member) return "Choose a staff member."
    if (input.fn && !jobs.some((job) => job.fn.toLowerCase() === input.fn.toLowerCase())) return "Select an existing installation FN or leave it unassigned."
    const returnReference = `RET-${new Date().getFullYear()}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`
    const items = input.items.map((line) => {
      const material = catalog.find((entry) => entry.id === line.materialId)
      return material ? { materialId: material.id, materialName: material.name, unit: material.unit, quantity: line.quantity, type: "Returned to Warehouse" as const, source: staffLocation(member.id), destination: WAREHOUSE_LOCATION, staffId: member.id, staffName: member.name, fn: input.fn || undefined, relatedReference: returnReference, recordedBy: "ED Admin", notes: input.notes } : null
    })
    if (items.some((item) => !item)) return "One or more selected materials no longer exist."
    return commitMovementBatch(items as Omit<StockMovement, "id" | "reference" | "createdAt">[])
  }

  function submitDamageReport(input: { staffId: string; fn: string; materialId: string; quantity: number; category: string; explanation: string }) {
    const member = staff.find((entry) => entry.id === input.staffId)
    const material = catalog.find((entry) => entry.id === input.materialId)
    const job = jobs.find((entry) => entry.fn.toLowerCase() === input.fn.toLowerCase())
    if (!member || !material || !job) return "Choose a staff member, material and existing installation FN."
    if (!Number.isFinite(input.quantity) || input.quantity <= 0) return "Enter a quantity greater than zero."
    const available = movements.reduce((balance, movement) => {
      if (movement.materialId !== material.id) return balance
      if (movement.destination === staffLocation(member.id)) return balance + movement.quantity
      if (movement.source === staffLocation(member.id)) return balance - movement.quantity
      return balance
    }, 0)
    if (input.quantity > available) return `Only ${available} ${material.unit} are currently in this staff member's custody.`
    const id = crypto.randomUUID()
    const report: DamageReport = { id, reference: `DMG-${new Date().getFullYear()}-${id.slice(0, 8).toUpperCase()}`, staffId: member.id, staffName: member.name, materialId: material.id, materialName: material.name, unit: material.unit, quantity: input.quantity, fn: job.fn, category: input.category, explanation: input.explanation, status: "Pending Approval", createdAt: new Date().toISOString() }
    setDamageReports((current) => [report, ...current])
    return ""
  }

  function reviewDamageReport(id: string, status: Exclude<DamageStatus, "Pending Approval">, quantity: number, reason: string) {
    const report = damageReports.find((entry) => entry.id === id)
    if (!report || report.status !== "Pending Approval") return "This damage report has already been reviewed."
    if (status === "Declined") {
      if (!reason.trim()) return "A reason is required to decline a report."
      setDamageReports((current) => current.map((entry) => entry.id === id && entry.status === "Pending Approval" ? { ...entry, status, reviewReason: reason.trim(), reviewedBy: "ED Admin", reviewedAt: new Date().toISOString() } : entry))
      return ""
    }
    if (!Number.isFinite(quantity) || quantity <= 0 || quantity > report.quantity) return "Approved quantity must be positive and cannot exceed the reported quantity."
    const available = movements.reduce((balance, movement) => {
      if (movement.materialId !== report.materialId) return balance
      if (movement.destination === staffLocation(report.staffId)) return balance + movement.quantity
      if (movement.source === staffLocation(report.staffId)) return balance - movement.quantity
      return balance
    }, 0)
    if (quantity > available) return "The approved quantity exceeds the staff member's outstanding custody balance."
    const result = commitMovementBatch([{ materialId: report.materialId, materialName: report.materialName, unit: report.unit, quantity, type: "Damaged and Approved", source: staffLocation(report.staffId), destination: "loss", staffId: report.staffId, staffName: report.staffName, fn: report.fn, relatedReference: report.reference, recordedBy: "ED Admin", notes: reason }])
    if (result) return result
    setDamageReports((current) => current.map((entry) => entry.id === id && entry.status === "Pending Approval" ? { ...entry, status, approvedQuantity: quantity, reviewReason: reason, reviewedBy: "ED Admin", reviewedAt: new Date().toISOString() } : entry))
    return ""
  }

  function openWorkReport(jobFn = "", status: ReportStatus = "In Progress") {
    setReportJobFn(jobFn)
    setReportInitialStatus(status)
    setDialogKind("report")
  }

  function onGlobalSearch(value: string) {
    setSearch(value)
    if (value && activePage !== "jobs") setActivePage("jobs")
  }

  return (
    <div className="pms-app">
      <Sidebar
        activePage={activePage}
        roleMode={workspaceRole}
        profileName={isInstallerView ? activeInstaller?.name ?? "Installer preview" : "ED Admin"}
        profileRole={isInstallerView ? "Installation Staff · preview" : "Administrator · preview"}
        collapsed={sidebarCollapsed}
        mobileOpen={mobileMenuOpen}
        onNavigate={openPage}
        onToggle={() => setSidebarCollapsed((current) => !current)}
        onCloseMobile={() => setMobileMenuOpen(false)}
        pendingDamageCount={isInstallerView ? damageReports.filter((entry) => entry.status === "Pending Approval" && entry.staffId === activeInstaller?.id).length : damageReports.filter((entry) => entry.status === "Pending Approval").length + damage.filter((entry) => entry.status === "Pending Approval").length}
      />
      <div className={`app-main ${sidebarCollapsed ? "app-main-collapsed" : ""}`}>
        <header className="topbar">
          <div className="flex min-w-0 items-center gap-3">
            <button type="button" aria-label="Open navigation" className="icon-button topbar-nav-toggle lg:hidden" onClick={() => setMobileMenuOpen(true)}><Menu size={19} /></button>
            <div className="min-w-0">
              <p className="hidden items-center gap-2 text-[10px] font-medium tracking-wide text-[#8B918D] sm:flex"><span>ED ELEKTRIKS PMS</span><span className="text-[#C2C5C1]">/</span><span className="truncate text-[#5D655F]">{pageLabels[activePage]}</span></p>
              <p className="truncate text-sm font-semibold text-[#252C28] sm:hidden">{pageLabels[activePage]}</p>
            </div>
          </div>
          <div className="topbar-actions">
            <label className="global-search">
              <Search size={15} strokeWidth={1.8} aria-hidden="true" />
              <span className="sr-only">Search installation jobs</span>
              <input value={search} onChange={(event) => onGlobalSearch(event.target.value)} placeholder="Search by FN or customer" aria-label="Search jobs by FN or customer" />
              {search && <button type="button" className="search-clear" onClick={() => setSearch("")} aria-label="Clear search"><X size={13} /></button>}

            </label>
            <button type="button" onClick={() => openPage("notifications")} className="icon-button topbar-icon" aria-label="Open notifications"><Bell size={17} strokeWidth={1.8} /></button>
            <span className="topbar-divider" aria-hidden="true" />
            <AccountMenu role={workspaceRole} staff={staff} selectedStaffId={selectedStaffId} onRoleChange={(role) => { setWorkspaceRole(role); setActivePage("overview"); setSearch("") }} onStaffChange={setSelectedStaffId} onSettings={() => openPage("settings")} />
          </div>
        </header>

        <main className="page-content">
          {activePage === "overview" && isInstallerView ? (
            <InstallerWorkspace
              member={activeInstaller}
              jobs={visibleJobs}
              reports={visibleReports}
              payments={visiblePayments}
              movements={activeInstaller ? movements.filter((movement) => movement.staffId === activeInstaller.id) : []}
              pendingDamageCount={activeInstaller ? damageReports.filter((report) => report.status === "Pending Approval" && report.staffId === activeInstaller.id).length : 0}
              onOpenJobs={() => openPage("jobs")}
              onOpenPayments={() => openPage("payments")}
              onCreateReport={openWorkReport}
              onCreateUsage={() => setDialogKind("usage")}
              onCreateDamage={() => openPage("damage")}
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
              onCreateJob={() => setDialogKind("job")}
              onOpenJobs={() => openPage("jobs")}
              onOpenPage={openPage}
            />
          ) : activePage === "jobs" ? (
            <JobsView jobs={visibleJobs} staff={isInstallerView ? (activeInstaller ? [activeInstaller.name] : []) : [...new Set(staff.map((member) => member.name))]} search={search} onCreate={() => setDialogKind("job")} onUpdateStatus={updateJobStatus} canManage={!isInstallerView} reports={visibleReports} onCreateReport={openWorkReport} />
          ) : activePage === "imports" ? (
            <ImportWorkspace jobs={jobs} staff={staff} payments={payments} />
          ) : ["materials", "issuance", "returns", "damage", "ledger"].includes(activePage) ? (
            <InventoryWorkspace
              page={activePage as "materials" | "issuance" | "returns" | "damage" | "ledger"}
              materials={catalog}
              staff={isInstallerView ? (activeInstaller ? [activeInstaller] : []) : staff}
              jobs={isInstallerView ? visibleJobs : jobs}
              movements={isInstallerView ? movements.filter((movement) => movement.staffId === activeInstaller?.id) : movements}
              damageReports={isInstallerView ? damageReports.filter((report) => report.staffId === activeInstaller?.id) : damageReports}
              canReviewDamage={!isInstallerView}
              onCreateMaterial={() => setDialogKind("material")}
              onReceive={receiveStock}
              onIssue={issueMaterials}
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
              materials={materials}
              catalog={catalog}
              movements={movements.filter((movement) => !isInstallerView || Boolean(activeInstaller && movement.staffId === activeInstaller.id))}
              damageReports={damageReports.filter((report) => !isInstallerView || Boolean(activeInstaller && report.staffId === activeInstaller.id))}
              materialUsage={visibleMaterialUsage}
              damage={visibleDamage}
              payments={visiblePayments}
              reports={visibleReports}
              onCreate={setDialogKind}
              canCreate={!isInstallerView}
              onUpdateStaff={updateStaffStatus}
              onChangeRole={updateStaffRole}
              onReviewDamage={(id, status, reason) => setDamage((current) => current.map((entry) => entry.id === id ? { ...entry, status, detail: status === "Declined" ? `${entry.detail} · Reason: ${reason}` : entry.detail } : entry))}
            />
          )}
          {!isInstallerView && activePage === "staff" && <section className="surface-card p-4 sm:p-5"><div className="flex items-center justify-between gap-3"><div><h3 className="text-sm font-semibold text-[#202623]">Recent role changes</h3><p className="mt-1 text-[11px] text-[#838A85]">A session-only audit trail of permission-role updates</p></div><span className="status-badge">{roleAudit.length} changes</span></div>{roleAudit.length ? <div className="mt-3 flex flex-col divide-y divide-[#F0F0EB]">{roleAudit.slice(0, 6).map((entry) => <div key={entry.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-[11px]"><span className="font-medium text-[#303733]">{entry.staffName}</span><span className="text-[#737A75]">{entry.from} → {entry.to}</span><time className="text-[#8A908C]">{new Date(entry.changedAt).toLocaleString("en-GB")}</time></div>)}</div> : <p className="mt-3 text-[11px] text-[#858C87]">Role changes will be listed here. A persistent audit log requires a database connection.</p>}</section>}
          <footer className="page-footer"><span>ED Elektriks PMS</span><span>Session preview · {jobCount} {jobCount === 1 ? "job" : "jobs"}</span></footer>
        </main>
      </div>

      {dialogKind && <CreateRecordDialog kind={dialogKind} jobs={isInstallerView ? visibleJobs : jobs} staff={isInstallerView ? (activeInstaller ? [activeInstaller] : []) : staff} currentStaffId={activeInstaller?.id} initialJobFn={dialogKind === "report" ? reportJobFn : ""} initialReportStatus={reportInitialStatus} onClose={() => setDialogKind(null)} onSave={saveRecord} />}
    </div>
  )
}
