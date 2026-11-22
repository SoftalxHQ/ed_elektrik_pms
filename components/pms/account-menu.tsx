"use client"

import { useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { useRouter } from "next/navigation"
import { ChevronDown, LogOut, Settings2, UserRound, X } from "lucide-react"
import { clearToken } from "@/lib/auth"
import { useToast } from "./app-toast"
import type { StaffRole } from "./types"

export function AccountMenu({
  name,
  role,
  email,
  onSettings,
}: {
  name: string
  role: StaffRole | string
  email: string
  onSettings: () => void
}) {
  const [open, setOpen] = useState(false)
  const [confirmSignOut, setConfirmSignOut] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const router = useRouter()
  const { success } = useToast()
  const initials = name.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase() || "ED"

  useEffect(() => {
    if (!open && !confirmSignOut) return
    function closeOnOutsideClick(event: PointerEvent) {
      if (event.target instanceof Node && !menuRef.current?.contains(event.target)) {
        setOpen(false)
      }
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setConfirmSignOut(false)
        setOpen(false)
      }
    }
    document.addEventListener("pointerdown", closeOnOutsideClick)
    document.addEventListener("keydown", closeOnEscape)
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick)
      document.removeEventListener("keydown", closeOnEscape)
    }
  }, [confirmSignOut, open])

  function signOut() {
    success("Signed out successfully")
    clearToken()
    router.replace("/login")
  }

  return (
    <div ref={menuRef} className="relative">
      <button type="button" className="topbar-profile" aria-label={`Open account menu for ${name}, ${role}`} aria-expanded={open} aria-controls="account-menu" aria-haspopup="dialog" onClick={() => setOpen((current) => !current)}>
        <span className="flex size-8 items-center justify-center rounded-full bg-[#E7EAE4] text-[10px] font-bold text-[#47514A]">{initials}</span>
        <span className="hidden text-left xl:block"><span className="block max-w-[150px] truncate text-[11px] font-semibold text-[#343B37]">{name}</span><span className="mt-0.5 block text-[10px] text-[#8A908C]">{role}</span></span>
        <ChevronDown size={14} className="hidden text-[#8A908C] xl:block" />
      </button>
      {open && <section id="account-menu" role="dialog" aria-label="Account menu" className="account-menu-panel">
        <div className="flex items-start gap-3 border-b border-[#EDEDE7] px-4 py-3.5">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#E7EAE4] text-[#47514A]"><UserRound size={16} /></span>
          <div className="min-w-0"><p className="truncate text-xs font-semibold text-[#303733]">{name}</p><p className="mt-0.5 truncate text-[10px] text-[#838A85]">{email}</p><p className="mt-0.5 text-[10px] text-[#838A85]">{role}</p></div>
        </div>
        <div className="border-t border-[#EDEDE7] p-2">
          <button type="button" onClick={() => { onSettings(); setOpen(false) }} className="flex w-full items-center gap-2 rounded px-2.5 py-2 text-left text-[10px] font-medium text-[#454D47] hover:bg-[#F7F6F1]"><Settings2 size={14} /> Account settings</button>
          <button type="button" onClick={() => { setConfirmSignOut(true); setOpen(false) }} className="flex w-full items-center gap-2 rounded px-2.5 py-2 text-left text-[10px] font-medium text-[#454D47] hover:bg-[#F7F6F1]"><LogOut size={14} /> Sign out</button>
        </div>
      </section>}
      {confirmSignOut && createPortal(
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-[#101513]/55 p-5 backdrop-blur-[2px]" onMouseDown={(event) => { if (event.target === event.currentTarget) setConfirmSignOut(false) }}>
          <section role="dialog" aria-modal="true" aria-labelledby="sign-out-title" className="dialog-panel w-full max-w-[400px] !rounded-lg">
            <div className="flex items-start justify-between gap-4 border-b border-[#EAEAE3] px-5 py-4">
              <div>
                <p className="section-kicker">ACCOUNT</p>
                <h2 id="sign-out-title" className="mt-1 text-lg font-semibold tracking-[-0.035em] text-[#171C1B]">Sign out?</h2>
                <p className="mt-1 text-[11px] text-[#838A85]">Are you sure you want to sign out of this workspace?</p>
              </div>
              <button type="button" onClick={() => setConfirmSignOut(false)} className="icon-button" aria-label="Cancel sign out"><X size={17} /></button>
            </div>
            <div className="flex justify-end gap-2 px-5 py-4">
              <button type="button" className="button-secondary" onClick={() => setConfirmSignOut(false)}>Cancel</button>
              <button type="button" className="button-primary" onClick={signOut}>Sign out</button>
            </div>
          </section>
        </div>,
        document.body,
      )}
    </div>
  )
}
