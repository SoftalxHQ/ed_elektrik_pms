"use client"

import { useEffect, useState, type ReactNode } from "react"
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { formatMoney } from "@/lib/company-settings"
import { api, errorMessage } from "@/lib/api"
import { useCompanySettings } from "./company-settings-context"

type Range = "7d" | "month" | "3m" | "6m" | "1y" | "all"

type SeriesPoint = { period: string; value: number }
type QueryPoint = { period: string; issued: number; approved: number }
type NamedCount = { name: string; value: number }

type AnalyticsPayload = {
  range: Range
  summary: {
    jobs: number
    completed: number
    paymentsKobo: number
    reports: number
    staff: number
    queries: number
    clientNotRecorded: number
    clientEighty: number
    clientComplete: number
  }
  series: {
    jobsCreated: SeriesPoint[]
    jobsCompleted: SeriesPoint[]
    paymentsKobo: SeriesPoint[]
    materialsUsed: SeriesPoint[]
    queries: QueryPoint[]
  }
  jobsByStatus: NamedCount[]
  jobsByType: NamedCount[]
  clientPayment: NamedCount[]
  installerPayments: NamedCount[]
}

const RANGES: { id: Range; label: string }[] = [
  { id: "7d", label: "7 days" },
  { id: "month", label: "This month" },
  { id: "3m", label: "3 months" },
  { id: "6m", label: "6 months" },
  { id: "1y", label: "1 year" },
  { id: "all", label: "All time" },
]

const GREEN = "#3F7550"
const INK = "#303733"
const MUTED = "#8A908C"
const STATUS_COLORS = ["#3F7550", "#C5A46A", "#5B6C8A", "#8A5A00", "#A44323"]
const CLIENT_PAYMENT_COLORS = ["#8A908C", "#C5A46A", "#3F7550"]

function hasSeries(points: { value?: number; issued?: number }[]) {
  return points.some((point) => (point.value ?? 0) > 0 || (point.issued ?? 0) > 0)
}

