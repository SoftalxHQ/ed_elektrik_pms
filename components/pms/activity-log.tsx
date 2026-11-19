"use client"

import { useMemo, useState } from "react"
import { Activity } from "lucide-react"

export type ActivityEvent = {
  id: string
  type: string
  title: string
  detail: string
  actorStaffId: string
  actorName: string
  entityType?: string
  entityId?: string
  createdAt: string
}

const filters = [
  { id: "all", label: "All" },
  { id: "staff", label: "Staff" },
  { id: "job", label: "Jobs" },
  { id: "report", label: "Reports" },
  { id: "material", label: "Materials" },
  { id: "damage", label: "Damage" },
  { id: "payment", label: "Payments" },
] as const

const typeLabels: Record<string, string> = {
  "staff.created": "Staff added",
  "staff.updated": "Staff updated",
  "staff.status_changed": "Account status",
  "staff.role_changed": "Role change",
  "job.created": "Job created",
  "job.status_changed": "Job status",
  "report.submitted": "Job report",
  "inventory.received": "Stock received",
  "inventory.issued": "Materials issued",
  "inventory.consumed": "Materials used",
  "inventory.returned": "Materials returned",
  "inventory.transferred": "Materials transferred",
  "material.created": "Catalogue",
  "damage.submitted": "Damage reported",
  "damage.approved": "Damage approved",
  "damage.declined": "Damage declined",
  "payment.recorded": "Payment",
}

function groupKey(iso: string) {
  const date = new Date(iso)
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  const today = new Date()
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  const diff = Math.round((todayStart.getTime() - start.getTime()) / 86400000)
  if (diff === 0) return "Today"
  if (diff === 1) return "Yesterday"
  return start.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" })
}

function matchesFilter(type: string, filter: string) {
  if (filter === "all") return true
  if (filter === "material") return type.startsWith("inventory.") || type.startsWith("material.")
  return type.startsWith(`${filter}.`)
}

export function ActivityLog({ events }: { events: ActivityEvent[] }) {
  const [filter, setFilter] = useState<(typeof filters)[number]["id"]>("all")
  const visible = useMemo(() => events.filter((entry) => matchesFilter(entry.type, filter)), [events, filter])
  const groups = useMemo(() => {
    const next: { label: string; items: ActivityEvent[] }[] = []
    for (const entry of visible) {
      const label = groupKey(entry.createdAt)
      const last = next[next.length - 1]
      if (last?.label === label) last.items.push(entry)
      else next.push({ label, items: [entry] })
    }
    return next
  }, [visible])

  return (
    <div className="flex flex-col gap-5">
      <div>
        <p className="section-kicker">ACTIVITY LOG</p>
        <h2 className="mt-2 text-[27px] font-semibold tracking-[-0.055em] text-[#171C1B] sm:text-[31px]">Activity log</h2>
        <p className="mt-1.5 text-sm text-[#737A75]">A full record of who did what, to whom, and when.</p>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {filters.map((option) => (
          <button
            key={option.id}
            type="button"
            className={filter === option.id ? "range-active" : "range-inactive"}
            aria-pressed={filter === option.id}
            onClick={() => setFilter(option.id)}
          >
            {option.label}
          </button>
        ))}
      </div>
      <section className="surface-card overflow-hidden">
        <div className="border-b border-[#EDEDE7] px-5 py-4 sm:px-6">
          <h3 className="text-sm font-semibold text-[#202623]">Workspace trail</h3>
          <p className="mt-1 text-[11px] text-[#838A85]">{visible.length} {visible.length === 1 ? "entry" : "entries"}</p>
        </div>
        {groups.length ? (
          <div className="flex flex-col">
            {groups.map((group) => (
              <div key={group.label}>
                <p className="border-b border-[#F0F0EB] bg-[#FBFAF7] px-5 py-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#838A85] sm:px-6">{group.label}</p>
                <div className="flex flex-col divide-y divide-[#F0F0EB]">
                  {group.items.map((entry) => {
                    const recordedAt = new Date(entry.createdAt)
                    return (
                      <article key={entry.id} className="px-5 py-4 sm:px-6">
                        <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#F36B38]">{typeLabels[entry.type] ?? entry.type}</p>
                        <h4 className="mt-1.5 text-sm font-semibold text-[#252C28]">{entry.title}</h4>
                        {entry.detail ? <p className="mt-1.5 text-[12px] leading-relaxed text-[#4A514D]">{entry.detail}</p> : null}
                        <p className="mt-2 text-[11px] text-[#737A75]">
                          Recorded by <span className="font-medium text-[#303733]">{entry.actorName}</span>
                          <span className="text-[#C2C5C1]"> · </span>
                          <time dateTime={entry.createdAt}>
                            {recordedAt.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })} at {recordedAt.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}
                          </time>
                        </p>
                      </article>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center px-5 py-14 text-center">
            <span className="flex size-11 items-center justify-center rounded-full border border-[#EAEAE3] bg-[#FBFAF7] text-[#858C87]"><Activity size={19} strokeWidth={1.7} /></span>
            <p className="mt-3 text-xs font-semibold text-[#343B37]">No activity recorded yet</p>
            <p className="mt-1 max-w-[360px] text-[11px] leading-relaxed text-[#858C87]">Staff, jobs, reports, materials, damage and payments will appear here as people work in the workspace.</p>
          </div>
        )}
      </section>
    </div>
  )
}
