"use client"

import { useEffect, useMemo, useState } from "react"
import { Plus, Trash2, X } from "lucide-react"
import { findJobByFn } from "@/lib/job-fn"
import { getLocationBalance, staffLocation } from "./inventory-ledger"
import type { ReportStatus } from "./create-record-dialog"
import type { JobRecord, MaterialRecord, StaffRecord, StockMovement } from "./types"

const reportStatuses: ReportStatus[] = ["Not Started", "In Progress", "Completed", "Unable to Complete", "Requires Follow-up"]
const formatQuantity = (quantity: number, unit: string) => `${new Intl.NumberFormat("en-GB", { maximumFractionDigits: 3 }).format(quantity)} ${unit}`

type MaterialLine = { materialId: string; quantity: string }

export type JobReportSource = "existing" | "new"

export type NewJobReportSave = {
  jobFn: string
  status: ReportStatus
  installationDate: string
  work: string
  challenges: string
  remarks: string
  items: { materialId: string; quantity: number }[]
  materialsUsed: string
  newJob?: {
    customer: string
    phone: string
    location: string
    type: string
    scheduledDate: string
  }
}

export function NewJobReportDialog({
  jobs,
  materials,
  movements,
  member,
  initialJobFn = "",
  initialStatus = "In Progress",
  initialSource = "existing",
  onClose,
  onSave,
}: {
  jobs: JobRecord[]
  materials: MaterialRecord[]
  movements: StockMovement[]
  member?: StaffRecord
  initialJobFn?: string
  initialStatus?: ReportStatus
  initialSource?: JobReportSource
  onClose: () => void
  onSave: (input: NewJobReportSave) => Promise<string>
}) {
  const today = new Date().toISOString().slice(0, 10)
  const activeMaterials = materials.filter((material) => material.active)
  const openJobs = jobs.filter((job) => job.status !== "Completed")
  const [source, setSource] = useState<JobReportSource>(initialJobFn ? "existing" : initialSource)
  const [fn, setFn] = useState(initialJobFn)
  const [customer, setCustomer] = useState("")
  const [phone, setPhone] = useState("")
  const [location, setLocation] = useState("")
  const [type, setType] = useState("")
  const [scheduledDate, setScheduledDate] = useState(today)
  const [date, setDate] = useState(today)
  const [installationDate, setInstallationDate] = useState(today)
  const [status, setStatus] = useState<ReportStatus>(initialStatus)
  const [work, setWork] = useState("")
  const [challenges, setChallenges] = useState("")
  const [remarks, setRemarks] = useState("")
  const [rows, setRows] = useState<MaterialLine[]>([{ materialId: activeMaterials[0]?.id ?? "", quantity: "" }])
  const [error, setError] = useState("")
  const [saving, setSaving] = useState(false)

  const selectedJob = findJobByFn(jobs, fn)
  const custodyByMaterial = useMemo(() => {
    if (!member) return {} as Record<string, number>
    const location = staffLocation(member.id)
    return Object.fromEntries(activeMaterials.map((material) => [material.id, getLocationBalance(movements, material.id, location)]))
  }, [activeMaterials, member, movements])

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose()
    }
    document.addEventListener("keydown", handleKeyDown)
    return () => document.removeEventListener("keydown", handleKeyDown)
  }, [onClose])

  function updateRow(index: number, key: keyof MaterialLine, value: string) {
    setRows((current) => current.map((row, rowIndex) => (rowIndex === index ? { ...row, [key]: value } : row)))
    setError("")
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    if (source === "existing") {
      const job = findJobByFn(jobs, fn)
      if (!job) {
        setError("Select an assigned job.")
        return
      }
      if (job.status === "Completed") {
        setError("This job is already completed.")
        return
      }
    } else if (!fn.trim() || !customer.trim() || !location.trim() || !type.trim()) {
      setError("Enter the FN, customer, location and installation type for the new job.")
      return
    }
    const items = rows.map((row) => ({ materialId: row.materialId, quantity: Number(row.quantity) }))
    if (!items.length || items.some((item) => !item.materialId || !Number.isFinite(item.quantity) || item.quantity <= 0)) {
      setError("Choose a material and enter a quantity greater than zero for every line.")
      return
    }
    if (new Set(items.map((item) => item.materialId)).size !== items.length) {
      setError("Use one line per material; combine duplicate material quantities.")
      return
    }
    if (!work.trim()) {
      setError("Summarise the work completed.")
      return
    }
    const materialsUsed = items
      .map((item) => {
        const material = materials.find((entry) => entry.id === item.materialId)
        return material ? `${item.quantity} ${material.unit} ${material.name}` : `${item.quantity}`
      })
      .join("; ")
    setSaving(true)
    setError("")
    try {
      const result = await onSave({
        jobFn: fn.trim(),
        status,
        installationDate,
        work: work.trim(),
        challenges: challenges.trim(),
        remarks: remarks.trim(),
        items,
        materialsUsed,
        newJob: source === "new"
          ? {
              customer: customer.trim(),
              phone: phone.trim() || "Not provided",
              location: location.trim(),
              type: type.trim(),
              scheduledDate,
            }
          : undefined,
      })
      if (result) {
        setError(result)
        return
      }
      onClose()
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#101513]/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-5" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section role="dialog" aria-modal="true" aria-labelledby="new-job-report-title" className="dialog-panel w-full max-w-[620px]">
        <div className="flex items-start justify-between border-b border-[#EAEAE3] px-5 py-4 sm:px-6">
          <div>
            <p className="section-kicker">FIELD REPORTS</p>
            <h2 id="new-job-report-title" className="mt-1 text-lg font-semibold tracking-[-0.035em] text-[#171C1B]">{source === "new" ? "New job report" : "Existing job report"}</h2>
          </div>
          <button type="button" onClick={onClose} className="icon-button" aria-label="Close dialog"><X size={17} /></button>
        </div>
        <form onSubmit={submit} className="flex max-h-[calc(100dvh-110px)] flex-col">
          <div className="flex gap-1 border-b border-[#EAEAE3] px-5 sm:px-6">
            <button type="button" className={`px-3 py-2.5 text-[11px] font-semibold ${source === "existing" ? "border-b-2 border-[#F36B38] text-[#252C28]" : "text-[#737A75]"}`} onClick={() => { setSource("existing"); setError("") }}>Existing job</button>
            <button type="button" className={`px-3 py-2.5 text-[11px] font-semibold ${source === "new" ? "border-b-2 border-[#F36B38] text-[#252C28]" : "text-[#737A75]"}`} onClick={() => { setSource("new"); setError("") }}>New job</button>
          </div>
          <div className="form-fields overflow-y-auto px-5 py-5 sm:px-6">
            {source === "existing" ? (
            <div className="form-grid">
              <label className="field-label" htmlFor="new-report-fn">
                <span className="field-label-copy"><span>Assigned installation</span><span className="field-required" aria-hidden="true">*</span></span>
                <select id="new-report-fn" className="field-input" value={fn} required onChange={(event) => { setFn(event.target.value); setError("") }}>
                  <option value="">Select an assigned job</option>
                  {openJobs.map((job) => <option key={job.id} value={job.fn}>{job.fn} · {job.customer}</option>)}
                </select>
              </label>
              <label className="field-label" htmlFor="new-report-customer">
                <span className="field-label-copy"><span>Customer name</span></span>
                <input id="new-report-customer" className="field-input" value={selectedJob?.customer ?? ""} readOnly placeholder="Filled from the job" />
              </label>
            </div>
            ) : (
            <>
            <div className="form-grid">
              <label className="field-label" htmlFor="new-report-fn">
                <span className="field-label-copy"><span>FN</span><span className="field-required" aria-hidden="true">*</span></span>
                <input id="new-report-fn" className="field-input" value={fn} required placeholder="e.g. 2026-0142" autoComplete="off" onChange={(event) => { setFn(event.target.value); setError("") }} />
              </label>
              <label className="field-label" htmlFor="new-report-customer">
                <span className="field-label-copy"><span>Customer name</span><span className="field-required" aria-hidden="true">*</span></span>
                <input id="new-report-customer" className="field-input" value={customer} required placeholder="Full name" onChange={(event) => { setCustomer(event.target.value); setError("") }} />
              </label>
            </div>
            <div className="form-grid">
              <Field label="Customer phone" value={phone} onChange={setPhone} />
              <Field label="Installation type" value={type} onChange={setType} required />
            </div>
            <Field label="Installation location" value={location} onChange={setLocation} required />
            <Field label="Scheduled date" type="date" value={scheduledDate} onChange={setScheduledDate} required />
            </>
            )}
            <label className="field-label" htmlFor="new-report-assignee">
              <span className="field-label-copy"><span>Assigned to</span></span>
              <input id="new-report-assignee" className="field-input" value={member ? `${member.name} · ${member.staffId}` : ""} readOnly />
            </label>
            <div className="form-grid">
              <Field label="Report date" type="date" value={date} onChange={setDate} required />
              <Field label="Installation date" type="date" value={installationDate} onChange={setInstallationDate} required />
            </div>
            <label className="field-label" htmlFor="new-report-status">
              <span className="field-label-copy"><span>Installation status</span></span>
              <select id="new-report-status" className="field-input" value={status} onChange={(event) => setStatus(event.target.value as ReportStatus)}>
                {reportStatuses.map((option) => <option key={option}>{option}</option>)}
              </select>
            </label>
            <TextArea label="Work completed" value={work} onChange={setWork} required placeholder="Summarise work performed" />
            {rows.map((row, index) => (
              <div key={index} className="form-grid items-end">
                <label className="field-label" htmlFor={`new-report-material-${index}`}>
                  <span className="field-label-copy"><span>Material {index + 1}</span><span className="field-required" aria-hidden="true">*</span></span>
                  <select id={`new-report-material-${index}`} className="field-input" value={row.materialId} required onChange={(event) => updateRow(index, "materialId", event.target.value)}>
                    <option value="">Select an option</option>
                    {activeMaterials.map((material) => (
                      <option key={material.id} value={material.id}>
                        {material.name} ({material.unit}) · in custody {formatQuantity(custodyByMaterial[material.id] ?? 0, material.unit)}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="flex items-end gap-2">
                  <label className="field-label min-w-0 flex-1" htmlFor={`new-report-qty-${index}`}>
                    <span className="field-label-copy"><span>Quantity</span><span className="field-required" aria-hidden="true">*</span></span>
                    <input id={`new-report-qty-${index}`} className="field-input" type="number" min="0.001" step="any" value={row.quantity} required onChange={(event) => updateRow(index, "quantity", event.target.value)} />
                  </label>
                  <button className="icon-button mb-0.5" type="button" aria-label={`Remove material line ${index + 1}`} disabled={rows.length === 1} onClick={() => setRows((current) => current.filter((_, rowIndex) => rowIndex !== index))}>
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            ))}
            <button
              type="button"
              className="button-secondary self-start !min-h-8 !text-[10px]"
              onClick={() => setRows((current) => [...current, { materialId: activeMaterials.find((material) => !current.some((row) => row.materialId === material.id))?.id ?? "", quantity: "" }])}
            >
              <Plus size={13} /> Add material line
            </button>
            <TextArea label="Challenges encountered" value={challenges} onChange={setChallenges} placeholder="Optional" />
            <TextArea label="Additional remarks" value={remarks} onChange={setRemarks} placeholder="Optional" />
            <div className="form-note"><strong>Materials used</strong><span> Each line consumes this staff member&apos;s custody for the selected FN, then the job report is saved.</span></div>
            {error && <p role="alert" className="rounded-md border border-[#F2C9BC] bg-[#FFF4F0] px-3 py-2.5 text-xs text-[#A44323]">{error}</p>}
          </div>
          <div className="flex items-center justify-between gap-3 border-t border-[#EAEAE3] bg-[#FBFAF7] px-5 py-3.5 sm:px-6">
            <button type="button" onClick={onClose} className="button-quiet" disabled={saving}>Cancel</button>
            <button type="submit" className="button-primary" disabled={saving}>{saving ? "Saving…" : "Save job report"}</button>
          </div>
        </form>
      </section>
    </div>
  )
}

function Field({ label, value, onChange, required, type = "text" }: { label: string; value: string; onChange: (value: string) => void; required?: boolean; type?: string }) {
  const id = `new-report-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`
  return <label className="field-label" htmlFor={id}><span className="field-label-copy"><span>{label}</span>{required && <span className="field-required" aria-hidden="true">*</span>}</span><input id={id} className="field-input" type={type} value={value} required={required} onChange={(event) => onChange(event.target.value)} /></label>
}

function TextArea({ label, value, onChange, required, placeholder }: { label: string; value: string; onChange: (value: string) => void; required?: boolean; placeholder?: string }) {
  const id = `new-report-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`
  return <label className="field-label" htmlFor={id}><span className="field-label-copy"><span>{label}</span>{required && <span className="field-required" aria-hidden="true">*</span>}</span><textarea id={id} className="field-input min-h-20 resize-y py-2.5" value={value} required={required} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} /></label>
}
