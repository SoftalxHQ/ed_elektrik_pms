"use client"

import { useMemo, useState } from "react"
import { createPortal } from "react-dom"
import { Banknote, Download, Plus, X } from "lucide-react"
import { companyDatedFilename, companyExportTitle, excelSheetName, formatMoney } from "@/lib/company-settings"
import { downloadXlsx } from "@/lib/xlsx-template"
import { useCompanySettings } from "./company-settings-context"
import { StaffSelect } from "./staff-select"
import type { StaffLoan } from "./types"
import type { StaffRecord } from "./types"

async function exportLoansXlsx(rows: StaffLoan[], companyName: string) {
  const columns = ["Reference", "Staff", "Source", "Reason", "Amount", "Remaining", "RecordedDate"]
  const data = rows.map((loan) => [
    loan.reference,
    loan.staffName,
    loan.source,
    loan.reason,
    (loan.amountKobo / 100).toFixed(2),
    (loan.remainingKobo / 100).toFixed(2),
    new Date(loan.recordedAt).toLocaleString("en-GB"),
  ])
  const title = companyExportTitle(companyName, "Loans")
  await downloadXlsx(companyDatedFilename(companyName, "loans"), excelSheetName(title), columns, data, { title })
}

export function LoansWorkspace({
  loans,
  staff,
  currentStaffId,
  canCreate,
  onRecord,
}: {
  loans: StaffLoan[]
  staff: StaffRecord[]
  currentStaffId: string
  canCreate: boolean
  onRecord: (input: { staffId: string; reason: string; amountKobo: number }) => Promise<void>
}) {
  const company = useCompanySettings()
  const [recordOpen, setRecordOpen] = useState(false)
  const [staffId, setStaffId] = useState("")
  const [reason, setReason] = useState("")
  const [amount, setAmount] = useState("")
  const [staffFilter, setStaffFilter] = useState("all")
  const [error, setError] = useState("")
  const [saving, setSaving] = useState(false)
  const issuableStaff = useMemo(
    () => staff.filter((member) => member.id !== currentStaffId && member.status === "Active"),
    [currentStaffId, staff],
  )
  const filtered = useMemo(
    () => (staffFilter === "all" ? loans : loans.filter((loan) => loan.staffId === staffFilter)),
    [loans, staffFilter],
  )
  const outstandingKobo = filtered.reduce((sum, loan) => sum + loan.remainingKobo, 0)
  const parsedAmount = Number(amount)
  const amountPreview = amount.trim() && Number.isFinite(parsedAmount) ? formatMoney(parsedAmount, company.currency) : null

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    const amountKobo = Math.round(Number(amount) * 100)
    if (!Number.isFinite(amountKobo) || amountKobo <= 0) {
      setError("Loan amount must be greater than zero.")
      return
    }
    setSaving(true)
    setError("")
    try {
      await onRecord({
        staffId,
        reason: reason.trim(),
        amountKobo,
      })
      setRecordOpen(false)
      setStaffId("")
      setReason("")
      setAmount("")
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not record this loan.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="section-kicker">STAFF LOANS</p>
          <h2 className="mt-2 text-[27px] font-semibold tracking-[-0.055em] text-[#171C1B]">Loans</h2>
          <p className="mt-1.5 text-sm text-[#737A75]">Record admin loans and recover approved query loans from payouts.</p>
        </div>
        {canCreate ? (
          <button type="button" className="button-primary self-start" onClick={() => setRecordOpen(true)}>
            <Plus size={14} /> Record loan
          </button>
        ) : null}
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="metric-card min-h-0 p-4">
          <p className="text-[10px] font-medium text-[#737A75]">Loan records</p>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-[#171C1B]">{filtered.length}</p>
        </div>
        <div className="metric-card min-h-0 p-4">
          <p className="text-[10px] font-medium text-[#737A75]">Outstanding</p>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-[#171C1B]">{formatMoney(outstandingKobo / 100, company.currency)}</p>
        </div>
        <div className="metric-card min-h-0 p-4">
          <p className="text-[10px] font-medium text-[#737A75]">Query-sourced</p>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-[#171C1B]">{filtered.filter((loan) => loan.source === "Query").length}</p>
        </div>
      </div>

      <div className="flex flex-col gap-2 rounded-md border border-[#E5E5DF] bg-white p-3 sm:flex-row sm:items-center">
        <StaffSelect
          id="loan-staff-filter"
          label="Filter by staff"
          hideLabel
          compact
          allowEmpty
          emptyLabel="All staff"
          value={staffFilter === "all" ? "" : staffFilter}
          onChange={(value) => setStaffFilter(value || "all")}
          staff={staff}
        />
        <button type="button" className="button-secondary sm:ml-auto" disabled={!filtered.length} onClick={() => { void exportLoansXlsx(filtered, company.name) }}>
          <Download size={14} /> Export XLSX
        </button>
      </div>

      <section className="surface-card overflow-hidden">
        <div className="border-b border-[#EDEDE7] px-5 py-4 sm:px-6">
          <h3 className="text-sm font-semibold text-[#202623]">Loan ledger</h3>
          <p className="mt-1 text-[11px] text-[#838A85]">{filtered.length} of {loans.length} records</p>
        </div>
        {filtered.length ? (
          <div className="overflow-x-auto">
            <table className="data-table min-w-[720px]">
              <thead>
                <tr>
                  <th>Staff</th>
                  <th>Source</th>
                  <th>Reason</th>
                  <th>Amount</th>
                  <th>Remaining</th>
                  <th>Recorded</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((loan) => (
                  <tr key={loan.id}>
                    <td>
                      <span className="font-semibold text-[#252C28]">{loan.staffName}</span>
                      <span className="mt-1 block text-[11px] text-[#8A908C]">{loan.reference}</span>
                    </td>
                    <td>{loan.source}</td>
                    <td>{loan.reason}</td>
                    <td>{formatMoney(loan.amountKobo / 100, company.currency)}</td>
                    <td>{formatMoney(loan.remainingKobo / 100, company.currency)}</td>
                    <td>{new Date(loan.recordedAt).toLocaleString("en-GB")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="px-5 py-12 text-center">
            <Banknote className="mx-auto text-[#C4C8C3]" size={22} />
            <p className="mt-3 text-xs font-semibold text-[#343B37]">No loans recorded</p>
            <p className="mt-1 text-[11px] text-[#858C87]">Admin loans and approved query loans appear here.</p>
          </div>
        )}
      </section>

      {recordOpen && canCreate && typeof document !== "undefined" ? createPortal(
        <div className="dialog-scrim" onMouseDown={(event) => { if (event.target === event.currentTarget) setRecordOpen(false) }}>
          <section role="dialog" aria-modal="true" aria-labelledby="record-loan-title" className="dialog-panel w-full max-w-[480px]">
            <div className="flex items-start justify-between border-b border-[#EAEAE3] px-5 py-4">
              <div>
                <p className="section-kicker">RECORD LOAN</p>
                <h2 id="record-loan-title" className="mt-1 text-lg font-semibold tracking-[-0.035em] text-[#171C1B]">Staff loan</h2>
              </div>
              <button type="button" className="icon-button" aria-label="Close dialog" onClick={() => setRecordOpen(false)}><X size={17} /></button>
            </div>
            <form onSubmit={submit} className="dialog-body flex flex-col gap-3 px-5 py-4">
              {error ? <p role="alert" className="rounded-md border border-[#F2C9BC] bg-[#FFF4F0] px-3 py-2.5 text-xs text-[#A44323]">{error}</p> : null}
              <StaffSelect id="loan-staff" label="Staff" value={staffId} onChange={setStaffId} staff={issuableStaff} required />
              {issuableStaff.length === 0 ? <p className="text-[11px] text-[#838A85]">No other active staff accounts are available to assign this loan.</p> : null}
              <label className="field-label">
                <span className="field-label-copy"><span>Reason</span><span className="field-required" aria-hidden="true">*</span></span>
                <textarea className="field-input min-h-16 resize-y py-2" rows={2} value={reason} onChange={(event) => setReason(event.target.value)} required />
              </label>
              <label className="field-label">
                <span className="field-label-copy"><span>Amount ({company.currency})</span><span className="field-required" aria-hidden="true">*</span></span>
                <input className="field-input" type="number" min="0.01" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} required />
                {amountPreview ? <span className="mt-1 text-[11px] text-[#838A85]">{amountPreview}</span> : null}
              </label>
              <div className="mt-2 flex justify-end gap-2">
                <button type="button" className="button-secondary" onClick={() => setRecordOpen(false)}>Cancel</button>
                <button type="submit" className="button-primary" disabled={saving}>{saving ? "Recording…" : "Record loan"}</button>
              </div>
            </form>
          </section>
        </div>,
        document.body,
      ) : null}
    </div>
  )
}
