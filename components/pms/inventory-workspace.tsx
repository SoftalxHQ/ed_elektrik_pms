"use client"

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { ArrowDownToLine, ArrowLeftRight, ArrowUpFromLine, ClipboardCheck, Package, Plus, RotateCcw, ShieldAlert, Trash2, X } from "lucide-react"
import { getLocationBalance, getMaterialBalances, staffLocation, WAREHOUSE_LOCATION } from "./inventory-ledger"
import { JobSelect } from "./job-select"
import { MaterialSelect } from "./material-select"
import { StaffSelect } from "./staff-select"
import type { DamageReport, DamageStatus, JobRecord, MaterialRecord, StaffRecord, StockMovement } from "./types"

type InventoryPage = "materials" | "issuance" | "returns" | "damage" | "ledger"
type DialogKind = "receive" | "issue" | "consume" | "return" | "damage" | "transfer" | null
type MovementLine = { materialId: string; quantity: string }

interface InventoryWorkspaceProps {
  page: InventoryPage
  materials: MaterialRecord[]
  staff: StaffRecord[]
  jobs: JobRecord[]
  movements: StockMovement[]
  damageReports: DamageReport[]
  onCreateMaterial: () => void
  onReceive: (input: { materialId: string; quantity: number; notes: string }) => string | Promise<string>
  onIssue: (input: { staffId: string; fn: string; notes: string; items: { materialId: string; quantity: number }[] }) => string | Promise<string>
  onTransfer: (input: { fromStaffId: string; toStaffId: string; notes: string; items: { materialId: string; quantity: number }[] }) => string | Promise<string>
  onConsume: (input: { staffId: string; fn: string; notes: string; items: { materialId: string; quantity: number }[] }) => string | Promise<string>
  onReturn: (input: { staffId: string; fn: string; notes: string; items: { materialId: string; quantity: number }[] }) => string | Promise<string>
  onSubmitDamage: (input: { staffId: string; fn: string; materialId: string; quantity: number; category: string; explanation: string }) => string | Promise<string>
  onReviewDamage: (id: string, status: Exclude<DamageStatus, "Pending Approval">, quantity: number, reason: string) => string | Promise<string>
  canReviewDamage?: boolean
  canReceive?: boolean
  canIssue?: boolean
  canTransfer?: boolean
  canConsume?: boolean
  canReturn?: boolean
  canManageMaterials?: boolean
  canSubmitDamage?: boolean
  launchDialog?: "consume" | "return" | null
  onLaunchHandled?: () => void
}

const pageMeta: Record<InventoryPage, { title: string; eyebrow: string; description: string }> = {
  materials: { title: "Material catalogue", eyebrow: "WAREHOUSE & CUSTODY", description: "Track warehouse stock and staff custody from the movement ledger." },
  issuance: { title: "Material issuance", eyebrow: "PICKUP WORKFLOW", description: "Issue warehouse stock to staff, or transfer custody from one staff member to another." },
  returns: { title: "Material returns", eyebrow: "RETURN WORKFLOW", description: "Reconcile unused material back into warehouse stock." },
  damage: { title: "Damage reports", eyebrow: "ADMIN APPROVAL", description: "Review damaged materials separately from normal consumption." },
  ledger: { title: "Stock movement ledger", eyebrow: "APPEND-ONLY HISTORY", description: "Trace each receipt, issue, transfer, use, return and approved loss." },
}

const formatQuantity = (quantity: number, unit: string) => `${new Intl.NumberFormat("en-GB", { maximumFractionDigits: 3 }).format(quantity)} ${unit}`
const shortDate = (date: string) => new Date(date).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })
const CATALOGUE_PAGE_SIZE = 8

