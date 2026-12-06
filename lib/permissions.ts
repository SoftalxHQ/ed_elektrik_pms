export const PERMISSION_KEYS = [
  "jobs.view",
  "jobs.manage",
  "staff.view",
  "staff.manage",
  "staff.permissions",
  "materials.view",
  "materials.manage",
  "inventory.receive",
  "inventory.issue",
  "inventory.transfer",
  "inventory.consume",
  "inventory.return",
  "inventory.ledger",
  "damage.view",
  "damage.submit",
  "damage.review",
  "reports.view",
  "reports.create",
  "payments.view",
  "payments.create",
  "settings.company",
  "queries.view",
  "queries.issue",
  "queries.review",
  "loans.view",
  "loans.create",
] as const

export type PermissionKey = (typeof PERMISSION_KEYS)[number]

const ALL_PERMISSIONS: PermissionKey[] = [...PERMISSION_KEYS]

export const PERMISSION_LABELS: Record<PermissionKey, string> = {
  "jobs.view": "View jobs",
  "jobs.manage": "Create and manage jobs",
  "staff.view": "View staff directory",
  "staff.manage": "Add and edit staff",
  "staff.permissions": "Edit staff permissions",
  "materials.view": "View materials",
  "materials.manage": "Add and edit materials",
  "inventory.receive": "Receive stock",
  "inventory.issue": "Issue materials",
  "inventory.transfer": "Transfer between staff",
  "inventory.consume": "Record usage",
  "inventory.return": "Record returns",
  "inventory.ledger": "View stock ledger",
  "damage.view": "View damage reports",
  "damage.submit": "Submit damage reports",
  "damage.review": "Review damage reports",
  "reports.view": "View reports",
  "reports.create": "Create job reports",
  "payments.view": "View payments",
  "payments.create": "Record payments",
  "settings.company": "Edit company settings",
  "queries.view": "View staff queries",
  "queries.issue": "Issue staff queries",
  "queries.review": "Approve or cancel staff queries",
  "loans.view": "View staff loans",
  "loans.create": "Record staff loans",
}

export const PERMISSION_GROUPS: { label: string; keys: PermissionKey[] }[] = [
  {
    label: "Workspace",
    keys: ["jobs.view", "jobs.manage", "staff.view", "staff.manage", "staff.permissions"],
  },
  {
    label: "Stock",
    keys: [
      "materials.view",
      "materials.manage",
      "inventory.receive",
      "inventory.issue",
      "inventory.transfer",
      "inventory.consume",
      "inventory.return",
      "inventory.ledger",
    ],
  },
  {
    label: "Field",
    keys: ["damage.view", "damage.submit", "damage.review", "reports.view", "reports.create", "queries.view", "queries.issue", "queries.review"],
  },
  {
    label: "Money / data",
    keys: ["payments.view", "payments.create", "loans.view", "loans.create"],
  },
  {
    label: "System",
    keys: ["settings.company"],
  },
]

const ROLE_DEFAULTS: Record<string, PermissionKey[]> = {
  Administrator: ALL_PERMISSIONS,
  "Operations Manager": [
    "jobs.view",
    "jobs.manage",
    "staff.view",
    "staff.manage",
    "staff.permissions",
    "materials.view",
    "inventory.issue",
    "inventory.transfer",
    "inventory.consume",
    "inventory.ledger",
    "damage.view",
    "reports.view",
    "reports.create",
    "payments.view",
    "settings.company",
    "queries.view",
    "queries.issue",
    "queries.review",
    "loans.view",
    "loans.create",
  ],
  Supervisor: [
    "jobs.view",
    "jobs.manage",
    "staff.view",
    "inventory.consume",
    "damage.view",
    "reports.view",
    "reports.create",
    "queries.view",
    "queries.issue",
  ],
  Storekeeper: [
    "materials.view",
    "materials.manage",
    "inventory.receive",
    "inventory.issue",
    "inventory.transfer",
    "inventory.consume",
    "inventory.return",
    "inventory.ledger",
    "damage.view",
    "damage.submit",
    "damage.review",
    "reports.view",
    "queries.view",
  ],
  "Finance Staff": ["jobs.view", "payments.view", "payments.create", "reports.view", "queries.view", "loans.view", "loans.create"],
  "Installation Staff": [
    "jobs.view",
    "inventory.consume",
    "inventory.return",
    "damage.view",
    "damage.submit",
    "reports.create",
    "payments.view",
    "queries.view",
    "loans.view",
  ],
}

export function defaultsForRole(role: string): PermissionKey[] {
  return [...(ROLE_DEFAULTS[role] ?? [])]
}

export function sanitizePermissions(keys: string[] | undefined): PermissionKey[] {
  const unique = new Set(keys ?? [])
  return PERMISSION_KEYS.filter((key) => unique.has(key))
}

export function can(
  user: { permissions?: string[] } | null | undefined,
  key: PermissionKey,
) {
  return Boolean(user?.permissions?.includes(key))
}

export function canAny(
  user: { permissions?: string[] } | null | undefined,
  keys: PermissionKey[],
) {
  return keys.some((key) => can(user, key))
}
