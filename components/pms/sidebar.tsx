"use client"

import {
  Activity,
  Archive,
  Bell,
  BriefcaseBusiness,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  ClipboardCheck,
  FileBarChart,
  FileSpreadsheet,
  FileText,
  LayoutDashboard,
  Package,
  Settings2,
  ShieldAlert,
  UsersRound,
  X,
} from "lucide-react"
import { can, canAny, type PermissionKey } from "@/lib/permissions"

export type PageKey =
  | "overview"
  | "jobs"
  | "staff"
  | "materials"
  | "issuance"
  | "returns"
  | "damage"
  | "ledger"
  | "payments"
  | "reports"
  | "imports"
  | "notifications"
  | "activity"
  | "settings"

export const PAGE_KEYS: PageKey[] = [
  "overview",
  "jobs",
  "staff",
  "materials",
  "issuance",
  "returns",
  "damage",
  "ledger",
  "payments",
  "reports",
  "imports",
  "notifications",
  "activity",
  "settings",
]

export function isPageKey(value: string | null | undefined): value is PageKey {
  return Boolean(value && PAGE_KEYS.includes(value as PageKey))
}

const navigation = [
  {
    label: "Workspace",
    items: [
      { key: "overview", label: "Overview", icon: LayoutDashboard },
      { key: "jobs", label: "Installation jobs", icon: BriefcaseBusiness },
      { key: "staff", label: "Staff", icon: UsersRound },
    ],
  },
  {
    label: "Operations",
    items: [
      { key: "materials", label: "Materials", icon: Package },
      { key: "issuance", label: "Material issuance", icon: Package },
      { key: "returns", label: "Material returns", icon: Package },
      { key: "damage", label: "Damage reports", icon: ShieldAlert },
      { key: "ledger", label: "Stock ledger", icon: ClipboardCheck },
      { key: "payments", label: "Payments", icon: CircleDollarSign },
    ],
  },
    {
    label: "Insights",
    items: [{ key: "reports", label: "Reports & analytics", icon: FileBarChart }],
  },
  {
    label: "Data management",
    items: [{ key: "imports", label: "Import Centre", icon: FileSpreadsheet }],
  },
  {
    label: "System",
    items: [
      { key: "notifications", label: "Notifications", icon: Bell },
      { key: "activity", label: "Activity log", icon: Activity },
      { key: "settings", label: "Settings", icon: Settings2 },
    ],
  },
] as const

const pagePermission: Partial<Record<PageKey, PermissionKey | PermissionKey[]>> = {
  jobs: "jobs.view",
  staff: "staff.view",
  materials: "materials.view",
  issuance: "inventory.issue",
  returns: "inventory.return",
  damage: "damage.view",
  ledger: "inventory.ledger",
  payments: "payments.view",
  reports: ["reports.view", "reports.create"],
  imports: "imports.view",
}

export function canOpenPage(user: { permissions?: string[] } | null, page: PageKey) {
  const required = pagePermission[page]
  if (!required) return true
  return Array.isArray(required) ? canAny(user, required) : can(user, required)
}

interface SidebarProps {
  activePage: PageKey
  profileName: string
  profileRole: string
  collapsed: boolean
  mobileOpen: boolean
  onNavigate: (page: PageKey) => void
  onToggle: () => void
  onCloseMobile: () => void
  pendingDamageCount: number
  permissions?: string[]
}

