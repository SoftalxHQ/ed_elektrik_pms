"use client"

import { useEffect, useId, useMemo, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { ChevronDown } from "lucide-react"

export type SearchableOption = {
  id: string
  label: string
  detail?: string
  keywords?: string
}

export function SearchableSelect({
  id,
  label,
  value,
  onChange,
  options,
  emptyLabel = "Select an option",
  allowEmpty = false,
  required = false,
  hideLabel = false,
  compact = false,
  emptyMessage = "No matches for that search.",
}: {
  id?: string
  label: string
  value: string
  onChange: (value: string) => void
  options: SearchableOption[]
  emptyLabel?: string
  allowEmpty?: boolean
  required?: boolean
  hideLabel?: boolean
  compact?: boolean
  emptyMessage?: string
}) {
  const generatedId = useId()
  const inputId = id ?? generatedId
  const listId = `${inputId}-list`
  const rootRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const [highlight, setHighlight] = useState(0)
  const [menu, setMenu] = useState({ top: 0, left: 0, width: 0 })

  const selected = options.find((option) => option.id === value)
  const display = open ? query : selected ? formatOption(selected) : ""

  const matches = useMemo(() => {
    const term = query.trim().toLowerCase()
    if (!term) return options
    return options.filter((option) =>
      `${option.label} ${option.detail ?? ""} ${option.keywords ?? ""}`.toLowerCase().includes(term),
    )
  }, [options, query])

  const choices = allowEmpty ? [{ id: "", label: emptyLabel }, ...matches] : matches

  function placeMenu() {
    const box = inputRef.current?.getBoundingClientRect()
    if (!box) return
    const maxHeight = 220
    const spaceBelow = window.innerHeight - box.bottom
    const top = spaceBelow < maxHeight && box.top > maxHeight ? box.top - maxHeight - 6 : box.bottom + 4
    setMenu({ top, left: box.left, width: Math.max(box.width, compact ? 200 : box.width) })
  }

  function openMenu() {
    setQuery("")
    setHighlight(0)
    setOpen(true)
    requestAnimationFrame(placeMenu)
  }

  function choose(next: string) {
    onChange(next)
    setOpen(false)
    setQuery("")
  }

  useEffect(() => {
    if (!open) return
    function onPointerDown(event: MouseEvent) {
      const target = event.target as Node
      if (rootRef.current?.contains(target) || listRef.current?.contains(target)) return
      setOpen(false)
    }
    function onReposition() {
      placeMenu()
    }
    document.addEventListener("mousedown", onPointerDown)
    window.addEventListener("resize", onReposition)
    window.addEventListener("scroll", onReposition, true)
    return () => {
      document.removeEventListener("mousedown", onPointerDown)
      window.removeEventListener("resize", onReposition)
      window.removeEventListener("scroll", onReposition, true)
    }
  }, [open])

  useEffect(() => {
    setHighlight(0)
  }, [query])

  return (
    <label className={`field-label ${compact ? "min-w-0 sm:min-w-[180px]" : ""} ${hideLabel ? "!gap-0" : ""}`} htmlFor={inputId}>
      <span className={hideLabel ? "sr-only" : "field-label-copy"}>
        <span>{label}</span>
        {required && <span className="field-required" aria-hidden="true">*</span>}
      </span>
      <div ref={rootRef} className="relative">
        <input
          ref={inputRef}
          id={inputId}
          className={`field-input !pr-8 ${compact ? "!min-h-[34px] !text-[10px]" : ""}`}
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          autoComplete="off"
          required={required && !value}
          placeholder={emptyLabel}
          value={display}
          onFocus={(event) => {
            openMenu()
            event.currentTarget.select()
          }}
          onClick={(event) => {
            openMenu()
            event.currentTarget.select()
          }}
          onChange={(event) => {
            if (!open) openMenu()
            setQuery(event.target.value)
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown") {
              event.preventDefault()
              if (!open) openMenu()
              else setHighlight((current) => Math.min(current + 1, Math.max(choices.length - 1, 0)))
            } else if (event.key === "ArrowUp") {
              event.preventDefault()
              setHighlight((current) => Math.max(current - 1, 0))
            } else if (event.key === "Enter" && open) {
              event.preventDefault()
              const choice = choices[highlight]
              if (choice) choose(choice.id)
            } else if (event.key === "Escape") {
              setOpen(false)
            }
          }}
        />
        <ChevronDown size={14} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8A908C]" />
        {open && typeof document !== "undefined" && createPortal(
          <ul
            ref={listRef}
            id={listId}
            role="listbox"
            className="fixed z-[90] max-h-[220px] overflow-y-auto rounded border border-[#E3E4DD] bg-white py-1 shadow-[0_12px_32px_rgb(16_21_19_/_16%)]"
            style={{ top: menu.top, left: menu.left, width: menu.width }}
          >
            {choices.length ? (
              choices.map((option, index) => (
                <li key={option.id || "empty"} role="option" aria-selected={option.id === value}>
                  <button
                    type="button"
                    className={`flex w-full items-center justify-between gap-2 px-2.5 py-2 text-left text-[11px] ${index === highlight ? "bg-[#F7F1EB] text-[#252C28]" : "text-[#3B423E] hover:bg-[#F7F6F1]"}`}
                    onMouseEnter={() => setHighlight(index)}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => choose(option.id)}
                  >
                    <span className="truncate font-medium">{option.label}</span>
                    {option.detail ? <span className="shrink-0 font-mono text-[9px] text-[#8A908C]">{option.detail}</span> : null}
                  </button>
                </li>
              ))
            ) : (
              <li className="px-2.5 py-2 text-[11px] text-[#858C87]">{emptyMessage}</li>
            )}
          </ul>,
          document.body,
        )}
      </div>
    </label>
  )
}

function formatOption(option: SearchableOption) {
  return option.detail ? `${option.label} · ${option.detail}` : option.label
}