export function InventoryWorkspace(props: InventoryWorkspaceProps) {
  const { page, materials, staff, jobs, movements, damageReports, onCreateMaterial, onReceive, onIssue, onTransfer, onConsume, onReturn, onSubmitDamage, onReviewDamage, canReviewDamage = true, canReceive = true, canIssue = true, canTransfer = true, canConsume = true, canReturn = true, canManageMaterials = true, canSubmitDamage = true, launchDialog, onLaunchHandled } = props
  const [dialog, setDialog] = useState<DialogKind>(null)
  const [staffFilter, setStaffFilter] = useState("all")
  const [materialFilter, setMaterialFilter] = useState("all")
  const [movementSearch, setMovementSearch] = useState("")
  const [dateFrom, setDateFrom] = useState("")
  const [dateTo, setDateTo] = useState("")
  const [error, setError] = useState("")
  const [staffId, setStaffId] = useState("")
  const [toStaffId, setToStaffId] = useState("")
  const [fn, setFn] = useState("")
  const [notes, setNotes] = useState("")
  const [category, setCategory] = useState("Accidental damage during installation")
  const [quantity, setQuantity] = useState("")
  const [explanation, setExplanation] = useState("")
  const [rows, setRows] = useState<MovementLine[]>([{ materialId: "", quantity: "" }])
  const [declineId, setDeclineId] = useState<string | null>(null)
  const [declineReason, setDeclineReason] = useState("")
  const [saving, setSaving] = useState(false)
  const [viewingBatch, setViewingBatch] = useState<MovementBatch | null>(null)
  const [viewingCustody, setViewingCustody] = useState<StaffRecord | null>(null)
  const [workspaceTab, setWorkspaceTab] = useState<"primary" | "custody">("primary")
  const [cataloguePage, setCataloguePage] = useState(1)
  const submittingRef = useRef(false)

  const cataloguePageCount = Math.max(1, Math.ceil(materials.length / CATALOGUE_PAGE_SIZE))
  const safeCataloguePage = Math.min(cataloguePage, cataloguePageCount)
  const visibleMaterials = materials.slice((safeCataloguePage - 1) * CATALOGUE_PAGE_SIZE, safeCataloguePage * CATALOGUE_PAGE_SIZE)
  const balances = useMemo(() => Object.fromEntries(materials.map((material) => [material.id, getMaterialBalances(movements, material.id)])), [materials, movements])
  const warehouseSkuCount = materials.filter((item) => (balances[item.id]?.warehouse ?? 0) > 0).length
  const staffHoldingCount = staff.filter((member) => materials.some((material) => getLocationBalance(movements, material.id, staffLocation(member.id)) > 0)).length
  const usageRecordCount = movements.filter((movement) => movement.type === "Consumed on Installation").length
  const filteredMovements = movements.filter((movement) => {
    const term = movementSearch.trim().toLowerCase()
    const movementDay = movement.createdAt.slice(0, 10)
    return (staffFilter === "all" || movement.staffId === staffFilter || movement.source === staffLocation(staffFilter) || movement.destination === staffLocation(staffFilter)) && (materialFilter === "all" || movement.materialId === materialFilter) && (!term || `${movement.reference} ${movement.relatedReference ?? ""} ${movement.staffName ?? ""} ${movement.materialName} ${movement.fn ?? ""}`.toLowerCase().includes(term)) && (!dateFrom || movementDay >= dateFrom) && (!dateTo || movementDay <= dateTo)
  })
  const pendingDamage = damageReports.filter((report) => report.status === "Pending Approval")
  const sortedDamageReports = useMemo(
    () => [...damageReports].sort((a, b) => {
      const pending = Number(b.status === "Pending Approval") - Number(a.status === "Pending Approval")
      if (pending) return pending
      return b.createdAt.localeCompare(a.createdAt)
    }),
    [damageReports],
  )
  const issuanceBatches = useMemo(
    () => groupIssuanceBatches(filteredMovements.filter((movement) => movement.type === "Issued to Staff" || movement.type === "Transferred between staff")),
    [filteredMovements],
  )
  const metadata = page === "damage" && !canReviewDamage ? { title: "My damage reports", eyebrow: "FIELD REPORTS", description: "Report damaged materials against an assigned installation and track administrator review." } : pageMeta[page]
  const activeStaff = staff.filter((member) => member.status === "Active")

  function openDialog(kind: Exclude<DialogKind, null>) {
    submittingRef.current = false
    setDialog(kind)
    setError("")
    setStaffId(activeStaff[0]?.id ?? "")
    setToStaffId(activeStaff.find((member) => member.id !== activeStaff[0]?.id)?.id ?? "")
    setFn("")
    setNotes("")
    setCategory("Accidental damage during installation")
    setQuantity("")
    setExplanation("")
    setRows([{ materialId: materials.find((material) => material.active)?.id ?? "", quantity: "" }])
  }

  useEffect(() => {
    if (!launchDialog) return
    openDialog(launchDialog)
    onLaunchHandled?.()
  }, [launchDialog])

  useEffect(() => {
    setWorkspaceTab("primary")
  }, [page])

  useEffect(() => {
    if (!viewingBatch && !viewingCustody) return
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key !== "Escape") return
      setViewingBatch(null)
      setViewingCustody(null)
    }
    document.addEventListener("keydown", closeOnEscape)
    return () => document.removeEventListener("keydown", closeOnEscape)
  }, [viewingBatch, viewingCustody])

  function closeDialog() {
    submittingRef.current = false
    setSaving(false)
    setDialog(null)
    setError("")
  }

  function updateRow(index: number, key: keyof MovementLine, value: string) {
    setRows((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, [key]: value } : row))
  }

  async function submitDialog(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submittingRef.current) return
    submittingRef.current = true
    setSaving(true)
    setError("")
    try {
      let result = ""
      if (dialog === "receive") {
        result = await onReceive({ materialId: rows[0]?.materialId ?? "", quantity: Number(rows[0]?.quantity), notes: notes.trim() })
      } else if (dialog === "issue" || dialog === "consume" || dialog === "return" || dialog === "transfer") {
        const items = rows.map((row) => ({ materialId: row.materialId, quantity: Number(row.quantity) }))
        if (!items.length || items.some((item) => !item.materialId || !Number.isFinite(item.quantity) || item.quantity <= 0)) {
          submittingRef.current = false
          setSaving(false)
          return setError("Choose a material and enter a quantity greater than zero for every line.")
        }
        if (new Set(items.map((item) => item.materialId)).size !== items.length) {
          submittingRef.current = false
          setSaving(false)
          return setError("Use one line per material; combine duplicate material quantities.")
        }
        if (dialog === "transfer") {
          if (!staffId || !toStaffId || staffId === toStaffId) {
            submittingRef.current = false
            setSaving(false)
            return setError("Choose two different staff members for a transfer.")
          }
          const over = items.find((item) => {
            const material = materials.find((entry) => entry.id === item.materialId)
            return !material || getLocationBalance(movements, item.materialId, staffLocation(staffId)) < item.quantity
          })
          if (over) {
            submittingRef.current = false
            setSaving(false)
            return setError("Transfer quantity cannot exceed the sending staff member's custody.")
          }
          result = await onTransfer({ fromStaffId: staffId, toStaffId, notes: notes.trim(), items })
        } else {
          const location = dialog === "issue" ? WAREHOUSE_LOCATION : staffLocation(staffId)
          const over = items.find((item) => getLocationBalance(movements, item.materialId, location) < item.quantity)
          if (over) {
            submittingRef.current = false
            setSaving(false)
            return setError(dialog === "issue" ? "Issue quantity cannot exceed warehouse stock on the ledger." : "Quantity cannot exceed this staff member's custody on the ledger.")
          }
          const input = { staffId, fn, notes: notes.trim(), items }
          result = await (dialog === "issue" ? onIssue(input) : dialog === "consume" ? onConsume(input) : onReturn(input))
        }
      } else if (dialog === "damage") {
        const reported = Number(quantity)
        const materialId = rows[0]?.materialId ?? ""
        if (!staffId || !materialId || !Number.isFinite(reported) || reported <= 0) {
          submittingRef.current = false
          setSaving(false)
          return setError("Choose a staff member and material, and enter a quantity greater than zero.")
        }
        if (getLocationBalance(movements, materialId, staffLocation(staffId)) < reported) {
          submittingRef.current = false
          setSaving(false)
          return setError("Reported quantity cannot exceed this staff member's custody on the ledger.")
        }
        result = await onSubmitDamage({ staffId, fn, materialId, quantity: reported, category, explanation: explanation.trim() })
      }
      if (result) {
        submittingRef.current = false
        setSaving(false)
        return setError(result)
      }
      closeDialog()
    } finally {
      setSaving(false)
    }
  }

  async function review(report: DamageReport, status: "Approved" | "Declined") {
    if (saving) return
    if (status === "Declined") {
      if (!declineReason.trim()) return setError("A reason is required to decline this report.")
      setSaving(true)
      const result = await onReviewDamage(report.id, status, 0, declineReason.trim())
      setSaving(false)
      if (result) return setError(result)
      setDeclineReason("")
      setDeclineId(null)
      setError("")
      return
    }
    const held = getLocationBalance(movements, report.materialId, staffLocation(report.staffId))
    if (report.quantity > held) return setError("Approved quantity cannot exceed this staff member's custody on the ledger.")
    setSaving(true)
    const result = await onReviewDamage(report.id, status, report.quantity, "Approved by administrator")
    setSaving(false)
    if (result) return setError(result)
    setError("")
  }

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="section-kicker">{metadata.eyebrow}</p>
          <h2 className="mt-2 text-[27px] font-semibold tracking-[-0.055em] text-[#171C1B] sm:text-[31px]">{metadata.title}</h2>
          <p className="mt-1.5 text-sm text-[#737A75]">{metadata.description}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {page === "materials" && <>
            {canManageMaterials && <button type="button" className="button-secondary" onClick={onCreateMaterial}><Plus size={15} /> Add material</button>}
            {canReceive && <button type="button" className="button-primary" onClick={() => openDialog("receive")}><ArrowDownToLine size={15} /> Receive stock</button>}
          </>}
          {page === "issuance" && <>
            {canTransfer && <button type="button" className="button-secondary" onClick={() => openDialog("transfer")}><ArrowLeftRight size={15} /> Transfer between staff</button>}
            {canIssue && <button type="button" className="button-primary" onClick={() => openDialog("issue")}><ArrowUpFromLine size={15} /> Issue materials</button>}
          </>}
          {page === "returns" && <>
            {canConsume && <button type="button" className="button-secondary" onClick={() => openDialog("consume")}><ClipboardCheck size={15} /> Record usage</button>}
            {canReturn && <button type="button" className="button-primary" onClick={() => openDialog("return")}><RotateCcw size={15} /> Record return</button>}
          </>}
          {page === "damage" && canSubmitDamage && <button type="button" className="button-primary" onClick={() => openDialog("damage")}><ShieldAlert size={15} /> Report damaged material</button>}
        </div>
      </header>

      {(page === "materials" || page === "ledger") && <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Metric label="Materials in warehouse" value={String(warehouseSkuCount)} caption="SKUs with a warehouse balance" />
        <Metric label="Staff holding stock" value={String(staffHoldingCount)} caption="People with outstanding custody" />
        <Metric label="Usage records" value={String(usageRecordCount)} caption="Consumption lines in the ledger" />
        <Metric label="Pending damage" value={String(pendingDamage.length)} caption="Reports waiting for review" />
      </div>}

      {page === "materials" && <section className="surface-card overflow-hidden">
        <WorkspaceTabs
          primaryLabel="Catalogue"
          tab={workspaceTab}
          onTabChange={(tab) => { setWorkspaceTab(tab); setCataloguePage(1) }}
          actions={workspaceTab === "primary" && (canConsume || canSubmitDamage) ? <>
            {canConsume && <button type="button" className="button-secondary !min-h-8 !px-2.5 !text-[10px]" onClick={() => openDialog("consume")}><ClipboardCheck size={14} /> Record usage</button>}
            {canSubmitDamage && <button type="button" className="button-secondary !min-h-8 !px-2.5 !text-[10px]" onClick={() => openDialog("damage")}><ShieldAlert size={14} /> Report damage</button>}
          </> : null}
        />
        {workspaceTab === "primary" ? (
          materials.length ? (
            <>
              <div className="overflow-x-auto">
                <table className="data-table min-w-[760px]">
                  <thead>
                    <tr>
                      <th>Material</th>
                      <th>SKU / category</th>
                      <th>Unit</th>
                      <th>Warehouse</th>
                      <th>Staff custody</th>
                      <th>Reorder point</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleMaterials.map((material) => (
                      <tr key={material.id}>
                        <td>
                          <span className="font-semibold text-[#252C28]">{material.name}</span>
                          <span className="mt-1 block text-[10px] text-[#838A85]">{material.description || "No description"}</span>
                        </td>
                        <td>
                          {material.code || "—"}
                          <span className="mt-1 block text-[10px] text-[#838A85]">{material.category}</span>
                        </td>
                        <td>{material.unit}</td>
                        <td>{formatQuantity(balances[material.id]?.warehouse ?? 0, material.unit)}</td>
                        <td>{formatQuantity(balances[material.id]?.staffCustody ?? 0, material.unit)}</td>
                        <td>{formatQuantity(material.reorderThreshold, material.unit)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {cataloguePageCount > 1 && (
                <div className="flex items-center justify-between gap-3 border-t border-[#F0F0EB] px-5 py-3 sm:px-6">
                  <p className="text-[11px] text-[#737A75]">Page {safeCataloguePage} of {cataloguePageCount} · {materials.length} materials</p>
                  <div className="flex gap-2">
                    <button type="button" className="button-secondary !min-h-8" disabled={safeCataloguePage <= 1} onClick={() => setCataloguePage(safeCataloguePage - 1)}>Previous</button>
                    <button type="button" className="button-secondary !min-h-8" disabled={safeCataloguePage >= cataloguePageCount} onClick={() => setCataloguePage(safeCataloguePage + 1)}>Next</button>
                  </div>
                </div>
              )}
            </>
          ) : <Empty title="No material catalogue yet" description="Add a material, then record a stock receipt to establish its opening balance." />
        ) : (
          <StaffCustodyTable staff={staff} materials={materials} movements={movements} onView={setViewingCustody} />
        )}
      </section>}

      {(page === "issuance" || page === "returns") && <>
        <div className="flex flex-wrap items-center gap-2 rounded-md border border-[#E5E5DF] bg-white p-3">
          <StaffSelect id="movement-staff-filter" label="Filter movements by staff" hideLabel compact allowEmpty emptyLabel="All staff" value={staffFilter === "all" ? "" : staffFilter} onChange={(value) => setStaffFilter(value || "all")} staff={staff} />
          <MaterialSelect id="movement-material-filter" label="Filter movements by material" hideLabel compact allowEmpty emptyLabel="All materials" value={materialFilter === "all" ? "" : materialFilter} onChange={(value) => setMaterialFilter(value || "all")} materials={materials} />
          <label className="sr-only" htmlFor="movement-search">Search movements by FN or reference</label><input id="movement-search" className="field-input !min-h-[34px] sm:max-w-[220px]" value={movementSearch} onChange={(event) => setMovementSearch(event.target.value)} placeholder="Search FN or reference" />
          <label className="sr-only" htmlFor="movement-date-from">From date</label><input id="movement-date-from" className="field-input !min-h-[34px] !w-auto" type="date" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} />
          <label className="sr-only" htmlFor="movement-date-to">To date</label><input id="movement-date-to" className="field-input !min-h-[34px] !w-auto" type="date" value={dateTo} onChange={(event) => setDateTo(event.target.value)} />
        </div>
        <section className="surface-card overflow-hidden">
          {page === "issuance" ? (issuanceBatches.length ? <IssuanceBatchTable batches={issuanceBatches} onView={setViewingBatch} /> : <Empty title="No material pickups yet" description="Issue stock or transfer custody between staff to start the history." />) : (filteredMovements.filter((movement) => movement.type === "Returned to Warehouse").length ? <MovementTable movements={filteredMovements.filter((movement) => movement.type === "Returned to Warehouse")} staff={staff} /> : <Empty title="No material returns yet" description="Record a confirmed return to update staff and warehouse balances." />)}
        </section>
      </>}

      {page === "damage" && <section className="surface-card overflow-hidden">
        <PanelTitle
          title={canReviewDamage ? "Damage approval queue" : "My damage reports"}
          caption={canReviewDamage ? "Pending reports do not change custody. Approval writes a Damaged and Approved line to the stock ledger." : "Reports wait for administrator review. Stock only changes after an approved quantity is written off."}
        />
        {error ? <p role="alert" className="mx-5 mt-4 rounded-md border border-[#F2C9BC] bg-[#FFF4F0] px-3 py-2 text-xs text-[#A44323] sm:mx-6">{error}</p> : null}
        {sortedDamageReports.length ? (
          <DamageReportsTable
            reports={sortedDamageReports}
            canReview={canReviewDamage}
            declineId={declineId}
            declineReason={declineReason}
            saving={saving}
            onApprove={(report) => review(report, "Approved")}
            onDeclineStart={(id) => { setDeclineId(id); setError("") }}
            onDeclineReason={setDeclineReason}
            onDeclineConfirm={(report) => review(report, "Declined")}
          />
        ) : (
          <Empty title="No damage reports" description={canReviewDamage ? "Reports submitted by staff will appear here for administrator review." : "Damage reports you submit will appear here until they are reviewed."} />
        )}
      </section>}

      {page === "ledger" && <section className="surface-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EDEDE7] px-5 py-4 sm:px-6">
          <div>
            <h3 className="text-sm font-semibold text-[#202623]">Stock movement ledger</h3>
            <p className="mt-1 text-[11px] text-[#838A85]">Filter by staff or material without leaving this page.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <StaffSelect id="ledger-staff-filter" label="Filter ledger by staff" hideLabel compact allowEmpty emptyLabel="All staff" value={staffFilter === "all" ? "" : staffFilter} onChange={(value) => setStaffFilter(value || "all")} staff={staff} />
            <MaterialSelect id="ledger-material-filter" label="Filter ledger by material" hideLabel compact allowEmpty emptyLabel="All materials" value={materialFilter === "all" ? "" : materialFilter} onChange={(value) => setMaterialFilter(value || "all")} materials={materials} />
          </div>
        </div>
        {filteredMovements.length ? <MovementTable movements={filteredMovements} staff={staff} /> : <Empty title="No stock movements" description="Receive stock, issue materials, submit usage or confirm a return to build the ledger." />}
      </section>}

      {viewingBatch && <BatchDetailDialog batch={viewingBatch} staff={staff} onClose={() => setViewingBatch(null)} />}
      {viewingCustody && <StaffCustodyDialog member={viewingCustody} materials={materials} movements={movements} onClose={() => setViewingCustody(null)} />}

      {dialog && <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#101513]/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-5" onMouseDown={(event) => { if (event.target === event.currentTarget) closeDialog() }}><section role="dialog" aria-modal="true" aria-labelledby="inventory-dialog-title" className="dialog-panel w-full max-w-[620px]"><div className="border-b border-[#EAEAE3] px-5 py-4 sm:px-6"><p className="section-kicker">STOCK LEDGER</p><h2 id="inventory-dialog-title" className="mt-1 text-lg font-semibold text-[#171C1B]">{dialogTitle(dialog)}</h2></div><form onSubmit={submitDialog} className="flex max-h-[calc(100dvh-110px)] flex-col"><div className="form-fields overflow-y-auto px-5 py-5 sm:px-6">{error ? <p role="alert" className="rounded-md border border-[#F2C9BC] bg-[#FFF4F0] px-3 py-2.5 text-xs text-[#A44323]">{error}</p> : null}
        {dialog === "transfer" && <div className="form-grid"><StaffSelect label="From staff member" value={staffId} onChange={setStaffId} staff={activeStaff} emptyLabel="Select staff" required /><StaffSelect label="To staff member" value={toStaffId} onChange={setToStaffId} staff={activeStaff.filter((member) => member.id !== staffId)} emptyLabel="Select staff" required /></div>}
        {dialog !== "receive" && dialog !== "transfer" && <div className="form-grid"><StaffSelect label="Staff member" value={staffId} onChange={setStaffId} staff={activeStaff} emptyLabel="Select staff" required /><JobSelect label="Related installation FN" value={fn} onChange={setFn} jobs={jobs} allowEmpty emptyLabel="No related installation" /></div>}
        {dialog === "damage" ? <><MaterialSelect label="Material" value={rows[0]?.materialId ?? ""} onChange={(value) => updateRow(0, "materialId", value)} materials={materials.filter((material) => material.active).map((material) => ({ ...material, hint: `custody ${formatQuantity(getLocationBalance(movements, material.id, staffLocation(staffId)), material.unit)}` }))} emptyLabel="Select a material" required /><div className="form-grid"><Field label="Quantity reported" type="number" min="0.001" step="any" value={quantity} onChange={setQuantity} required /><Select label="Damage category" value={category} onChange={setCategory} options={[["Accidental damage during installation", "Accidental damage during installation"], ["Defective", "Material defective before installation"], ["Transportation", "Damaged during transportation"], ["Handling", "Material damaged during handling"], ["Other", "Other"]]} /></div><TextArea label="Explanation" value={explanation} onChange={setExplanation} required /><div className="form-note"><strong>Pending approval</strong><span> Submitting a report does not change warehouse stock or staff custody. Only an approved quantity is accounted for.</span></div></> : <>
          {rows.map((row, index) => <div key={index} className="form-grid items-end"><MaterialSelect label={`Material ${index + 1}`} value={row.materialId} onChange={(value) => updateRow(index, "materialId", value)} materials={materials.filter((material) => material.active).map((material) => ({ ...material, hint: dialog === "transfer" ? `custody ${formatQuantity(getLocationBalance(movements, material.id, staffLocation(staffId)), material.unit)}` : `warehouse ${formatQuantity(balances[material.id]?.warehouse ?? 0, material.unit)}` }))} emptyLabel="Select a material" required /><div className="flex items-end gap-2"><Field label="Quantity" type="number" min="0.001" step="any" value={row.quantity} onChange={(value) => updateRow(index, "quantity", value)} required /><button className="icon-button mb-0.5" type="button" aria-label={`Remove material line ${index + 1}`} disabled={rows.length === 1} onClick={() => setRows((current) => current.filter((_, rowIndex) => rowIndex !== index))}><Trash2 size={15} /></button></div></div>)}
          {dialog !== "receive" && <button type="button" className="button-secondary self-start !min-h-8 !text-[10px]" onClick={() => setRows((current) => [...current, { materialId: materials.find((material) => material.active && !current.some((row) => row.materialId === material.id))?.id ?? "", quantity: "" }])}><Plus size={13} /> Add material line</button>}
          {dialog === "receive" && <div className="form-note"><strong>Stock receipt</strong><span> New stock is recorded into the warehouse as a traceable inbound movement.</span></div>}
          {dialog === "issue" && <div className="form-note"><strong>Issuance transfers custody</strong><span> Warehouse stock decreases and the selected staff member&apos;s balance increases.</span></div>}
          {dialog === "transfer" && <div className="form-note"><strong>Staff-to-staff transfer</strong><span> Custody moves from the sending staff member to the receiving staff member. Warehouse stock does not change.</span></div>}
          {dialog === "consume" && <div className="form-note"><strong>Daily job report usage</strong><span> Consumption reduces staff custody only. You can optionally tie the lines to an installation FN.</span></div>}
          {dialog === "return" && <div className="form-note"><strong>Confirmed return</strong><span> Staff custody decreases and warehouse stock increases for each returned line.</span></div>}
        </>}
        {dialog !== "damage" && <TextArea label="Remarks" value={notes} onChange={setNotes} />}
      </div><div className="flex items-center justify-between gap-3 border-t border-[#EAEAE3] bg-[#FBFAF7] px-5 py-3.5 sm:px-6"><button type="button" className="button-quiet" onClick={closeDialog} disabled={saving}>Cancel</button><button type="submit" className="button-primary" disabled={saving}>{saving ? "Saving…" : dialog === "damage" ? "Submit for approval" : dialog === "issue" ? "Confirm issuance" : dialog === "transfer" ? "Confirm transfer" : dialog === "consume" ? "Submit daily report" : dialog === "return" ? "Confirm return" : "Record stock receipt"}</button></div></form></section></div>}
    </div>
  )
}

