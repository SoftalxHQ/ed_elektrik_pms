"use client"

import { useState } from "react"
import { CircleDollarSign, Wallet } from "lucide-react"
import { formatMoney } from "@/lib/company-settings"
import { useCompanySettings } from "./company-settings-context"

export type PendingPayoutLine = {
  id: string
  jobId: string
  fn: string
  customer: string
  amountDueKobo: number
  amountPaidKobo: number
  remainingKobo: number
  status: string
}

export type PendingPayoutGroup = {
  staffId: string
  staffName: string
  email: string
  remainingKobo: number
  outstandingLoanKobo?: number
  lines: PendingPayoutLine[]
}

export type PendingPayouts = {
  groups: PendingPayoutGroup[]
  pendingCount: number
}

export function PayoutsWorkspace({
  groups,
  onPay,
}: {
  groups: PendingPayoutGroup[]
  onPay: (input: { staffId: string; amountKobo: number; paymentDate: string; paymentSource: string; reference?: string; loanDeductionKobo?: number }) => Promise<void>
}) {
  const company = useCompanySettings()
  const [payingStaffId, setPayingStaffId] = useState<string | null>(null)
  const [amount, setAmount] = useState("")
  const [loanDeduction, setLoanDeduction] = useState("")
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().slice(0, 10))
  const [paymentSource, setPaymentSource] = useState("Transfer")
  const [reference, setReference] = useState("")
  const [error, setError] = useState("")
  const [saving, setSaving] = useState(false)
  const totalRemaining = groups.reduce((sum, group) => sum + group.remainingKobo, 0)

  function openPay(group: PendingPayoutGroup, full: boolean) {
    setPayingStaffId(group.staffId)
    setAmount(full ? (group.remainingKobo / 100).toFixed(2) : "")
    setLoanDeduction("")
    setPaymentDate(new Date().toISOString().slice(0, 10))
    setPaymentSource("Transfer")
    setReference("")
    setError("")
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!payingStaffId) return
    const group = groups.find((entry) => entry.staffId === payingStaffId)
    if (!group) return
    const amountKobo = Math.round(Number(amount) * 100)
    if (!Number.isFinite(amountKobo) || amountKobo <= 0) {
      setError("Enter an amount greater than zero.")
      return
    }
    if (amountKobo > group.remainingKobo) {
      setError("Amount cannot exceed the remaining pending total for this staff member.")
      return
    }
    const outstandingLoan = group.outstandingLoanKobo ?? 0
    const loanDeductionKobo = loanDeduction.trim() ? Math.round(Number(loanDeduction) * 100) : 0
    if (loanDeduction.trim() && (!Number.isFinite(loanDeductionKobo) || loanDeductionKobo < 0)) {
      setError("Enter a valid loan deduction.")
      return
    }
    if (loanDeductionKobo > Math.min(outstandingLoan, amountKobo)) {
      setError("Loan deduction cannot exceed the outstanding loan or this payout amount.")
      return
    }
    setSaving(true)
    setError("")
    try {
      await onPay({
        staffId: payingStaffId,
        amountKobo,
        paymentDate,
        paymentSource: paymentSource.trim() || "Transfer",
        reference: reference.trim() || undefined,
        loanDeductionKobo: loanDeductionKobo || undefined,
      })
      setPayingStaffId(null)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "This payout could not be recorded.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div>
        <p className="section-kicker">PAYMENT TRACKING · {company.currency}</p>
        <h2 className="mt-2 text-[27px] font-semibold tracking-[-0.055em] text-foreground sm:text-[31px]">Pending payouts</h2>
        <p className="mt-1.5 text-sm text-[#737A75]">Unpaid FNs grouped by assigned staff. Record a full or partial transfer, then the staff member is emailed.</p>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="surface-card p-4"><p className="text-[10px] text-[#737A75]">Staff with pending payouts</p><p className="mt-2 text-xl font-semibold text-[#202623]">{groups.length}</p></div>
        <div className="surface-card p-4"><p className="text-[10px] text-[#737A75]">FN lines</p><p className="mt-2 text-xl font-semibold text-[#202623]">{groups.reduce((sum, group) => sum + group.lines.length, 0)}</p></div>
        <div className="surface-card p-4"><p className="text-[10px] text-[#737A75]">Remaining to pay</p><p className="mt-2 text-xl font-semibold text-[#202623]">{formatMoney(totalRemaining / 100, company.currency)}</p></div>
      </div>
      {groups.length ? groups.map((group) => (
        <section key={group.staffId} className="surface-card overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-[#EDEDE7] px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <div>
              <h3 className="text-sm font-semibold text-[#202623]">{group.staffName}</h3>
              <p className="mt-1 text-[11px] text-[#838A85]">{group.email} · {group.lines.length} FN{group.lines.length === 1 ? "" : "s"} · <strong className="font-semibold text-foreground">{formatMoney(group.remainingKobo / 100, company.currency)}</strong> remaining{(group.outstandingLoanKobo ?? 0) > 0 ? ` · ${formatMoney((group.outstandingLoanKobo ?? 0) / 100, company.currency)} outstanding loan` : ""}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="button-secondary" onClick={() => openPay(group, false)}>Partial payment</button>
              <button type="button" className="button-primary" onClick={() => openPay(group, true)}><Wallet size={14} /> Pay in full</button>
            </div>
          </div>
          {payingStaffId === group.staffId && (
            <form onSubmit={submit} className="border-b border-[#EDEDE7] bg-[#FBFAF7] px-5 py-4 sm:px-6">
              {error ? <p role="alert" className="mb-3 rounded-md border border-[#F2C9BC] bg-[#FFF4F0] px-3 py-2.5 text-xs text-[#A44323]">{error}</p> : null}
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <label className="field-label">
                  <span className="field-label-copy">Amount ({company.currency})</span>
                  <input className="field-input" type="number" min="0.01" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} required />
                </label>
                {(group.outstandingLoanKobo ?? 0) > 0 && (
                  <label className="field-label">
                    <span className="field-label-copy">Loan deduction ({company.currency})</span>
                    <input className="field-input" type="number" min="0" step="0.01" value={loanDeduction} placeholder={`Up to ${formatMoney((group.outstandingLoanKobo ?? 0) / 100, company.currency)}`} onChange={(event) => setLoanDeduction(event.target.value)} />
                  </label>
                )}
                <label className="field-label">
                  <span className="field-label-copy">Payment date</span>
                  <input className="field-input" type="date" value={paymentDate} onChange={(event) => setPaymentDate(event.target.value)} required />
                </label>
                <label className="field-label">
                  <span className="field-label-copy">Payment source</span>
                  <input className="field-input" value={paymentSource} onChange={(event) => setPaymentSource(event.target.value)} required />
                </label>
                <label className="field-label">
                  <span className="field-label-copy">Reference</span>
                  <input className="field-input" value={reference} onChange={(event) => setReference(event.target.value)} placeholder="Optional" />
                </label>
              </div>
              {loanDeduction.trim() && Number(loanDeduction) > 0 && Number.isFinite(Number(amount)) && Number(amount) > 0 ? (
                <p className="mt-3 text-[11px] text-[#737A75]">Net transfer: {formatMoney(Math.max(0, Number(amount) - Number(loanDeduction)), company.currency)}</p>
              ) : null}
              <div className="mt-3 flex justify-end gap-2">
                <button type="button" className="button-secondary" onClick={() => setPayingStaffId(null)}>Cancel</button>
                <button type="submit" className="button-primary" disabled={saving}>{saving ? "Recording…" : "Record payout"}</button>
              </div>
            </form>
          )}
          <div className="overflow-x-auto">
            <table className="data-table min-w-[720px]">
              <thead>
                <tr>
                  <th>FN</th>
                  <th>Customer</th>
                  <th>Due</th>
                  <th>Paid</th>
                  <th>Remaining</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {group.lines.map((line) => (
                  <tr key={line.id}>
                    <td className="font-semibold text-[#252C28]">{line.fn}</td>
                    <td>{line.customer}</td>
                    <td>{formatMoney(line.amountDueKobo / 100, company.currency)}</td>
                    <td>{formatMoney(line.amountPaidKobo / 100, company.currency)}</td>
                    <td>{formatMoney(line.remainingKobo / 100, company.currency)}</td>
                    <td><span className="status-badge" data-status={line.status}>{line.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )) : (
        <section className="surface-card">
          <div className="flex flex-col items-center px-5 py-14 text-center">
            <span className="flex size-11 items-center justify-center rounded-full border border-[#EAEAE3] bg-[#FBFAF7] text-[#858C87]"><CircleDollarSign size={19} strokeWidth={1.7} /></span>
            <p className="mt-3 text-xs font-semibold text-[#343B37]">No pending payouts</p>
            <p className="mt-1 max-w-[360px] text-[11px] leading-relaxed text-[#858C87]">Import a spreadsheet of FNs from the payments page. Unpaid matching jobs are queued here by staff.</p>
          </div>
        </section>
      )}
    </div>
  )
}
