"use client"

import { useEffect, useId, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { MoreVertical } from "lucide-react"
import type { StaffRecord } from "./types"

export function StaffRowMenu({
  member,
  canManageStaff,
  canIssueQuery,
  onEdit,
  onIssueQuery,
  onView,
}: {
  member: StaffRecord
  canManageStaff: boolean
  canIssueQuery: boolean
  onEdit?: (member: StaffRecord) => void
  onIssueQuery?: (staffId: string) => void
  onView: () => void
}) {
  const [open, setOpen] = useState(false)
  const [menu, setMenu] = useState({ top: 0, left: 0 })
  const buttonRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const menuId = useId()

  function placeMenu() {
    const box = buttonRef.current?.getBoundingClientRect()
    if (!box) return
    const width = 180
    const left = Math.min(Math.max(8, box.right - width), window.innerWidth - width - 8)
    const top = Math.min(box.bottom + 6, window.innerHeight - 8)
    setMenu({ top, left })
  }

  useEffect(() => {
    if (!open) return
    placeMenu()
    function onPointerDown(event: PointerEvent) {
      const target = event.target
      if (!(target instanceof Node)) return
      if (buttonRef.current?.contains(target) || menuRef.current?.contains(target)) return
      setOpen(false)
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false)
    }
    function onReposition() {
      placeMenu()
    }
    document.addEventListener("pointerdown", onPointerDown)
    document.addEventListener("keydown", onKey)
    window.addEventListener("resize", onReposition)
    window.addEventListener("scroll", onReposition, true)
    return () => {
      document.removeEventListener("pointerdown", onPointerDown)
      document.removeEventListener("keydown", onKey)
      window.removeEventListener("resize", onReposition)
      window.removeEventListener("scroll", onReposition, true)
    }
  }, [open])

  const items = [
    { label: "View profile", onSelect: onView, show: true },
    { label: "Edit", onSelect: () => onEdit?.(member), show: Boolean(canManageStaff && onEdit) },
    { label: "Issue query", onSelect: () => onIssueQuery?.(member.id), show: Boolean(canIssueQuery && onIssueQuery) },
  ].filter((item) => item.show)

  return (
    <div className="flex justify-end">
      <button
        ref={buttonRef}
        type="button"
        className="icon-button"
        aria-label={`Actions for ${member.name}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((current) => !current)}
      >
        <MoreVertical size={16} />
      </button>
      {open && createPortal(
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          className="staff-row-menu"
          style={{ top: menu.top, left: menu.left }}
        >
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              className="staff-row-menu-item"
              onClick={() => {
                item.onSelect()
                setOpen(false)
              }}
            >
              {item.label}
            </button>
          ))}
        </div>,
        document.body,
      )}
    </div>
  )
}