export function Sidebar({
  activePage,
  profileName,
  profileRole,
  collapsed,
  mobileOpen,
  onNavigate,
  onToggle,
  onCloseMobile,
  pendingDamageCount,
  permissions = [],
}: SidebarProps) {
  const user = { permissions }
  const visibleNavigation = navigation
    .map((group) => ({
      ...group,
      items: group.items
        .map((item) =>
          item.key === "reports" && can(user, "reports.create") && !can(user, "jobs.manage")
            ? { ...item, label: "Job reports", icon: FileText }
            : item,
        )
        .filter((item) => canOpenPage(user, item.key)),
    }))
    .filter((group) => group.items.length > 0)
  const profileInitials = profileName.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase()

  return (
    <>
      {mobileOpen && (
        <button
          type="button"
          aria-label="Close navigation"
          className="fixed inset-0 z-40 bg-[#101513]/55 lg:hidden"
          onClick={onCloseMobile}
        />
      )}
      <aside
        className={`sidebar-shell ${collapsed ? "sidebar-collapsed" : ""} ${mobileOpen ? "sidebar-mobile-open" : ""}`}
        aria-label="Main navigation"
      >
        <div className="flex h-[76px] items-center gap-3 border-b border-white/10 px-5">
          <div className="brand-mark" aria-hidden="true">
            <span />
            <span />
            <span />
            <span />
          </div>
          <div className="sidebar-brand-copy min-w-0 flex-1">
            <p className="truncate text-[15px] font-semibold tracking-[-0.03em] text-white">ED Elektriks</p>
            <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.19em] text-white/45">Project operations</p>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            className="icon-button-sidebar sidebar-mobile-close lg:hidden"
            aria-label="Close menu"
          >
            <X size={18} />
          </button>
          <span className="ml-auto hidden rounded-sm border border-white/15 px-1.5 py-0.5 text-[9px] font-bold tracking-[0.14em] text-white/55 lg:inline-flex">PMS</span>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-5" aria-label="Application sections">
          {visibleNavigation.map((group) => (
            <div className="mb-6" key={group.label}>
              <p className="sidebar-section-label px-3 pb-2">{group.label}</p>
              <div className="flex flex-col gap-1">
                {group.items.map((item) => {
                  const Icon = item.icon
                  const active = activePage === item.key
                  return (
                    <button
                      key={item.key}
                      type="button"
                      title={collapsed ? item.label : undefined}
                      aria-current={active ? "page" : undefined}
                      onClick={() => {
                        onNavigate(item.key)
                        onCloseMobile()
                      }}
                      className={`sidebar-link ${active ? "sidebar-link-active" : ""}`}
                    >
                      <Icon size={17} strokeWidth={1.8} aria-hidden="true" />
                      <span className="sidebar-link-label truncate">{item.label}</span>
                      {item.key === "damage" && pendingDamageCount > 0 && <span className="sidebar-count">{pendingDamageCount}</span>}
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="border-t border-white/10 p-3">
          <div className="sidebar-status mb-3 flex items-start gap-2.5 rounded-md border border-white/10 bg-white/[0.035] p-3">
            <Activity size={15} className="mt-0.5 shrink-0 text-[#A6D5B5]" aria-hidden="true" />
            <div className="sidebar-status-copy min-w-0">
              <p className="text-[11px] font-medium text-white/80">{profileRole}</p>
              <p className="mt-1 text-[10px] leading-relaxed text-white/45">Signed in to the operations workspace.</p>
            </div>
          </div>
          <div className="flex items-center gap-2.5 rounded-md px-2 py-2">
            <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#F36B38] text-[11px] font-semibold text-white">{profileInitials}</div>
            <div className="sidebar-profile-copy min-w-0 flex-1">
              <p className="truncate text-xs font-medium text-white">{profileName}</p>
              <p className="mt-0.5 text-[10px] text-white/45">{profileRole}</p>
            </div>
            <Archive size={15} className="sidebar-profile-copy text-white/40" aria-hidden="true" />
          </div>
          <button type="button" onClick={onToggle} className="sidebar-collapse mt-2 hidden w-full items-center justify-center gap-2 rounded-md border border-white/10 py-2 text-[11px] text-white/55 transition-colors hover:bg-white/5 hover:text-white lg:flex">
            {collapsed ? <ChevronRight size={15} /> : <><ChevronLeft size={15} /><span>Collapse sidebar</span></>}
          </button>
        </div>
      </aside>
    </>
  )
}
