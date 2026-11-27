"use client"

import { useEffect, useState } from "react"
import { X } from "lucide-react"
import { newId } from "@/lib/utils"
import { defaultCompanySettings } from "@/lib/company-settings"
import { measurementUnits } from "@/lib/measurement-units"
import { InstallationTypeSelect } from "./installation-type-select"
import { MaterialSelect } from "./material-select"
import { SearchableSelect } from "./searchable-select"
import { StaffSelect } from "./staff-select"
import { roleDescriptions, staffRoles, type JobRecord, type JobStatus, type MaterialRecord, type PaymentStatus, type StaffRecord } from "./types"

export type RecordKind = "job" | "staff" | "material" | "usage" | "damage" | "payment" | "report"
export type ReportStatus = "Not Started" | "In Progress" | "Completed" | "Unable to Complete" | "Requires Follow-up"

export interface SessionRecord {
  id: string
  primary: string
  secondary: string
  detail: string
  status: string
  createdAt: string
  staffId?: string
  customer?: string
  reference?: string
  amountKobo?: number
  paymentDate?: string
  paymentSource?: string
  clientShare?: "80" | "20" | "100"
  staffName?: string
  jobId?: string
  installationDate?: string
  materialsUsed?: string
  challenges?: string
  remarks?: string
}

export type RecordSave =
  | { kind: "job"; value: JobRecord }
  | { kind: "staff"; value: StaffRecord; password?: string }
  | { kind: "material"; value: MaterialRecord }
  | { kind: "usage" | "damage" | "payment" | "report"; value: SessionRecord }

const titles: Record<RecordKind, string> = {
  job: "Create job",
  staff: "Add staff member",
  material: "Add material",
  usage: "Record material usage",
  damage: "Report damaged material",
  payment: "Record staff payment",
  report: "Submit job report",
}

