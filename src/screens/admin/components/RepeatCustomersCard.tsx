import { useState } from "react"
import { ChevronDown } from "lucide-react"
import { EmptyNote } from "../../../components/ui"
import { adminApi } from "../../../lib/api"
import { useAsyncData } from "../../../hooks/useAsyncData"
import { useAdminBranches } from "../../../hooks/useAdminBranches"
import { AdminCard } from "./AdminCard"
import { AdminSelect } from "./AdminSelect"
import { AsyncNotice } from "./AsyncNotice"
import { CardHeader } from "./CardHeader"
import { ViewMoreButton } from "./ViewMoreButton"

const SORTS = { "A–Z": "az", Newest: "newest", Oldest: "oldest" } as const
const PAGE = 10

const day = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
const short = (branch: string) => branch.replace(/^CAVE\s+/i, "")

/**
 * Admin → Overview: customers who keep coming back, which branches they visit and which stylist has served them most.
 * Tap a customer to see every stylist they have had, with the count. All time, not tied to the period chosen above.
 */
export function RepeatCustomersCard() {
  const branchList = useAdminBranches()
  const [branch, setBranch] = useState("All Branches")
  const [sort, setSort] = useState<keyof typeof SORTS>("Newest")
  const [limit, setLimit] = useState(PAGE)
  const [open, setOpen] = useState<string | null>(null)
  const { data, loading, error, reload } = useAsyncData(
    () => adminApi.getCustomerStylists({ branchId: branchList.idOf(branch), sort: SORTS[sort], limit }),
    [branch, sort, limit, branchList.branches.length],
  )
  const rows = data?.data ?? []

  return (
    <AdminCard className="mt-3 p-5">
      <CardHeader title="Repeat customers and their stylists" meta="All time" />
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:max-w-xl">
        <AdminSelect
          value={branch}
          onChange={(v) => {
            setBranch(v)
            setLimit(PAGE)
            setOpen(null)
          }}
          options={branchList.options}
          full
        />
        <AdminSelect
          value={sort}
          onChange={(v) => {
            setSort(v as keyof typeof SORTS)
            setLimit(PAGE)
          }}
          options={Object.keys(SORTS)}
          full
        />
      </div>
      <div className="mt-2 text-[11px] text-[var(--text-muted)]">
        Customers with 2 or more visits. Newest and Oldest go by the last visit.
        {data ? ` ${data.total} ${data.total === 1 ? "customer" : "customers"}${branch === "All Branches" ? "" : ` at ${short(branch)}`}.` : ""}
      </div>

      <AsyncNotice loading={loading && !data} error={error} onRetry={reload} />
      {data && rows.length === 0 && (
        <EmptyNote className="mt-4">
          {branch === "All Branches"
            ? "No repeat customers yet. A customer shows here after their second visit."
            : `No repeat customers at ${short(branch)} yet.`}
        </EmptyNote>
      )}

      <div className="mt-3 divide-y divide-[var(--border-subtle)]">
        {rows.map((c) => {
          const isOpen = open === c.customerId
          const max = Math.max(1, ...c.stylists.map((s) => s.visits))
          return (
            <article key={c.customerId} className="py-3">
              <button
                type="button"
                aria-expanded={isOpen}
                className="flex w-full items-start gap-3 text-left"
                onClick={() => setOpen(isOpen ? null : c.customerId)}
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-display text-lg font-800 uppercase tracking-wider">{c.name}</span>
                  <span className="mt-1.5 flex flex-wrap gap-1.5">
                    {c.branches.map((b) => (
                      <span key={b.branchId} className="rounded-full border border-[var(--border-subtle)] bg-[var(--elevated)] px-2.5 py-0.5 text-[10px] text-[var(--text-secondary)]">
                        {short(b.branch)} · {b.visits} {b.visits === 1 ? "visit" : "visits"}
                      </span>
                    ))}
                  </span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="block text-[9px] uppercase tracking-wider text-[var(--text-muted)]">Most with</span>
                  <span className="block font-display text-base font-700">{c.topStylist ? c.topStylist.name : "—"}</span>
                  {c.topStylist && <span className="block text-[11px] text-[#4CAF86]">{c.topStylist.visits} of {c.visits} visits</span>}
                </span>
                <ChevronDown size={18} aria-hidden className={`mt-1 shrink-0 text-[var(--text-muted)] transition-transform ${isOpen ? "rotate-180" : ""}`} />
              </button>

              {isOpen && (
                <div className="mt-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-soft)] p-3">
                  <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                    Stylists {c.name.split(" ")[0]} has had · {c.visits} visits · {c.phone}
                  </div>
                  <ul className="mt-2 flex flex-col gap-2">
                    {c.stylists.map((s) => (
                      <li key={s.stylistId ?? "none"} className="flex items-center gap-3">
                        <span className="w-28 shrink-0 truncate text-sm sm:w-36">{s.name}</span>
                        <span className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-[var(--elevated)]">
                          <span className="block h-full rounded-full bg-[var(--text)] opacity-70" style={{ width: `${(s.visits / max) * 100}%` }} />
                        </span>
                        <span className="w-14 shrink-0 text-right font-display text-sm font-700">{s.visits} {s.visits === 1 ? "visit" : "visits"}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-2 text-[10px] text-[var(--text-muted)]">First visit {day(c.firstVisit)} · Last visit {day(c.lastVisit)}</div>
                </div>
              )}
            </article>
          )
        })}
      </div>
      {data && data.total > rows.length && <ViewMoreButton onClick={() => setLimit((v) => v + PAGE)} />}
    </AdminCard>
  )
}
