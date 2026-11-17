"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { ChevronDown, LogIn, LogOut, Settings2, ShieldCheck, UserRound } from "lucide-react"
import type { StaffRecord } from "./types"

export type WorkspaceRole = "Administrator" | "Installation Staff"

export function AccountMenu({
  role,
  staff,
  selectedStaffId,
  onRoleChange,
  onStaffChange,
  onSettings,
}: {
  role: WorkspaceRole
  staff: StaffRecord[]
  selectedStaffId: string
  onRoleChange: (role: WorkspaceRole) => void
  onStaffChange: (staffId: string) => void
  onSettings: () => void
}) {
  const [open, setOpen] = useState(false)
  const selectedStaff = staff.find((member) => member.id === selectedStaffId)
  const profileName = role === "Administrator" ? "ED Admin" : selectedStaff?.name ?? "Installer preview"
  const roleLabel = role === "Administrator" ? "Administrator" : "Installation Staff"
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    function closeOnOutsideClick(event: PointerEvent) {
      if (event.target instanceof Node && !menuRef.current?.contains(event.target)) setOpen(false)
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false)
    }
    document.addEventListener("pointerdown", closeOnOutsideClick)
    document.addEventListener("keydown", closeOnEscape)
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick)
      document.removeEventListener("keydown", closeOnEscape)
    }
  }, [open])

  return (
    <div ref={menuRef} className="relative">
      <button type="button" className="topbar-profile" aria-label={`Open account menu for ${profileName}, ${roleLabel}`} aria-expanded={open} aria-controls="account-preview-menu" aria-haspopup="dialog" onClick={() => setOpen((current) => !current)}>
        <span className="flex size-8 items-center justify-center rounded-full bg-[#E7EAE4] text-[10px] font-bold text-[#47514A]">{role === "Administrator" ? "ED" : profileName.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase()}</span>
        <span className="hidden text-left xl:block"><span className="block max-w-[150px] truncate text-[11px] font-semibold text-[#343B37]">{profileName}</span><span className="mt-0.5 block text-[10px] text-[#8A908C]">{roleLabel} · preview</span></span>
        <ChevronDown size={14} className="hidden text-[#8A908C] xl:block" />
      </button>
      {open && <section id="account-preview-menu" role="dialog" aria-label="Account and workspace preview" className="account-menu-panel">
        <div className="flex items-start gap-3 border-b border-[#EDEDE7] px-4 py-3.5">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#E7EAE4] text-[#47514A]"><UserRound size={16} /></span>
          <div className="min-w-0"><p className="truncate text-xs font-semibold text-[#303733]">{profileName}</p><p className="mt-0.5 text-[10px] text-[#838A85]">{roleLabel}</p></div>
        </div>
        <div className="px-4 py-3">
          <p className="text-[9px] font-bold uppercase tracking-[0.13em] text-[#8A908C]">Workspace role preview</p>
          <div className="mt-2 grid grid-cols-2 gap-1 rounded-md border border-[#E5E5DF] bg-[#F7F6F1] p-1" aria-label="Choose workspace role">
            {(["Administrator", "Installation Staff"] as const).map((option) => <button key={option} type="button" aria-pressed={role === option} onClick={() => onRoleChange(option)} className={`rounded px-2 py-2 text-[10px] font-medium transition ${role === option ? "bg-white text-[#303733] shadow-sm" : "text-[#737A75] hover:text-[#303733]"}`}>{option === "Installation Staff" ? "Installer" : option}</button>)}
          </div>
          {role === "Installation Staff" && <label className="mt-3 flex flex-col gap-1.5 text-[10px] font-medium text-[#59615B]">Staff profile<select className="field-input" value={selectedStaffId} onChange={(event) => onStaffChange(event.target.value)}><option value="">Select a staff profile</option>{staff.filter((member) => member.role === "Installation Staff").map((member) => <option key={member.id} value={member.id} disabled={member.status !== "Active"}>{member.name} · {member.staffId}{member.status === "Active" ? "" : ` · ${member.status}`}</option>)}</select></label>}
          <p className="mt-3 flex items-start gap-1.5 text-[9px] leading-relaxed text-[#858C87]"><ShieldCheck size={12} className="mt-px shrink-0" />This is a visual role preview only. It does not authenticate users or enforce access controls.</p>
        </div>
        <div className="border-t border-[#EDEDE7] p-2">
          <button type="button" onClick={() => { onSettings(); setOpen(false) }} className="flex w-full items-center gap-2 rounded px-2.5 py-2 text-left text-[10px] font-medium text-[#454D47] hover:bg-[#F7F6F1]"><Settings2 size={14} /> Account settings</button>
          <Link href="/login" onClick={() => setOpen(false)} className="flex w-full items-center gap-2 rounded px-2.5 py-2 text-left text-[10px] font-medium text-[#454D47] hover:bg-[#F7F6F1]"><LogIn size={14} /> Open sign-in page</Link>
          <button type="button" disabled title="Authentication is not connected" className="flex w-full items-center gap-2 rounded px-2.5 py-2 text-left text-[10px] font-medium text-[#A4AAA5] disabled:cursor-not-allowed"><LogOut size={14} /> Sign out unavailable in preview</button>
        </div>
      </section>}
    </div>
  )
}