export function CreateRecordDialog({
  kind,
  jobs,
  staff,
  materials = [],
  onClose,
  onSave,
  currentStaffId,
  initialJobFn = "",
  initialReportStatus = "In Progress",
  units = [...measurementUnits],
  categories = defaultCompanySettings.categories,
  currency = "NGN",
}: {
  kind: RecordKind
  jobs: JobRecord[]
  staff: StaffRecord[]
  materials?: MaterialRecord[]
  onClose: () => void
  onSave: (record: RecordSave) => void | Promise<void>
  currentStaffId?: string
  initialJobFn?: string
  initialReportStatus?: ReportStatus
  units?: string[]
  categories?: readonly string[]
  currency?: string
}) {
  const [error, setError] = useState("")
  const [saving, setSaving] = useState(false)
  const [values, setValues] = useState<Record<string, string>>({
    fn: initialJobFn,
    customer: "",
    phone: "",
    location: "",
    type: "",
    staff: "",
    paymentAmount: "",
    scheduledDate: "",
    firstName: "",
    lastName: "",
    staffId: "",
    email: "",
    department: "Operations",
    jobTitle: "Installation Staff",
    employmentDate: new Date().toISOString().slice(0, 10),
    supervisor: "",
    supervisorId: "",
    role: "Installation Staff",
    address: "",
    code: "",
    unit: "",
    material: "",
    materialId: "",
    quantity: "",
    otherCategory: "",
    description: "",
    amount: "",
    reference: "",
    paidStaffId: "",
    clientShare: "",
    work: "",
    status: kind === "job" ? "Pending" : kind === "staff" ? "Active" : "Pending activation",
    paymentStatus: "Not recorded",
    source: "",
    category: kind === "material" ? (categories.find((category) => category === "General") ?? categories[0] ?? "General") : "Accidental damage during installation",
    date: new Date().toISOString().slice(0, 10),
    reportStatus: initialReportStatus,
    installationDate: new Date().toISOString().slice(0, 10),
    staffIds: "",
    materialsUsed: "",
    challenges: "",
    remarks: "",
    password: "",
  })

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose()
    }
    document.addEventListener("keydown", handleKeyDown)
    return () => document.removeEventListener("keydown", handleKeyDown)
  }, [onClose])

  function update(key: string, value: string) {
    setValues((current) => ({ ...current, [key]: value }))
    setError("")
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const now = new Date().toISOString()
    const id = newId()
    setSaving(true)
    setError("")

    try {
    if (kind === "job") {
      if (jobs.some((job) => job.fn.trim().toLowerCase() === values.fn?.trim().toLowerCase())) {
        setError("That FN already exists. Each job needs a unique FN.")
        return
      }
      const assignedStaffIds = values.staffIds.split(",").filter(Boolean)
      const paymentAmount = values.paymentAmount.trim()
      const value: JobRecord = {
        id,
        fn: values.fn.trim(),
        customer: values.customer.trim(),
        phone: values.phone.trim(),
        location: values.location.trim(),
        type: values.type.trim(),
        staff: staff.filter((member) => assignedStaffIds.includes(member.id)).map((member) => member.name).join(", "),
        staffIds: assignedStaffIds,
        status: values.status as JobStatus,
        paymentStatus: values.paymentStatus as PaymentStatus | "Not recorded",
        paymentAmountKobo: paymentAmount ? Math.round(Number(paymentAmount) * 100) : null,
        scheduledDate: values.scheduledDate,
        createdAt: now,
        updatedAt: now,
      }
      await onSave({ kind, value })
      return
    }

    if (kind === "staff") {
      const staffId = values.staffId.trim()
      const duplicate = staff.some((member) => (staffId && member.staffId.toLowerCase() === staffId.toLowerCase()) || member.email.toLowerCase() === values.email.trim().toLowerCase())
      if (duplicate) {
        setError("A staff member with this ID or email already exists.")
        return
      }
      const value: StaffRecord = {
        id,
        name: `${values.firstName.trim()} ${values.lastName.trim()}`.trim(),
        email: values.email.trim(),
        phone: values.phone.trim(),
        address: values.address.trim(),
        staffId,
        role: values.role as StaffRecord["role"],
        department: values.department.trim(),
        jobTitle: values.jobTitle.trim(),
        employmentDate: values.employmentDate,
        supervisor: values.supervisor.trim(),
        status: values.status as StaffRecord["status"],
        createdAt: now,
      }
      await onSave({ kind, value })
      return
    }

    if (kind === "material") {
      const value: MaterialRecord = {
        id,
        name: values.name.trim(),
        code: values.code.trim(),
        category: values.category.trim(),
        unit: values.unit.trim(),
        description: values.description.trim(),
        reorderThreshold: Number(values.reorderThreshold) || 0,
        active: true,
        createdAt: now,
      }
      await onSave({ kind, value })
      return
    }

    if (kind === "usage") {
      const job = jobs.find((entry) => entry.fn.toLowerCase() === values.fn.trim().toLowerCase())
      if (!job) {
        setError("Enter the FN of an existing job.")
        return
      }
      await onSave({ kind, value: { id, primary: values.fn.trim(), secondary: values.material.trim(), detail: `${values.quantity} ${values.unit}`, status: "Recorded", createdAt: new Date(`${values.date}T00:00:00`).toISOString() } })
      return
    }

    if (kind === "damage") {
      await onSave({ kind, value: { id, primary: values.fn.trim(), secondary: values.material.trim(), detail: `${values.quantity} ${values.unit} · ${values.category}${values.otherCategory ? ` — ${values.otherCategory}` : ""} · ${values.description.trim()}`, status: "Pending Approval", createdAt: now } })
      return
    }

    if (kind === "payment") {
      if (!values.fn.trim()) {
        setError("Enter a job FN or work code.")
        return
      }
      const paidStaff = staff.filter((member) => member.status === "Active").find((member) => member.id === values.paidStaffId)
      if (!paidStaff) {
        setError("Select which staff member received this payment.")
        return
      }
      const amount = Number(values.amount)
      const amountKobo = Number.isFinite(amount) ? Math.round(amount * 100) : 0
      if (amountKobo <= 0) {
        setError("Enter a payment greater than zero.")
        return
      }
      if (values.clientShare !== "80" && values.clientShare !== "20" && values.clientShare !== "100") {
        setError("Choose 80%, 20% remainder, or 100% full client payment.")
        return
      }
      const matchedJob = jobs.find((entry) => entry.fn.trim().toLowerCase() === values.fn.trim().toLowerCase())
      if (!matchedJob) {
        setError("Client payment share needs a known job FN.")
        return
      }
      const currentShare = matchedJob.clientPaymentShare ?? "Not recorded"
      if (currentShare === "100%") {
        setError("Client payment complete")
        return
      }
      if (values.clientShare === "20" && currentShare !== "80%") {
        setError("No 80% recorded yet")
        return
      }
      if (values.clientShare === "80" && currentShare === "80%") {
        setError("Already 80% recorded")
        return
      }
      await onSave({ kind, value: { id, primary: values.fn.trim(), secondary: values.reference.trim() || "No reference", detail: String(amount), amountKobo, paymentDate: values.date, reference: values.reference.trim(), paymentSource: values.source.trim(), clientShare: values.clientShare, staffId: paidStaff.id, staffName: paidStaff.name, status: "Recorded", createdAt: new Date(`${values.date}T00:00:00`).toISOString() } })
      return
    }

    const job = jobs.find((entry) => entry.fn.toLowerCase() === values.fn.trim().toLowerCase())
    if (!job) {
      setError("Enter the FN of an existing job.")
      return
    }
    if (job.status === "Completed") {
      setError("This job is already completed.")
      return
    }
    await onSave({ kind, value: { id, primary: values.fn.trim(), secondary: values.date, detail: values.work.trim(), status: values.reportStatus, customer: job.customer, staffId: currentStaffId || job.staffIds?.[0], reference: `IR-${new Date().getFullYear()}-${id.slice(0, 8).toUpperCase()}`, staffName: staff.find((member) => member.id === currentStaffId)?.name || staff.find((member) => job.staffIds?.includes(member.id))?.name, materialsUsed: values.materialsUsed.trim(), challenges: values.challenges.trim(), remarks: values.remarks.trim(), createdAt: new Date(`${values.date}T00:00:00`).toISOString() } })
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not save this record.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#101513]/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-5" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section role="dialog" aria-modal="true" aria-labelledby="record-dialog-title" className="dialog-panel w-full max-w-[560px]">
        <div className="flex items-start justify-between border-b border-[#EAEAE3] px-5 py-4 sm:px-6">
          <div><p className="section-kicker">WORKSPACE</p><h2 id="record-dialog-title" className="mt-1 text-lg font-semibold tracking-[-0.035em] text-[#171C1B]">{titles[kind]}</h2></div>
          <button type="button" onClick={onClose} className="icon-button" aria-label="Close dialog"><X size={17} /></button>
        </div>
        <form onSubmit={submit} className="flex max-h-[calc(100dvh-110px)] flex-col">
          <div className="form-fields overflow-y-auto px-5 py-5 sm:px-6">
            {error ? <p role="alert" className="rounded-md border border-[#F2C9BC] bg-[#FFF4F0] px-3 py-2.5 text-xs text-[#A44323]">{error}</p> : null}
            {kind === "job" && <>
              <div className="form-grid"><Field label="FN / Job reference" value={values.fn} onChange={(value) => update("fn", value)} required placeholder="e.g. 2026-0142" /><Field label="Customer name" value={values.customer} onChange={(value) => update("customer", value)} required placeholder="Full name" /></div>
              <div className="form-grid"><Field label="Customer phone" value={values.phone} onChange={(value) => update("phone", value)} placeholder="Optional" /><InstallationTypeSelect id="job-installation-type" value={values.type} onChange={(value) => update("type", value)} extraTypes={jobs.map((job) => job.type)} required /></div>
              <Field label="Installation location" value={values.location} onChange={(value) => update("location", value)} placeholder="Customer address or site" />
              <div className="form-grid"><AssignedStaffField staff={staff} value={values.staffIds} onChange={(value) => update("staffIds", value)} /><Field label="Scheduled date" type="date" value={values.scheduledDate} onChange={(value) => update("scheduledDate", value)} /></div>
              <div className="form-grid"><SelectField label="Job status" value={values.status} onChange={(value) => update("status", value)} options={["Pending", "Assigned", "In Progress", "Completed", "On Hold", "Cancelled"]} /><SelectField label="Payment status" value={values.paymentStatus} onChange={(value) => update("paymentStatus", value)} options={["Not recorded", "Unpaid", "Partially Paid", "Paid"]} /></div>
              <Field label={`Staff amount due (${currency})`} type="number" value={values.paymentAmount} onChange={(value) => update("paymentAmount", value)} placeholder="Optional" min="0.01" step="0.01" />
              <p className="form-hint">A completed job does not automatically mean the assigned staff has been paid.</p>
            </>}
            {kind === "staff" && <>
              <div className="form-grid"><Field label="First name" value={values.firstName} onChange={(value) => update("firstName", value)} required placeholder="First name" /><Field label="Last name" value={values.lastName} onChange={(value) => update("lastName", value)} required placeholder="Last name" /></div>
              <div className="form-grid"><Field label="Email address" type="email" value={values.email} onChange={(value) => update("email", value)} required placeholder="name@company.com" /><Field label="Phone number" value={values.phone} onChange={(value) => update("phone", value)} placeholder="Optional" /></div>
              <div className="form-grid"><Field label="Staff ID" value={values.staffId} onChange={(value) => update("staffId", value)} placeholder="Generated if left blank" /><Field label="Department" value={values.department} onChange={(value) => update("department", value)} required /></div>
              <div className="form-grid"><Field label="Job title" value={values.jobTitle} onChange={(value) => update("jobTitle", value)} required /><Field label="Employment date" type="date" value={values.employmentDate} onChange={(value) => update("employmentDate", value)} required /></div>
              <div className="form-grid"><SelectField label="Primary role" value={values.role} onChange={(value) => update("role", value)} options={[...staffRoles]} /><SelectField label="Account status" value={values.status} onChange={(value) => update("status", value)} options={["Pending activation", "Active", "Suspended"]} /></div>
              <StaffSelect id="new-staff-supervisor" label="Assigned supervisor" value={values.supervisorId} onChange={(value) => { update("supervisorId", value); update("supervisor", staff.find((member) => member.id === value)?.name ?? "") }} staff={staff.filter((member) => member.status === "Active")} allowEmpty emptyLabel="No supervisor" />
              <TextField label="Residential address" value={values.address} onChange={(value) => update("address", value)} placeholder="Optional" />
              <div className="form-note"><strong>{values.role}</strong><span> {roleDescriptions[values.role as StaffRecord["role"]]} A temporary password is emailed. There is no public sign-up.</span></div>
            </>}
            {kind === "material" && <>
              <div className="form-grid"><Field label="Material name" value={values.name} onChange={(value) => update("name", value)} required placeholder="e.g. Electrical cable" /><Field label="Material code / SKU" value={values.code} onChange={(value) => update("code", value)} placeholder="Optional" /></div>
              <div className="form-grid"><SearchableSelect id="material-category" label="Category" value={values.category} onChange={(value) => update("category", value)} emptyLabel="Select a category" required emptyMessage="No categories match that search." options={categories.map((category) => ({ id: category, label: category }))} /><SearchableSelect id="material-unit" label="Unit of measurement" value={values.unit} onChange={(value) => update("unit", value)} emptyLabel="Select a unit" required emptyMessage="No units match that search." options={units.map((unit) => ({ id: unit, label: unit }))} /></div>
              <div className="form-grid"><Field label="Reorder threshold" type="number" min="0" step="any" value={values.reorderThreshold} onChange={(value) => update("reorderThreshold", value)} /><Field label="Description" value={values.description} onChange={(value) => update("description", value)} placeholder="Optional" /></div>
              <div className="form-note"><strong>Starting balance</strong><span> Record received stock separately to preserve the movement history.</span></div>
            </>}
            {kind === "usage" && <>
              <div className="form-grid"><Field label="Job FN" value={values.fn} onChange={(value) => update("fn", value)} required placeholder="Existing job FN" /><MaterialSelect id="usage-material" label="Material used" value={values.materialId} onChange={(value) => { const material = materials.find((entry) => entry.id === value); update("materialId", value); update("material", material?.name ?? ""); update("unit", material?.unit ?? "") }} materials={materials.filter((material) => material.active)} emptyLabel="Select a material" required /></div>
              <div className="form-grid"><Field label="Quantity" type="number" min="0.01" step="any" value={values.quantity} onChange={(value) => update("quantity", value)} required placeholder="0" /><Field label="Unit" value={values.unit} onChange={(value) => update("unit", value)} required placeholder="e.g. metres, units" /></div>
              <Field label="Usage date" type="date" value={values.date} onChange={(value) => update("date", value)} required />
              <div className="form-note"><strong>Usage record</strong><span> This is separate from damaged or returned material; no physical stock balance is assumed.</span></div>
            </>}
            {kind === "damage" && <>
              <div className="form-grid"><Field label="Job FN" value={values.fn} onChange={(value) => update("fn", value)} required placeholder="Existing job FN" /><MaterialSelect id="damage-material" label="Material damaged" value={values.materialId} onChange={(value) => { const material = materials.find((entry) => entry.id === value); update("materialId", value); update("material", material?.name ?? ""); update("unit", material?.unit ?? "") }} materials={materials.filter((material) => material.active)} emptyLabel="Select a material" required /></div>
              <div className="form-grid"><Field label="Quantity" type="number" min="0.01" step="any" value={values.quantity} onChange={(value) => update("quantity", value)} required placeholder="0" /><Field label="Unit" value={values.unit} onChange={(value) => update("unit", value)} required placeholder="e.g. units" /></div>
              <SelectField label="Damage category" value={values.category} onChange={(value) => update("category", value)} options={["Accidental damage during installation", "Material defective before installation", "Material damaged during transportation", "Incorrect material supplied", "Material damaged during handling", "Environmental damage", "Other"]} />
              {values.category === "Other" && <Field label="Explain other damage category" value={values.otherCategory} onChange={(value) => update("otherCategory", value)} required placeholder="Required explanation" />}
              <TextField label="Description" value={values.description} onChange={(value) => update("description", value)} required placeholder="Describe what happened" />
              <div className="form-note"><strong>Pending approval</strong><span> A pending report does not change stock until it is approved.</span></div>
            </>}
            {kind === "payment" && <>
              <div className="form-grid"><Field label="Job FN / Code" value={values.fn} onChange={(value) => update("fn", value)} required placeholder="Job FN or other work code" /><Field label={`Amount paid (${currency})`} type="number" min="0.01" step="0.01" value={values.amount} onChange={(value) => update("amount", value)} required placeholder="0.00" /></div>
              <StaffSelect id="payment-staff" label="Paid to staff" value={values.paidStaffId} onChange={(value) => update("paidStaffId", value)} staff={staff.filter((member) => member.status === "Active")} emptyLabel="Select staff" required />
              {(() => {
                const matchedJob = jobs.find((entry) => entry.fn.trim().toLowerCase() === values.fn.trim().toLowerCase())
                const share = matchedJob?.clientPaymentShare ?? (matchedJob ? "Not recorded" : undefined)
                const complete = share === "100%"
                const label = share === "80%" ? "80% received · 20% pending" : share === "100%" ? "Complete (100%)" : share ? "Not recorded" : "Enter a known job FN"
                return <>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-[#737A75]">Current client payment</span>
                    <span className="status-badge">{label}</span>
                  </div>
                  <label className="field-label" htmlFor="payment-client-share">
                    <span className="field-label-copy"><span>Client payment tranche</span><span className="field-required" aria-hidden="true">*</span></span>
                    <select id="payment-client-share" className="field-input" required={!complete} disabled={complete} value={values.clientShare} onChange={(event) => update("clientShare", event.target.value)}>
                      <option value="">Select 80%, 20% remainder, or 100%</option>
                      <option value="80">80% (first payment)</option>
                      <option value="20">20% remainder (complete to 100%)</option>
                      <option value="100">100% (full client payment)</option>
                    </select>
                  </label>
                  <p className="form-hint">{complete ? "Client payment is already 100%. Choose another FN to record a new tranche." : "Choose 80% for the first client payment, 20% remainder to complete 100%, or 100% if the full amount arrived at once."}</p>
                </>
              })()}
              <div className="form-grid"><Field label="Payment date" type="date" value={values.date} onChange={(value) => update("date", value)} required /><Field label="Payment reference" value={values.reference} onChange={(value) => update("reference", value)} placeholder="Optional" /></div>
              <Field label="Payment source" value={values.source} onChange={(value) => update("source", value)} placeholder="Bank transfer, cash, etc." />
              <div className="form-note"><strong>Manual payment</strong><span> Staff are paid at their profile rate. 80%, 20% remainder, or 100% is client receipt tracking for admin only.</span></div>
            </>}
            {kind === "report" && <>
              <div className="form-grid"><label className="field-label" htmlFor="report-job-fn"><span className="field-label-copy"><span>Assigned installation</span><span className="field-required" aria-hidden="true">*</span></span><select id="report-job-fn" className="field-input" value={values.fn} required onChange={(event) => update("fn", event.target.value)}><option value="">Select an assigned job</option>{jobs.filter((job) => job.status !== "Completed").map((job) => <option key={job.id} value={job.fn}>{job.fn} · {job.customer}</option>)}</select></label><label className="field-label" htmlFor="report-date"><span className="field-label-copy"><span>Report date</span></span><input id="report-date" className="field-input" value={new Date(`${values.date}T00:00:00`).toLocaleDateString("en-GB")} readOnly /></label></div>
              {jobs.find((job) => job.fn.toLowerCase() === values.fn.trim().toLowerCase())?.customer && <p className="-mt-2 text-[10px] text-[#737A75]">Customer: <strong className="font-semibold text-[#454D47]">{jobs.find((job) => job.fn.toLowerCase() === values.fn.trim().toLowerCase())?.customer}</strong></p>}
              <SelectField label="Installation status" value={values.reportStatus} onChange={(value) => update("reportStatus", value)} options={["Not Started", "In Progress", "Completed", "Unable to Complete", "Requires Follow-up"]} />
              <TextField label="Work completed" value={values.work} onChange={(value) => update("work", value)} required placeholder="Summarise work performed" />
              <TextField label="Materials used and quantities" value={values.materialsUsed} onChange={(value) => update("materialsUsed", value)} placeholder="e.g. 12 m cable; 4 connectors" />
              <TextField label="Challenges encountered" value={values.challenges} onChange={(value) => update("challenges", value)} placeholder="Optional" />
              <TextField label="Additional remarks" value={values.remarks} onChange={(value) => update("remarks", value)} placeholder="Optional" />
              <div className="form-note"><strong>Multiple visits supported</strong><span> Each submission creates a separate report linked to this FN.</span></div>
            </>}
          </div>
          <div className="flex items-center justify-between gap-3 border-t border-[#EAEAE3] bg-[#FBFAF7] px-5 py-3.5 sm:px-6">
            <button type="button" onClick={onClose} className="button-quiet" disabled={saving}>Cancel</button>
            <button type="submit" className="button-primary" disabled={saving}>{saving ? "Saving…" : kind === "report" ? "Submit job report" : kind === "damage" ? "Submit for approval" : kind === "payment" ? "Record payment" : kind === "staff" ? "Add staff member" : kind === "material" ? "Add material" : kind === "usage" ? "Record usage" : "Create job"}</button>
          </div>
        </form>
      </section>
    </div>
  )
}

function AssignedStaffField({ staff, value, onChange }: { staff: StaffRecord[]; value: string; onChange: (value: string) => void }) {
  const selectedIds = value.split(",").filter(Boolean)
  const selected = staff.filter((member) => selectedIds.includes(member.id))
  const available = staff.filter((member) => member.status === "Active" && !selectedIds.includes(member.id))
  return (
    <fieldset className="field-label min-w-0">
      <legend className="field-label-copy">Assigned staff</legend>
      {selected.length > 0 && (
        <div className="mb-1.5 flex flex-wrap gap-1.5">
          {selected.map((member) => (
            <button
              key={member.id}
              type="button"
              className="inline-flex items-center gap-1 rounded-full border border-[#E3E4DD] bg-white px-2 py-1 text-[10px] font-medium text-[#3B423E]"
              onClick={() => onChange(selectedIds.filter((id) => id !== member.id).join(","))}
            >
              {member.name}
              <span className="text-[#8A908C]" aria-hidden="true">×</span>
              <span className="sr-only">Remove {member.name}</span>
            </button>
          ))}
        </div>
      )}
      <StaffSelect
        id="job-assigned-staff"
        label="Assigned staff"
        hideLabel
        value=""
        onChange={(id) => { if (id) onChange([...selectedIds, id].join(",")) }}
        staff={available}
        emptyLabel={available.length ? "Search staff to assign" : selected.length ? "All active staff assigned" : "Add active staff first"}
      />
      <span className="text-[9px] font-normal text-[#858C87]">Search and add one or more staff members.</span>
    </fieldset>
  )
}

function Field({ label, value, onChange, required, placeholder, type = "text", min, step }: { label: string; value?: string; onChange: (value: string) => void; required?: boolean; placeholder?: string; type?: string; min?: string; step?: string }) {
  const id = label.toLowerCase().replace(/[^a-z0-9]+/g, "-")
  return <label className="field-label" htmlFor={id}><span className="field-label-copy"><span>{label}</span>{required && <span className="field-required" aria-hidden="true">*</span>}</span><input id={id} className="field-input" type={type} value={value || ""} onChange={(event) => onChange(event.target.value)} required={required} placeholder={placeholder} min={min} step={step} /></label>
}

function SelectField({ label, value, onChange, options }: { label: string; value: string; onChange: (value: string) => void; options: string[] }) {
  const id = label.toLowerCase().replace(/[^a-z0-9]+/g, "-")
  return <label className="field-label" htmlFor={id}><span className="field-label-copy"><span>{label}</span></span><select id={id} className="field-input" value={value} onChange={(event) => onChange(event.target.value)}>{options.map((option) => <option key={option}>{option}</option>)}</select></label>
}

function TextField({ label, value, onChange, required, placeholder }: { label: string; value?: string; onChange: (value: string) => void; required?: boolean; placeholder?: string }) {
  const id = label.toLowerCase().replace(/[^a-z0-9]+/g, "-")
  return <label className="field-label" htmlFor={id}><span className="field-label-copy"><span>{label}</span>{required && <span className="field-required" aria-hidden="true">*</span>}</span><textarea id={id} className="field-input min-h-24 resize-y py-2.5" value={value || ""} onChange={(event) => onChange(event.target.value)} required={required} placeholder={placeholder} /></label>
}
