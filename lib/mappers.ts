import type { SessionRecord } from "@/components/pms/create-record-dialog"
import type {
  DamageReport,
  JobRecord,
  MaterialRecord,
  StaffRecord,
  StockMovement,
} from "@/components/pms/types"

export type ApiJob = JobRecord
export type ApiMaterial = MaterialRecord & { updatedAt?: string }
export type ApiStaff = Omit<StaffRecord, "supervisor"> & {
  supervisorId?: string
  supervisorName?: string
  permissions?: string[]
  payoutRateKobo?: number | null
  updatedAt?: string
}
export type ApiMovement = StockMovement
export type ApiDamage = DamageReport

export type ApiPayment = {
  id: string
  reference: string
  workCode?: string
  jobId: string | null
  fn: string
  customer?: string
  staffId: string
  staffName: string
  amountKobo: number
  paymentDate: string
  paymentSource: string
  notes?: string
  createdAt: string
  jobPaymentStatus?: string
}

export type ApiReport = {
  id: string
  reference: string
  jobId: string
  fn: string
  customer?: string
  staffId: string
  staffName: string
  status: string
  installationDate?: string
  materialsUsed?: string
  challenges?: string
  remarks?: string
  createdAt: string
}

export type ApiConsumption = {
  id: string
  batchReference: string
  jobId: string
  fn: string
  staffId: string
  staffName: string
  materialId: string
  materialName: string
  unit: string
  quantity: number
  movementId: string
  createdAt: string
}

export function mapStaff(staff: ApiStaff, directory: ApiStaff[] = []): StaffRecord {
  const supervisor =
    staff.supervisorName ||
    directory.find((member) => member.id === staff.supervisorId)?.name ||
    ""
  return {
    id: staff.id,
    name: staff.name,
    email: staff.email,
    phone: staff.phone,
    address: staff.address,
    staffId: staff.staffId,
    role: staff.role,
    department: staff.department,
    jobTitle: staff.jobTitle,
    employmentDate: staff.employmentDate,
    supervisor,
    supervisorId: staff.supervisorId,
    status: staff.status,
    permissions: staff.permissions ?? [],
    payoutRateKobo: staff.payoutRateKobo ?? null,
    createdAt: staff.createdAt,
  }
}

export function mapMaterial(material: ApiMaterial): MaterialRecord {
  return {
    id: material.id,
    name: material.name,
    code: material.code,
    category: material.category,
    unit: material.unit,
    description: material.description,
    reorderThreshold: material.reorderThreshold,
    active: material.active,
    createdAt: material.createdAt,
  }
}

export function mapPayment(payment: ApiPayment): SessionRecord {
  return {
    id: payment.id,
    primary: payment.fn,
    secondary: payment.reference,
    detail: (payment.amountKobo / 100).toFixed(2),
    status: payment.jobPaymentStatus || "Recorded",
    createdAt: payment.createdAt,
    staffId: payment.staffId,
    staffName: payment.staffName,
    customer: payment.customer,
    reference: payment.reference,
    amountKobo: payment.amountKobo,
    paymentDate: payment.paymentDate,
    paymentSource: payment.paymentSource,
    jobId: payment.jobId ?? undefined,
  }
}

export function mapReport(report: ApiReport): SessionRecord {
  return {
    id: report.id,
    primary: report.fn,
    secondary: report.installationDate ?? report.createdAt.slice(0, 10),
    detail: report.remarks || report.materialsUsed || "Job report",
    status: report.status,
    createdAt: report.createdAt,
    staffId: report.staffId,
    customer: report.customer,
    staffName: report.staffName,
    reference: report.reference,
    installationDate: report.installationDate,
    materialsUsed: report.materialsUsed,
    challenges: report.challenges,
    remarks: report.remarks,
  }
}

export function mapConsumption(row: ApiConsumption): SessionRecord {
  return {
    id: row.id,
    primary: row.fn,
    secondary: row.materialName,
    detail: `${row.quantity} ${row.unit}`,
    status: "Recorded",
    createdAt: row.createdAt,
    staffId: row.staffId,
    staffName: row.staffName,
  }
}

export function usagesFromMovements(movements: StockMovement[]): SessionRecord[] {
  return movements
    .filter((movement) => movement.type === "Consumed on Installation")
    .map((movement) => ({
      id: movement.id,
      primary: movement.fn ?? "",
      secondary: movement.materialName,
      detail: `${movement.quantity} ${movement.unit}`,
      status: "Recorded",
      createdAt: movement.createdAt,
      staffId: movement.staffId,
      staffName: movement.staffName,
    }))
}

export function requiredText(value: string, fallback = "-") {
  const trimmed = value.trim()
  return trimmed || fallback
}

export function materialCodeFrom(name: string, code: string) {
  if (code.trim()) return code.trim()
  const slug = name
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 18)
  return `${slug || "MAT"}-${Date.now().toString(36).slice(-4).toUpperCase()}`
}
