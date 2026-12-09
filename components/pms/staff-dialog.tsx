"use client"

import { useEffect, useState } from "react"
import { createPortal } from "react-dom"
import { X } from "lucide-react"
import {
  PERMISSION_GROUPS,
  PERMISSION_LABELS,
  can,
  defaultsForRole,
  sanitizePermissions,
  type PermissionKey,
} from "@/lib/permissions"
import { StaffSelect } from "./staff-select"
import { useCompanySettings } from "./company-settings-context"
import { formatMoney } from "@/lib/company-settings"
import { roleDescriptions, staffRoles, type StaffRecord } from "./types"

export function StaffDialog({
  member,
  staff,
  editor,
  onClose,
  onSave,
}: {
  member?: StaffRecord | null
  staff: StaffRecord[]
  editor: { id: string; permissions?: string[]; role: string }
  onClose: () => void
  onSave: (input: {
    member: StaffRecord
    password?: string
    permissions: PermissionKey[]
  }) => Promise<void>
}) {
  const isEdit = Boolean(member)
  const canEditPermissions = can(editor, "staff.permissions") && (editor.role === "Administrator" || editor.role === "Operations Manager")
  const [tab, setTab] = useState<"profile" | "permissions">("profile")
  const [error, setError] = useState("")
  const [saving, setSaving] = useState(false)
  const [firstName, setFirstName] = useState(member?.name.split(" ")[0] ?? "")
  const [lastName, setLastName] = useState(member?.name.split(" ").slice(1).join(" ") ?? "")
  const [email, setEmail] = useState(member?.email ?? "")
  const [phone, setPhone] = useState(member?.phone ?? "")
  const [staffId] = useState(member?.staffId ?? "")
  const [department, setDepartment] = useState(member?.department ?? "Operations")
  const [jobTitle, setJobTitle] = useState(member?.jobTitle ?? "Installation Staff")
  const [employmentDate, setEmploymentDate] = useState(member?.employmentDate || new Date().toISOString().slice(0, 10))
  const [role, setRole] = useState<StaffRecord["role"]>(member?.role ?? "Installation Staff")
  const [status, setStatus] = useState<StaffRecord["status"]>(member?.status ?? "Active")
  const [password, setPassword] = useState("")
  const [supervisorId, setSupervisorId] = useState(member?.supervisorId ?? "")
  const [address, setAddress] = useState(member?.address ?? "")
  const [payoutRate, setPayoutRate] = useState(member?.payoutRateKobo ? (member.payoutRateKobo / 100).toFixed(2) : "")
  const company = useCompanySettings()
  const parsedRate = Number(payoutRate)
  const ratePreview = payoutRate.trim() && Number.isFinite(parsedRate) ? formatMoney(parsedRate, company.currency) : null
  const [permissions, setPermissions] = useState<PermissionKey[]>(
    member?.permissions?.length ? sanitizePermissions(member.permissions) : defaultsForRole(member?.role ?? "Installation Staff"),
  )

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose()
    }
    document.addEventListener("keydown", handleKeyDown)
    return () => document.removeEventListener("keydown", handleKeyDown)
  }, [onClose])

  function changeRole(next: StaffRecord["role"]) {
    setRole(next)
    setPermissions(defaultsForRole(next))
  }

  function togglePermission(key: PermissionKey) {
    if (!canEditPermissions) return
    if (isEdit && member?.id === editor.id && key === "staff.permissions" && permissions.includes(key)) {
      setError("You cannot remove permission-editing access from your own account.")
      return
    }
    setPermissions((current) =>
      current.includes(key) ? current.filter((item) => item !== key) : [...current, key],
    )
    setError("")
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError("")
    try {
      if (isEdit && password && password.length < 6) {
        setError("Password must be at least 6 characters.")
        return
      }
      const rateText = payoutRate.trim()
      const payoutRateKobo = rateText ? Math.round(Number(rateText) * 100) : null
      if (rateText && (!Number.isFinite(payoutRateKobo) || (payoutRateKobo ?? 0) <= 0)) {
        setError("Amount / rate must be greater than zero.")
        return
      }
      const value: StaffRecord = {
        id: member?.id ?? "",
        name: `${firstName.trim()} ${lastName.trim()}`.trim(),
        email: email.trim(),
        phone: phone.trim(),
        address: address.trim(),
        staffId: staffId.trim(),
        role,
        department: department.trim(),
        jobTitle: jobTitle.trim(),
        employmentDate,
        supervisor: staff.find((entry) => entry.id === supervisorId)?.name ?? "",
        supervisorId: supervisorId || undefined,
        status,
        permissions,
        payoutRateKobo,
        createdAt: member?.createdAt ?? new Date().toISOString(),
      }
      await onSave({ member: value, password: password || undefined, permissions })
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save this staff member.")
    } finally {
      setSaving(false)
    }
  }

  const dialog = (
    <div className="dialog-scrim" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section role="dialog" aria-modal="true" aria-labelledby="staff-dialog-title" className="dialog-panel h-[100dvh] w-full max-w-[640px] sm:h-auto">
        <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
          <div className="flex shrink-0 items-start justify-between border-b border-[#EAEAE3] px-5 py-4 sm:px-6">
            <div>
              <p className="section-kicker">WORKFORCE</p>
              <h2 id="staff-dialog-title" className="mt-1 text-lg font-semibold tracking-[-0.035em] text-foreground">{isEdit ? "Edit staff member" : "Add staff member"}</h2>
            </div>
            <button type="button" onClick={onClose} className="icon-button" aria-label="Close dialog"><X size={17} /></button>
          </div>
          <div className="flex shrink-0 gap-1 overflow-x-auto border-b border-[#EAEAE3] px-5 sm:px-6">
            <button type="button" className={`shrink-0 px-3 py-2.5 text-[11px] font-semibold ${tab === "profile" ? "border-b-2 border-primary text-[#252C28]" : "text-[#737A75]"}`} onClick={() => setTab("profile")}>Profile</button>
            <button type="button" className={`shrink-0 px-3 py-2.5 text-[11px] font-semibold ${tab === "permissions" ? "border-b-2 border-primary text-[#252C28]" : "text-[#737A75]"}`} onClick={() => setTab("permissions")}>Permissions</button>
          </div>
          <div className="dialog-body form-fields px-5 py-5 sm:px-6">
            {error ? <p role="alert" className="rounded-md border border-[#F2C9BC] bg-[#FFF4F0] px-3 py-2.5 text-xs text-[#A44323]">{error}</p> : null}
            {tab === "profile" && (
              <>
                <div className="form-grid">
                  <Field label="First name" value={firstName} onChange={setFirstName} required />
                  <Field label="Last name" value={lastName} onChange={setLastName} required />
                </div>
                <div className="form-grid">
                  <Field label="Email address" type="email" value={email} onChange={setEmail} required />
                  <Field label="Phone number" value={phone} onChange={setPhone} />
                </div>
                <div className="form-grid">
                  <Field
                    label="Staff ID"
                    value={isEdit ? staffId : "Assigned automatically"}
                    onChange={() => undefined}
                    disabled
                  />
                  <Field label="Department" value={department} onChange={setDepartment} required />
                </div>
                <div className="form-grid">
                  <Field label="Job title" value={jobTitle} onChange={setJobTitle} required />
                  <Field label="Employment date" type="date" value={employmentDate} onChange={setEmploymentDate} required />
                </div>
                <Field
                  label={ratePreview ? `Amount / rate · ${ratePreview}` : `Amount / rate (${company.currency})`}
                  type="number"
                  value={payoutRate}
                  onChange={setPayoutRate}
                  placeholder={`Per-job payout in ${company.currency}`}
                />
                <div className="form-grid">
                  <label className="field-label">
                    <span className="field-label-copy">Primary role</span>
                    <select className="field-input" value={role} onChange={(event) => changeRole(event.target.value as StaffRecord["role"])}>
                      {staffRoles.map((option) => <option key={option}>{option}</option>)}
                    </select>
                  </label>
                  <label className="field-label">
                    <span className="field-label-copy">Account status</span>
                    <select className="field-input" value={status} onChange={(event) => setStatus(event.target.value as StaffRecord["status"])}>
                      <option>Pending activation</option>
                      <option>Active</option>
                      <option>Suspended</option>
                    </select>
                  </label>
                </div>
                {isEdit && <Field label="Reset password" type="password" value={password} onChange={setPassword} placeholder="Leave blank to keep current password" />}
                {!isEdit && <p className="form-hint">They receive an email with a link to choose a password. There is no public sign-up.</p>}
                <StaffSelect
                  id="staff-supervisor"
                  label="Assigned supervisor"
                  value={supervisorId}
                  onChange={setSupervisorId}
                  staff={staff.filter((entry) => entry.id !== member?.id)}
                  emptyLabel="Not assigned"
                  allowEmpty
                />
                <label className="field-label">
                  <span className="field-label-copy">Residential address</span>
                  <textarea className="field-input min-h-20" value={address} onChange={(event) => setAddress(event.target.value)} />
                </label>
                <div className="form-note"><strong>{role}</strong><span> {roleDescriptions[role]} {isEdit ? "Changing primary role reloads the default permission set." : "Sign-in details are sent to their email."}</span></div>
              </>
            )}
            {tab === "permissions" && (
              <div className="flex flex-col gap-4">
                {!canEditPermissions && <p className="rounded-md border border-[#EAEAE3] bg-[#FBFAF7] px-3 py-2 text-[11px] text-[#737A75]">You can view these permissions. Only an Administrator or Operations Manager with permission-editing access can change them.</p>}
                {PERMISSION_GROUPS.map((group) => (
                  <fieldset key={group.label} className="rounded-md border border-[#EAEAE3] p-3">
                    <legend className="px-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#737A75]">{group.label}</legend>
                    <div className="mt-1 grid gap-1.5">
                      {group.keys.map((key) => (
                        <label key={key} className={`flex min-w-0 items-start gap-2 rounded px-1.5 py-1 text-[11px] ${canEditPermissions ? "cursor-pointer hover:bg-[#F7F6F1]" : "opacity-70"}`}>
                          <input className="mt-0.5 shrink-0" type="checkbox" checked={permissions.includes(key)} disabled={!canEditPermissions} onChange={() => togglePermission(key)} />
                          <span className="min-w-0 flex-1 font-medium leading-snug break-words text-[#3B423E]">{PERMISSION_LABELS[key]}</span>
                          <span className="ml-auto hidden font-mono text-[9px] text-[#8A908C] sm:inline">{key}</span>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                ))}
              </div>
            )}
          </div>
          <div className="dialog-actions">
            <button type="button" onClick={onClose} className="button-quiet" disabled={saving}>Cancel</button>
            <button type="submit" className="button-primary" disabled={saving}>{saving ? "Saving…" : isEdit ? "Save staff member" : "Add staff member"}</button>
          </div>
        </form>
      </section>
    </div>
  )

  return typeof document === "undefined" ? dialog : createPortal(dialog, document.body)
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  required,
  placeholder,
  disabled,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  type?: string
  required?: boolean
  placeholder?: string
  disabled?: boolean
}) {
  return (
    <label className="field-label">
      <span className="field-label-copy">
        <span>{label}</span>
        {required && <span className="field-required" aria-hidden="true">*</span>}
      </span>
      <input className="field-input disabled:bg-[#F7F6F1] disabled:text-[#737A75]" type={type} value={value} required={required} placeholder={placeholder} disabled={disabled} readOnly={disabled} onChange={(event) => onChange(event.target.value)} />
    </label>
  )
}
