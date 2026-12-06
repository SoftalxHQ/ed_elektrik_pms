"use client"

import { useEffect, useMemo, useState } from "react"
import { FileQuestion, Plus, X } from "lucide-react"
import { formatMoney } from "@/lib/company-settings"
import { useCompanySettings } from "./company-settings-context"
import { StaffSelect } from "./staff-select"
import type { StaffQuery } from "./types"
import type { StaffRecord } from "./types"

export function QueriesWorkspace({
  queries,
  staff,
  currentStaffId,
  canIssue,
  canReview,
  initialStaffId = "",
  onIssue,
  onRespond,
  onApprove,
  onCancel,
}: {
  queries: StaffQuery[]
  staff: StaffRecord[]
  currentStaffId: string
  canIssue: boolean
  canReview: boolean
  initialStaffId?: string
  onIssue: (input: { staffId: string; reason: string; loanAmountKobo?: number }) => Promise<void>
  onRespond: (id: string, response: string) => Promise<void>
  onApprove: (id: string, note?: string) => Promise<void>
  onCancel: (id: string, note?: string) => Promise<void>
}) {
  const company = useCompanySettings()
  const [issueOpen, setIssueOpen] = useState(Boolean(initialStaffId) && canIssue)
  const [staffId, setStaffId] = useState(initialStaffId)
  useEffect(() => {
    if (!initialStaffId || !canIssue) return
    setStaffId(initialStaffId)
    setIssueOpen(true)
  }, [canIssue, initialStaffId])
  const [reason, setReason] = useState("")
  const [loan, setLoan] = useState("")
  const [response, setResponse] = useState<Record<string, string>>({})
  const [note, setNote] = useState<Record<string, string>>({})
  const [error, setError] = useState("")
  const [saving, setSaving] = useState(false)
  const parsedLoan = Number(loan)
  const loanPreview = loan.trim() && Number.isFinite(parsedLoan) ? formatMoney(parsedLoan, company.currency) : null
  const open = queries.filter((query) => query.status === "Awaiting response" || query.status === "Responded")
  const history = queries.filter((query) => query.status === "Approved" || query.status === "Cancelled")
  const approvedCount = queries.filter((query) => query.status === "Approved").length

  async function submitIssue(event: React.FormEvent) {
    event.preventDefault()
    const loanKobo = loan.trim() ? Math.round(Number(loan) * 100) : undefined
    if (loan.trim() && (!Number.isFinite(loanKobo) || (loanKobo ?? 0) <= 0)) {
      setError("Loan amount must be greater than zero.")
      return
    }
    setSaving(true)
    setError("")
    try {
      await onIssue({ staffId, reason: reason.trim(), loanAmountKobo: loanKobo })
      setIssueOpen(false)
      setReason("")
      setLoan("")
      setStaffId("")
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not issue this query.")
    } finally {
      setSaving(false)
    }
  }

  const issuableStaff = useMemo(() => staff.filter((member) => member.id !== currentStaffId), [currentStaffId, staff])

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="section-kicker">WORKFORCE</p>
          <h2 className="mt-2 text-[27px] font-semibold tracking-[-0.055em] text-foreground sm:text-[31px]">Staff queries</h2>
          <p className="mt-1.5 text-sm text-[#737A75]">Issue a query, collect a response within {company.queryResponseHours === 1 ? "1 hour" : `${company.queryResponseHours} hours`}, then approve or cancel. Approved queries count on the staff record.</p>
        </div>
        {canIssue && (
          <button type="button" className="button-primary self-start sm:self-auto" onClick={() => { setIssueOpen(true); setError("") }}>
            <Plus size={16} /> Issue query
          </button>
        )}
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="surface-card p-4"><p className="text-[10px] text-[#737A75]">Open queries</p><p className="mt-2 text-xl font-semibold text-[#202623]">{open.length}</p></div>
        <div className="surface-card p-4"><p className="text-[10px] text-[#737A75]">Approved on record</p><p className="mt-2 text-xl font-semibold text-[#202623]">{approvedCount}</p></div>
        <div className="surface-card p-4"><p className="text-[10px] text-[#737A75]">All queries</p><p className="mt-2 text-xl font-semibold text-[#202623]">{queries.length}</p></div>
      </div>
      {issueOpen && canIssue && (
        <form onSubmit={submitIssue} className="surface-card p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <h3 className="text-sm font-semibold text-[#202623]">Issue query</h3>
            <button type="button" className="icon-button" aria-label="Close issue form" onClick={() => setIssueOpen(false)}><X size={16} /></button>
          </div>
          {error ? <p role="alert" className="mt-3 rounded-md border border-[#F2C9BC] bg-[#FFF4F0] px-3 py-2.5 text-xs text-[#A44323]">{error}</p> : null}
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <StaffSelect id="query-staff" label="Staff member" value={staffId} onChange={setStaffId} staff={issuableStaff} emptyLabel="Select staff" required />
            <label className="field-label">
              <span className="field-label-copy">{loanPreview ? `Loan amount · ${loanPreview}` : `Loan amount (${company.currency})`}</span>
              <input className="field-input" type="number" min="0.01" step="0.01" value={loan} placeholder="Optional, deducted on payout if approved" onChange={(event) => setLoan(event.target.value)} />
            </label>
          </div>
          <label className="field-label mt-3">
            <span className="field-label-copy"><span>Reason</span><span className="field-required" aria-hidden="true">*</span></span>
            <textarea className="field-input min-h-24 resize-y py-2.5" required value={reason} onChange={(event) => setReason(event.target.value)} />
          </label>
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" className="button-secondary" onClick={() => setIssueOpen(false)}>Cancel</button>
            <button type="submit" className="button-primary" disabled={saving}>{saving ? "Issuing…" : "Issue query"}</button>
          </div>
        </form>
      )}
      <QueryTable
        title="Open queries"
        empty="No open queries."
        queries={open}
        companyCurrency={company.currency}
        currentStaffId={currentStaffId}
        canReview={canReview}
        response={response}
        note={note}
        setResponse={setResponse}
        setNote={setNote}
        onRespond={onRespond}
        onApprove={onApprove}
        onCancel={onCancel}
      />
      <QueryTable
        title="History"
        empty="No closed queries yet."
        queries={history}
        companyCurrency={company.currency}
        currentStaffId={currentStaffId}
        canReview={canReview}
        response={response}
        note={note}
        setResponse={setResponse}
        setNote={setNote}
        onRespond={onRespond}
        onApprove={onApprove}
        onCancel={onCancel}
        history
      />
    </div>
  )
}