type MovementBatch = {
  key: string
  type: StockMovement["type"]
  staffName?: string
  fn?: string
  recordedBy: string
  createdAt: string
  notes?: string
  relatedReference?: string
  lines: StockMovement[]
}

function groupIssuanceBatches(movements: StockMovement[]): MovementBatch[] {
  const groups = new Map<string, StockMovement[]>()
  for (const movement of movements) {
    const key = movement.relatedReference || movement.id
    const list = groups.get(key) ?? []
    list.push(movement)
    groups.set(key, list)
  }
  return [...groups.values()]
    .map((lines) => {
      const newest = [...lines].sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]
      return {
        key: newest.relatedReference || newest.id,
        type: newest.type,
        staffName: newest.staffName,
        fn: newest.fn,
        recordedBy: newest.recordedBy,
        createdAt: newest.createdAt,
        notes: newest.notes,
        relatedReference: newest.relatedReference,
        lines: [...lines].sort((a, b) => a.materialName.localeCompare(b.materialName)),
      }
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

function locationName(location: string, staff: StaffRecord[]) {
  if (location === WAREHOUSE_LOCATION) return "Warehouse"
  if (location === "installation") return "Installation"
  if (location === "loss") return "Approved loss"
  if (location.startsWith("staff:")) return staff.find((member) => member.id === location.slice(6))?.name ?? "Staff custody"
  return location
}

function IssuanceBatchTable({ batches, onView }: { batches: MovementBatch[]; onView: (batch: MovementBatch) => void }) {
  return (
    <div className="overflow-x-auto">
      <table className="data-table min-w-[920px]">
        <thead>
          <tr>
            <th>Batch</th>
            <th>Type</th>
            <th>Materials</th>
            <th>Staff / FN</th>
            <th>Recorded</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {batches.map((batch) => {
            const first = batch.lines[0]
            const extra = batch.lines.length - 1
            return (
              <tr key={batch.key}>
                <td>
                  <span className="font-semibold text-[#252C28]">{batch.relatedReference || first?.reference}</span>
                  {batch.notes ? <span className="mt-1 block text-[10px] text-[#838A85]">{batch.notes}</span> : null}
                </td>
                <td><span className="status-badge">{batch.type}</span></td>
                <td>
                  {first ? `${first.materialName} · ${formatQuantity(first.quantity, first.unit)}` : "—"}
                  {extra > 0 ? <span className="mt-1 block text-[10px] text-[#838A85]">+{extra} more {extra === 1 ? "line" : "lines"}</span> : null}
                </td>
                <td>
                  {batch.staffName || "—"}
                  {batch.fn ? <span className="mt-1 block text-[10px] text-[#838A85]">{batch.fn}</span> : null}
                </td>
                <td>
                  {shortDate(batch.createdAt)}
                  <span className="mt-1 block text-[10px] text-[#838A85]">By {batch.recordedBy}</span>
                </td>
                <td>
                  <button type="button" className="button-secondary !min-h-8 !px-2.5 !text-[10px]" onClick={() => onView(batch)}>View</button>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function BatchDetailDialog({ batch, staff, onClose }: { batch: MovementBatch; staff: StaffRecord[]; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#101513]/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-5" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section role="dialog" aria-modal="true" aria-labelledby="issuance-batch-title" className="dialog-panel w-full max-w-[720px]">
        <div className="flex items-start justify-between border-b border-[#EAEAE3] px-5 py-4 sm:px-6">
          <div>
            <p className="section-kicker">STOCK LEDGER</p>
            <h2 id="issuance-batch-title" className="mt-1 text-lg font-semibold text-[#171C1B]">{batch.type}</h2>
            <p className="mt-1 text-[11px] text-[#838A85]">{batch.relatedReference || batch.lines[0]?.reference} · {batch.staffName || "Unassigned"}{batch.fn ? ` · ${batch.fn}` : ""}</p>
          </div>
          <button type="button" onClick={onClose} className="icon-button" aria-label="Close issuance details"><X size={17} /></button>
        </div>
        <div className="max-h-[calc(100dvh-160px)] overflow-y-auto px-5 py-5 sm:px-6">
          <table className="data-table min-w-[620px]">
            <thead>
              <tr>
                <th>Material</th>
                <th>Quantity</th>
                <th>Source → destination</th>
                <th>Movement reference</th>
              </tr>
            </thead>
            <tbody>
              {batch.lines.map((line) => (
                <tr key={line.id}>
                  <td className="font-medium text-[#252C28]">{line.materialName}</td>
                  <td>{formatQuantity(line.quantity, line.unit)}</td>
                  <td>{locationName(line.source, staff)} → {locationName(line.destination, staff)}</td>
                  <td>{line.reference}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {batch.notes ? <p className="mt-4 text-[11px] text-[#737A75]">Notes: {batch.notes}</p> : null}
          <p className="mt-3 text-[10px] text-[#8A908C]">Recorded {shortDate(batch.createdAt)} by {batch.recordedBy}</p>
        </div>
      </section>
    </div>
  )
}

function DamageReportsTable({
  reports,
  canReview,
  declineId,
  declineReason,
  saving,
  onApprove,
  onDeclineStart,
  onDeclineReason,
  onDeclineConfirm,
}: {
  reports: DamageReport[]
  canReview: boolean
  declineId: string | null
  declineReason: string
  saving: boolean
  onApprove: (report: DamageReport) => void
  onDeclineStart: (id: string) => void
  onDeclineReason: (value: string) => void
  onDeclineConfirm: (report: DamageReport) => void
}) {
  return (
    <div className="overflow-x-auto">
      <table className={`data-table ${canReview ? "min-w-[960px]" : "min-w-[700px]"}`}>
        <thead>
          <tr>
            <th>Staff / FN</th>
            <th>Material</th>
            <th>Reported</th>
            <th>Incident</th>
            <th>Status</th>
            {canReview && <th>Review</th>}
          </tr>
        </thead>
        <tbody>
          {reports.map((report) => (
            <tr key={report.id}>
              <td>
                <span className="font-semibold text-[#252C28]">{report.staffName}</span>
                <span className="mt-1 block text-[10px] text-[#838A85]">{report.fn || "No related installation"}</span>
              </td>
              <td>{report.materialName}</td>
              <td>
                {formatQuantity(report.quantity, report.unit)}
                <span className="mt-1 block text-[10px] text-[#838A85]">{shortDate(report.createdAt)}</span>
              </td>
              <td>
                <span>{report.category}</span>
                <span className="mt-1 block max-w-[230px] text-[10px] text-[#838A85]">{report.explanation}</span>
              </td>
              <td>
                <span className="status-badge" data-status={report.status}>{report.status}</span>
                {report.approvedQuantity !== undefined && <span className="mt-1 block text-[10px] text-[#4E795A]">Approved {formatQuantity(report.approvedQuantity, report.unit)}</span>}
                {report.reviewReason && <span className="mt-1 block max-w-[180px] text-[10px] text-[#838A85]">{report.reviewReason}</span>}
              </td>
              {canReview && (
                <td>
                  {report.status === "Pending Approval" ? (
                    <div className="flex min-w-[220px] flex-col gap-1.5">
                      <p className="text-[10px] text-[#737A75]">Approve quantity</p>
                      <p className="text-[11px] font-medium text-[#252C28]">{formatQuantity(report.quantity, report.unit)}</p>
                      <div className="flex gap-1">
                        <button className="button-primary !min-h-8 !px-2 !text-[10px]" type="button" disabled={saving} onClick={() => onApprove(report)}>Approve</button>
                        <button className="button-secondary !min-h-8 !px-2 !text-[10px]" type="button" disabled={saving} onClick={() => onDeclineStart(report.id)}>Decline</button>
                      </div>
                      {declineId === report.id && (
                        <form className="flex flex-col gap-1" onSubmit={(event) => { event.preventDefault(); onDeclineConfirm(report) }}>
                          <label className="sr-only" htmlFor={`decline-reason-${report.id}`}>Reason for declining {report.reference}</label>
                          <input id={`decline-reason-${report.id}`} className="field-input !min-h-8 !text-[10px]" value={declineReason} onChange={(event) => onDeclineReason(event.target.value)} placeholder="Required reason" />
                          <button className="button-secondary !min-h-8 !text-[10px]" type="submit" disabled={saving}>Confirm decline</button>
                        </form>
                      )}
                    </div>
                  ) : (
                    <span className="text-[10px] text-[#737A75]">{report.reviewedBy} · {report.reviewedAt ? shortDate(report.reviewedAt) : "Reviewed"}</span>
                  )}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function MovementTable({ movements, staff }: { movements: StockMovement[]; staff: StaffRecord[] }) {
  return <div className="overflow-x-auto"><table className="data-table min-w-[1000px]"><thead><tr><th>Movement reference</th><th>Type</th><th>Material</th><th>Quantity</th><th>Staff / FN</th><th>Source → destination</th><th>Recorded</th></tr></thead><tbody>{movements.map((movement) => <tr key={movement.id}><td><span className="font-semibold text-[#252C28]">{movement.reference}</span>{movement.relatedReference && <span className="mt-1 block text-[10px] text-[#838A85]">Related {movement.relatedReference}</span>}</td><td><span className="status-badge">{movement.type}</span></td><td>{movement.materialName}</td><td>{formatQuantity(movement.quantity, movement.unit)}</td><td>{movement.staffName || "—"}{movement.fn && <span className="mt-1 block text-[10px] text-[#838A85]">{movement.fn}</span>}</td><td>{locationName(movement.source, staff)} → {locationName(movement.destination, staff)}</td><td>{shortDate(movement.createdAt)}<span className="mt-1 block text-[10px] text-[#838A85]">By {movement.recordedBy}</span></td></tr>)}</tbody></table></div>
}

function WorkspaceTabs({
  primaryLabel,
  tab,
  onTabChange,
  actions,
}: {
  primaryLabel: string
  tab: "primary" | "custody"
  onTabChange: (tab: "primary" | "custody") => void
  actions?: ReactNode
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EAEAE3] px-5 sm:px-6">
      <div className="flex gap-1">
        <button type="button" className={`px-3 py-2.5 text-[11px] font-semibold ${tab === "primary" ? "border-b-2 border-[#F36B38] text-[#252C28]" : "text-[#737A75]"}`} onClick={() => onTabChange("primary")}>{primaryLabel}</button>
        <button type="button" className={`px-3 py-2.5 text-[11px] font-semibold ${tab === "custody" ? "border-b-2 border-[#F36B38] text-[#252C28]" : "text-[#737A75]"}`} onClick={() => onTabChange("custody")}>Staff custody</button>
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2 py-2">{actions}</div> : null}
    </div>
  )
}

function staffHeldMaterials(member: StaffRecord, materials: MaterialRecord[], movements: StockMovement[]) {
  return materials.flatMap((material) => {
    const quantity = getLocationBalance(movements, material.id, staffLocation(member.id))
    return quantity > 0 ? [{ material, quantity }] : []
  })
}

function StaffCustodyTable({ staff, materials, movements, onView }: { staff: StaffRecord[]; materials: MaterialRecord[]; movements: StockMovement[]; onView: (member: StaffRecord) => void }) {
  if (!staff.length) {
    return <p className="px-5 py-8 text-center text-xs text-[#858C87] sm:px-6">Create staff profiles to assign and track material custody.</p>
  }
  return (
    <div className="overflow-x-auto">
      <table className="data-table min-w-[720px]">
        <thead>
          <tr>
            <th>Staff</th>
            <th>Role</th>
            <th>Materials held</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {staff.map((member) => {
            const held = staffHeldMaterials(member, materials, movements)
            const first = held[0]
            const extra = held.length - 1
            return (
              <tr key={member.id}>
                <td className="font-medium text-[#252C28]">{member.name}<span className="mt-1 block text-[10px] text-[#838A85]">{member.staffId}</span></td>
                <td>{member.role}</td>
                <td>
                  {first ? `${first.material.name} · ${formatQuantity(first.quantity, first.material.unit)}` : "No outstanding custody"}
                  {extra > 0 ? <span className="mt-1 block text-[10px] text-[#838A85]">+{extra} more {extra === 1 ? "material" : "materials"}</span> : null}
                </td>
                <td>
                  <button type="button" className="button-secondary !min-h-8 !px-2.5 !text-[10px]" onClick={() => onView(member)}>View</button>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function StaffCustodyDialog({ member, materials, movements, onClose }: { member: StaffRecord; materials: MaterialRecord[]; movements: StockMovement[]; onClose: () => void }) {
  const held = staffHeldMaterials(member, materials, movements)
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#101513]/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-5" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section role="dialog" aria-modal="true" aria-labelledby="staff-custody-title" className="dialog-panel w-full max-w-[640px]">
        <div className="flex items-start justify-between border-b border-[#EAEAE3] px-5 py-4 sm:px-6">
          <div>
            <p className="section-kicker">STAFF CUSTODY</p>
            <h2 id="staff-custody-title" className="mt-1 text-lg font-semibold text-[#171C1B]">{member.name}</h2>
            <p className="mt-1 text-[11px] text-[#838A85]">{member.staffId} · {member.role}</p>
          </div>
          <button type="button" onClick={onClose} className="icon-button" aria-label="Close staff custody details"><X size={17} /></button>
        </div>
        <div className="max-h-[calc(100dvh-160px)] overflow-y-auto px-5 py-5 sm:px-6">
          {held.length ? (
            <table className="data-table min-w-[480px]">
              <thead>
                <tr>
                  <th>Material</th>
                  <th>SKU / category</th>
                  <th>Quantity held</th>
                </tr>
              </thead>
              <tbody>
                {held.map(({ material, quantity }) => (
                  <tr key={material.id}>
                    <td className="font-medium text-[#252C28]">{material.name}</td>
                    <td>{material.code || "—"}<span className="mt-1 block text-[10px] text-[#838A85]">{material.category}</span></td>
                    <td>{formatQuantity(quantity, material.unit)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="text-xs text-[#858C87]">This staff member has no outstanding material custody.</p>
          )}
        </div>
      </section>
    </div>
  )
}

function PanelTitle({ title, caption }: { title: string; caption: string }) {
  return <div className="border-b border-[#EDEDE7] px-5 py-4 sm:px-6"><h3 className="text-sm font-semibold text-[#202623]">{title}</h3><p className="mt-1 text-[11px] text-[#838A85]">{caption}</p></div>
}

function Metric({ label, value, caption }: { label: string; value: string; caption: string }) {
  return <div className="surface-card p-4 sm:p-5"><p className="text-[11px] font-medium text-[#737A75]">{label}</p><p className="mt-2 text-[24px] font-semibold tracking-tight text-[#171C1B]">{value}</p><p className="mt-1 text-[10px] text-[#858C87]">{caption}</p></div>
}

function Empty({ title, description }: { title: string; description: string }) {
  return <div className="flex flex-col items-center px-5 py-12 text-center"><span className="flex size-11 items-center justify-center rounded-full border border-[#EAEAE3] bg-[#FBFAF7] text-[#858C87]"><Package size={19} /></span><p className="mt-3 text-xs font-semibold text-[#343B37]">{title}</p><p className="mt-1 max-w-[380px] text-[11px] leading-relaxed text-[#858C87]">{description}</p></div>
}

function dialogTitle(kind: Exclude<DialogKind, null>) {
  return { receive: "Receive warehouse stock", issue: "Issue materials to staff", transfer: "Transfer materials between staff", consume: "Submit daily material usage", return: "Confirm unused material return", damage: "Report damaged material" }[kind]
}

function Field({ label, value, onChange, required, type = "text", min, step }: { label: string; value: string; onChange: (value: string) => void; required?: boolean; type?: string; min?: string; step?: string }) {
  const id = label.toLowerCase().replace(/[^a-z0-9]+/g, "-")
  return <label className="field-label" htmlFor={id}><span className="field-label-copy"><span>{label}</span>{required && <span className="field-required" aria-hidden="true">*</span>}</span><input id={id} className="field-input" type={type} min={min} step={step} value={value} onChange={(event) => onChange(event.target.value)} required={required} /></label>
}

function Select({ label, value, onChange, options, allowEmpty, emptyLabel = "Select an option" }: { label: string; value: string; onChange: (value: string) => void; options: [string, string][]; allowEmpty?: boolean; emptyLabel?: string }) {
  const id = label.toLowerCase().replace(/[^a-z0-9]+/g, "-")
  return <label className="field-label" htmlFor={id}><span className="field-label-copy"><span>{label}</span></span><select id={id} className="field-input" value={value} onChange={(event) => onChange(event.target.value)} required={!allowEmpty}><option value="">{emptyLabel}</option>{options.map(([optionValue, optionLabel]) => <option key={optionValue} value={optionValue}>{optionLabel}</option>)}</select></label>
}

function TextArea({ label, value, onChange, required }: { label: string; value: string; onChange: (value: string) => void; required?: boolean }) {
  const id = label.toLowerCase().replace(/[^a-z0-9]+/g, "-")
  return <label className="field-label" htmlFor={id}><span className="field-label-copy"><span>{label}</span>{required && <span className="field-required" aria-hidden="true">*</span>}</span><textarea id={id} className="field-input min-h-20 resize-y py-2.5" value={value} onChange={(event) => onChange(event.target.value)} required={required} /></label>
}