export function ReportsWorkspace() {
  const company = useCompanySettings()
  const primary = company.primaryColor
  const statusColors = [primary, ...STATUS_COLORS]
  const [range, setRange] = useState<Range>("7d")
  const [data, setData] = useState<AnalyticsPayload | null>(null)
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError("")
    void api<AnalyticsPayload>(`/analytics?range=${range}`)
      .then((payload) => {
        if (!cancelled) setData(payload)
      })
      .catch((cause) => {
        if (!cancelled) {
          setData(null)
          setError(errorMessage(cause))
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [range])

  const jobsOverTime = (data?.series.jobsCreated ?? []).map((point, index) => ({
    period: point.period,
    created: point.value,
    completed: data?.series.jobsCompleted[index]?.value ?? 0,
  }))

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="section-kicker">OPERATIONAL INSIGHTS</p>
          <h2 className="mt-2 text-[27px] font-semibold tracking-[-0.055em] text-foreground sm:text-[31px]">Reports & analytics</h2>
          <p className="mt-1.5 text-sm text-[#737A75]">Live totals and charts from jobs, payments, materials and queries in this workspace.</p>
        </div>
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Date range">
          {RANGES.map((entry) => (
            <button
              key={entry.id}
              type="button"
              role="tab"
              aria-selected={range === entry.id}
              className={range === entry.id ? "button-primary !min-h-8" : "button-secondary !min-h-8"}
              onClick={() => setRange(entry.id)}
            >
              {entry.label}
            </button>
          ))}
        </div>
      </div>

      {error ? <p role="alert" className="rounded-md border border-[#F2C9BC] bg-[#FFF4F0] px-3 py-2.5 text-xs text-[#A44323]">{error}</p> : null}

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-5">
        <Summary label="Jobs created" value={loading ? "…" : String(data?.summary.jobs ?? 0)} />
        <Summary label="Completed" value={loading ? "…" : String(data?.summary.completed ?? 0)} />
        <Summary label="Paid to staff" value={loading ? "…" : formatMoney((data?.summary.paymentsKobo ?? 0) / 100, company.currency)} />
        <Summary label="Job reports" value={loading ? "…" : String(data?.summary.reports ?? 0)} />
        <Summary label="Staff" value={loading ? "…" : String(data?.summary.staff ?? 0)} />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Summary label="Not recorded" value={loading ? "…" : String(data?.summary.clientNotRecorded ?? 0)} />
        <Summary label="80% received · 20% pending" value={loading ? "…" : String(data?.summary.clientEighty ?? 0)} />
        <Summary label="Complete (100%)" value={loading ? "…" : String(data?.summary.clientComplete ?? 0)} />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <ChartCard title="Jobs created and completed" empty={!loading && !hasSeries(data?.series.jobsCreated ?? [])}>
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={jobsOverTime}>
              <CartesianGrid stroke="#EDEDE7" vertical={false} />
              <XAxis dataKey="period" tick={{ fill: MUTED, fontSize: 10 }} />
              <YAxis allowDecimals={false} tick={{ fill: MUTED, fontSize: 10 }} />
              <Tooltip />
              <Legend />
              <Line type="monotone" dataKey="created" name="Created" stroke={primary} strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="completed" name="Completed" stroke={GREEN} strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Payments" empty={!loading && !hasSeries(data?.series.paymentsKobo ?? [])}>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={data?.series.paymentsKobo ?? []}>
              <CartesianGrid stroke="#EDEDE7" vertical={false} />
              <XAxis dataKey="period" tick={{ fill: MUTED, fontSize: 10 }} />
              <YAxis tick={{ fill: MUTED, fontSize: 10 }} />
              <Tooltip formatter={(value) => formatMoney(Number(value) / 100, company.currency)} />
              <Bar dataKey="value" name="Amount" fill={primary} radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Material usage" empty={!loading && !hasSeries(data?.series.materialsUsed ?? [])}>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={data?.series.materialsUsed ?? []}>
              <CartesianGrid stroke="#EDEDE7" vertical={false} />
              <XAxis dataKey="period" tick={{ fill: MUTED, fontSize: 10 }} />
              <YAxis tick={{ fill: MUTED, fontSize: 10 }} />
              <Tooltip />
              <Bar dataKey="value" name="Quantity" fill={INK} radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Staff queries" empty={!loading && !(data?.series.queries ?? []).some((point) => point.issued > 0 || point.approved > 0)}>
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={data?.series.queries ?? []}>
              <CartesianGrid stroke="#EDEDE7" vertical={false} />
              <XAxis dataKey="period" tick={{ fill: MUTED, fontSize: 10 }} />
              <YAxis allowDecimals={false} tick={{ fill: MUTED, fontSize: 10 }} />
              <Tooltip />
              <Legend />
              <Line type="monotone" dataKey="issued" name="Issued" stroke={primary} strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="approved" name="Approved" stroke={GREEN} strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Client payment" empty={!loading && !(data?.clientPayment ?? []).some((entry) => entry.value > 0)}>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={data?.clientPayment ?? []} layout="vertical" margin={{ left: 24 }}>
              <CartesianGrid stroke="#EDEDE7" horizontal={false} />
              <XAxis type="number" allowDecimals={false} tick={{ fill: MUTED, fontSize: 10 }} />
              <YAxis type="category" dataKey="name" width={150} tick={{ fill: INK, fontSize: 10 }} />
              <Tooltip />
              <Bar dataKey="value" name="Jobs" radius={[0, 3, 3, 0]}>
                {(data?.clientPayment ?? []).map((entry, index) => (
                  <Cell key={entry.name} fill={CLIENT_PAYMENT_COLORS[index % CLIENT_PAYMENT_COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Paid to installers" detail="Highest paid in this range" empty={!loading && !(data?.installerPayments ?? []).length}>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={data?.installerPayments ?? []} layout="vertical" margin={{ left: 8 }}>
              <CartesianGrid stroke="#EDEDE7" horizontal={false} />
              <XAxis type="number" tick={{ fill: MUTED, fontSize: 10 }} />
              <YAxis type="category" dataKey="name" width={120} tick={{ fill: INK, fontSize: 10 }} />
              <Tooltip formatter={(value) => formatMoney(Number(value) / 100, company.currency)} />
              <Bar dataKey="value" name="Paid" fill={GREEN} radius={[0, 3, 3, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Jobs by status" empty={!loading && !(data?.jobsByStatus.length)}>
          <ResponsiveContainer width="100%" height={260}>
            <PieChart>
              <Pie data={data?.jobsByStatus ?? []} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80} paddingAngle={2}>
                {(data?.jobsByStatus ?? []).map((entry, index) => (
                  <Cell key={entry.name} fill={statusColors[index % statusColors.length]} />
                ))}
              </Pie>
              <Tooltip />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Jobs by type" empty={!loading && !(data?.jobsByType.length)}>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={data?.jobsByType ?? []} layout="vertical" margin={{ left: 24 }}>
              <CartesianGrid stroke="#EDEDE7" horizontal={false} />
              <XAxis type="number" allowDecimals={false} tick={{ fill: MUTED, fontSize: 10 }} />
              <YAxis type="category" dataKey="name" width={120} tick={{ fill: INK, fontSize: 10 }} />
              <Tooltip />
              <Bar dataKey="value" name="Jobs" fill={primary} radius={[0, 3, 3, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>
    </div>
  )
}

function Summary({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-[#EDEDE7] bg-white px-4 py-3">
      <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#838A85]">{label}</p>
      <p className="mt-1.5 text-lg font-semibold tracking-[-0.03em] text-foreground">{value}</p>
    </div>
  )
}

function ChartCard({ title, detail, empty, children }: { title: string; detail?: string; empty: boolean; children: ReactNode }) {
  return (
    <section className="surface-card overflow-hidden">
      <div className="border-b border-[#EDEDE7] px-5 py-4">
        <h3 className="text-sm font-semibold text-[#202623]">{title}</h3>
        {detail ? <p className="mt-1 text-[11px] text-[#838A85]">{detail}</p> : null}
      </div>
      <div className="p-4">
        {empty ? <p className="px-2 py-16 text-center text-[11px] text-[#858C87]">No records in this range.</p> : children}
      </div>
    </section>
  )
}