function QueryTable({
  title,
  empty,
  queries,
  companyCurrency,
  currentStaffId,
  canReview,
  history = false,
  response,
  note,
  setResponse,
  setNote,
  onRespond,
  onApprove,
  onCancel,
}: {
  title: string
  empty: string
  queries: StaffQuery[]
  companyCurrency: string
  currentStaffId: string
  canReview: boolean
  history?: boolean
  response: Record<string, string>
  note: Record<string, string>
  setResponse: React.Dispatch<React.SetStateAction<Record<string, string>>>
  setNote: React.Dispatch<React.SetStateAction<Record<string, string>>>
  onRespond: (id: string, response: string) => Promise<void>
  onApprove: (id: string, note?: string) => Promise<void>
  onCancel: (id: string, note?: string) => Promise<void>
}) {
  return (
    <section className="surface-card overflow-hidden">
      <div className="border-b border-[#EDEDE7] px-5 py-4 sm:px-6">
        <h3 className="text-sm font-semibold text-[#202623]">{title}</h3>
        <p className="mt-1 text-[11px] text-[#838A85]">{queries.length} {queries.length === 1 ? "record" : "records"}</p>
      </div>
      {queries.length ? (
        <div className="flex flex-col divide-y divide-[#F0F0EB]">
          {queries.map((query) => {
            const canRespond = query.staffId === currentStaffId && query.status === "Awaiting response" && new Date(query.respondBy).getTime() > Date.now()
            const canAct = canReview && !history && (query.status === "Awaiting response" || query.status === "Responded")
            return (
              <article key={query.id} className="px-5 py-4 sm:px-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-[#252C28]">{query.reference} · {query.staffName}</p>
                    <p className="mt-1 text-[11px] text-[#737A75]">{query.reason}</p>
                    <p className="mt-1 text-[10px] text-[#838A85]">Respond by {new Date(query.respondBy).toLocaleString("en-GB")} · Issued by {query.issuedByName}</p>
                    {query.loanAmountKobo ? <p className="mt-1 text-[10px] text-[#838A85]">Loan {formatMoney(query.loanAmountKobo / 100, companyCurrency)}{query.status === "Approved" ? ` · remaining ${formatMoney(query.loanRemainingKobo / 100, companyCurrency)}` : ""}</p> : null}
                    {query.response ? <p className="mt-2 text-[11px] text-[#454D47]">Response: {query.response}</p> : null}
                    {query.reviewNote ? <p className="mt-1 text-[10px] text-[#838A85]">Review: {query.reviewNote}</p> : null}
                  </div>
                  <span className="status-badge" data-status={query.status}>{query.status}</span>
                </div>
                {canRespond && (
                  <form className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end" onSubmit={async (event) => { event.preventDefault(); await onRespond(query.id, response[query.id] ?? ""); setResponse((current) => { const next = { ...current }; delete next[query.id]; return next }) }}>
                    <label className="field-label flex-1">
                      <span className="field-label-copy">Your response</span>
                      <textarea className="field-input min-h-16 resize-y py-2" required value={response[query.id] ?? ""} onChange={(event) => setResponse((current) => ({ ...current, [query.id]: event.target.value }))} />
                    </label>
                    <button type="submit" className="button-primary">Submit response</button>
                  </form>
                )}
                {canAct && (
                  <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end">
                    <label className="field-label flex-1">
                      <span className="field-label-copy">Review note</span>
                      <input className="field-input" value={note[query.id] ?? ""} onChange={(event) => setNote((current) => ({ ...current, [query.id]: event.target.value }))} />
                    </label>
                    <button type="button" className="button-primary" onClick={async () => { await onApprove(query.id, note[query.id]); setNote((current) => { const next = { ...current }; delete next[query.id]; return next }) }}>Approve</button>
                    <button type="button" className="button-secondary" onClick={async () => { await onCancel(query.id, note[query.id]); setNote((current) => { const next = { ...current }; delete next[query.id]; return next }) }}>Cancel query</button>
                  </div>
                )}
              </article>
            )
          })}
        </div>
      ) : (
        <div className="flex flex-col items-center px-5 py-12 text-center">
          <span className="flex size-11 items-center justify-center rounded-full border border-[#EAEAE3] bg-[#FBFAF7] text-[#858C87]"><FileQuestion size={19} strokeWidth={1.7} /></span>
          <p className="mt-3 text-xs font-semibold text-[#343B37]">{empty}</p>
        </div>
      )}
    </section>
  )
}
