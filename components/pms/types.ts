export type JobStatus = "Pending" | "Assigned" | "In Progress" | "Completed" | "On Hold" | "Cancelled"
export type PaymentStatus = "Unpaid" | "Partially Paid" | "Paid"

export const staffRoles = [
  "Administrator",
  "Operations Manager",
  "Supervisor",
  "Installation Staff",
  "Storekeeper",
  "Finance Staff",
] as const

export type StaffRole = (typeof staffRoles)[number]
export type AccountStatus = "Active" | "Suspended" | "Pending activation"

export const roleDescriptions: Record<StaffRole, string> = {
  Administrator: "Full access to staff, jobs, materials, approvals, finance, reports and settings.",
  "Operations Manager": "Manage installation jobs, assignments, reports and operational insights.",
  Supervisor: "Review assigned teams, job progress, material use and operational observations.",
  "Installation Staff": "View assigned jobs, submit daily reports and account for issued materials.",
  Storekeeper: "Manage the catalogue, receive stock, issue materials and confirm returns.",
  "Finance Staff": "Review payment records, update payment details and generate finance reports.",
}

export interface JobRecord {
  id: string
  fn: string
  customer: string
  phone: string
  location: string
  type: string
  staff: string
  status: JobStatus
  paymentStatus: PaymentStatus | "Not recorded"
  paymentAmountKobo?: number | null
  scheduledDate: string
  staffIds?: string[]
  description?: string
  adminNotes?: string
  installationDate?: string
  completionDate?: string
  updatedAt?: string
  createdAt: string
}

export interface StaffRecord {
  id: string
  name: string
  email: string
  phone: string
  address?: string
  staffId: string
  role: StaffRole
  department: string
  jobTitle: string
  employmentDate: string
  supervisor: string
  supervisorId?: string
  status: AccountStatus
  permissions?: string[]
  createdAt: string
}

export interface MaterialRecord {
  id: string
  name: string
  code: string
  category: string
  unit: string
  description: string
  reorderThreshold: number
  active: boolean
  createdAt: string
}

export type StockMovementType =
  | "Stock Received"
  | "Issued to Staff"
  | "Consumed on Installation"
  | "Returned to Warehouse"
  | "Damaged and Approved"
  | "Stock Adjustment"
  | "Transferred between staff"

export interface StockMovement {
  id: string
  reference: string
  materialId: string
  materialName: string
  unit: string
  quantity: number
  type: StockMovementType
  source: string
  destination: string
  staffId?: string
  staffName?: string
  fn?: string
  relatedReference?: string
  recordedBy: string
  createdAt: string
  notes?: string
}

export type DamageStatus = "Pending Approval" | "Approved" | "Declined"

export interface DamageReport {
  id: string
  reference: string
  staffId: string
  staffName: string
  materialId: string
  materialName: string
  unit: string
  quantity: number
  approvedQuantity?: number
  fn: string
  category: string
  explanation: string
  status: DamageStatus
  reviewReason?: string
  reviewedBy?: string
  reviewedAt?: string
  createdAt: string
}
