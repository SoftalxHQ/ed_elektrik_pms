import type { SessionRecord } from "./create-record-dialog"
import { getLocationBalance, staffLocation } from "./inventory-ledger"
import type { DamageReport, JobRecord, MaterialRecord, StaffRecord, StockMovement } from "./types"

export function StaffProfilePanel({
  member,
  jobs,
  catalog,
  movements,
  damageReports,
  payments,
  reports,
}: {
  member: StaffRecord
  jobs: JobRecord[]
  catalog: MaterialRecord[]
  movements: StockMovement[]
  damageReports: DamageReport[]
  payments: SessionRecord[]
  reports: SessionRecord[]
}) {
  const assignedJobs = jobs.filter((job) => job.staffIds?.includes(member.id) || job.staff.split(",").some((name) => name.trim().toLowerCase() === member.name.toLowerCase()))
  const memberMovements = movements.filter((movement) => movement.staffId === member.id)
  const memberDamage = damageReports.filter((report) => report.staffId === member.id)
  const memberPayments = payments.filter((payment) => payment.staffId === member.id)
  const memberReports = reports.filter((report) => report.staffId === member.id)
  const held = catalog.flatMap((material) => {
    const quantity = getLocationBalance(movements, material.id, staffLocation(member.id))
    return quantity > 0 ? [`${material.name}: ${quantity} ${material.unit}`] : []
  })
  const totalPaid = memberPayments.reduce((sum, payment) => sum + (payment.amountKobo ?? 0) / 100, 0)
  const completed = assignedJobs.filter((job) => job.status === "Completed").length
  return (
    <section className="surface-card overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EDEDE7] px-5 py-4 sm:px-6">
        <div>
          <p className="section-kicker">STAFF PROFILE</p>
          <h3 className="mt-1 text-base font-semibold text-[#202623]">{member.name}</h3>
          <p className="mt-1 text-[11px] text-[#838A85]">{member.staffId} · {member.department} · {member.role}</p>
        </div>
        <span className="status-badge" data-status={member.status}>{member.status}</span>
      </div>
      <div className="grid gap-4 p-5 xl:grid-cols-2 sm:p-6">
        <div>
          <h4 className="text-xs font-semibold text-[#303733]">Profile information</h4>
          <dl className="mt-3 grid grid-cols-2 gap-3 text-[11px]">
            <ProfileValue label="Email" value={member.email} />
            <ProfileValue label="Phone" value={member.phone || "Not provided"} />
            <ProfileValue label="Job title" value={member.jobTitle} />
            <ProfileValue label="Employment date" value={member.employmentDate || "Not provided"} />
            <ProfileValue label="Supervisor" value={member.supervisor || "Not assigned"} />
            <ProfileValue label="Address" value={member.address || "Not provided"} />
          </dl>
        </div>
        <div>
          <h4 className="text-xs font-semibold text-[#303733]">Work overview</h4>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <ProfileValue label="Assigned jobs" value={String(assignedJobs.length)} />
            <ProfileValue label="Completed jobs" value={String(completed)} />
            <ProfileValue label="In progress" value={String(assignedJobs.filter((job) => job.status === "In Progress").length)} />
            <ProfileValue label="Pending reports" value={String(memberReports.filter((report) => report.status !== "Completed").length)} />
          </div>
        </div>
        <div>
          <h4 className="text-xs font-semibold text-[#303733]">Material accountability</h4>
          <p className="mt-2 text-[11px] text-[#737A75]">{held.length ? held.join(" · ") : "No outstanding material custody"}</p>
          <p className="mt-2 text-[10px] text-[#838A85]">{memberMovements.filter((movement) => movement.type === "Issued to Staff").length} issued · {memberMovements.filter((movement) => movement.type === "Consumed on Installation").length} consumed · {memberMovements.filter((movement) => movement.type === "Returned to Warehouse").length} returned movements</p>
          <p className="mt-1 text-[10px] text-[#838A85]">{memberDamage.filter((report) => report.status === "Pending Approval").length} pending damage · {memberDamage.filter((report) => report.status === "Approved").length} approved</p>
        </div>
        <div>
          <h4 className="text-xs font-semibold text-[#303733]">Payments</h4>
          <p className="mt-2 text-[11px] text-[#737A75]">{assignedJobs.filter((job) => job.paymentStatus === "Paid").length} paid · {assignedJobs.filter((job) => job.paymentStatus === "Unpaid").length} unpaid jobs</p>
          <p className="mt-1 text-[10px] text-[#838A85]">{memberPayments.length} payment entries · {new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" }).format(totalPaid)}</p>
        </div>
        <div className="xl:col-span-2">
          <h4 className="text-xs font-semibold text-[#303733]">Recent activity</h4>
          {memberMovements.length ? (
            <div className="mt-2 flex flex-col divide-y divide-[#F0F0EB]">
              {memberMovements.slice(0, 5).map((movement) => (
                <div key={movement.id} className="flex flex-wrap justify-between gap-2 py-2 text-[10px]">
                  <span className="text-[#454D47]">{movement.type} · {movement.materialName} · {movement.quantity} {movement.unit}</span>
                  <time className="text-[#838A85]">{new Date(movement.createdAt).toLocaleString("en-GB")}</time>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-2 text-[10px] text-[#838A85]">No material movements recorded.</p>
          )}
        </div>
      </div>
    </section>
  )
}

function ProfileValue({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-md bg-[#FBFAF7] p-2.5">
      <dt className="text-[9px] font-medium uppercase tracking-wide text-[#838A85]">{label}</dt>
      <dd className="mt-1 break-words text-[11px] font-medium text-[#303733]">{value}</dd>
    </div>
  )
}
