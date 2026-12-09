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

/** "AFZAL" or "afzal" -> "Afzal"; a name already in mixed case is left as it is. */
const tidy = (name: string) =>
  name === name.toUpperCase() || name === name.toLowerCase() ? name.toLowerCase().replace(/(^|\s)(\p{L})/gu, (_, b: string, l: string) => b + l.toUpperCase()) : name
const times = (n: number) => `${n} ${n === 1 ? "visit" : "visits"}`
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
                  <span className="block font-display text-base font-700">
                    {c.topStylist ? `${tidy(c.topStylist.name)} · ${c.topStylist.visits}` : "—"}
                  </span>
                </span>
                <ChevronDown size={18} aria-hidden className={`mt-1 shrink-0 text-[var(--text-muted)] transition-transform ${isOpen ? "rotate-180" : ""}`} />
              </button>

              {isOpen && (
                <ul className="mt-3 flex flex-col divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-soft)] px-3">
                  {c.stylists.map((s) => (
                    <li key={s.stylistId ?? "none"} className="flex items-center justify-between gap-3 py-2.5">
                      <span className="min-w-0 truncate text-sm">{s.stylistId ? tidy(s.name) : s.name}</span>
                      <span className="shrink-0 font-display text-sm font-700">{times(s.visits)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </article>
          )
        })}
      </div>
      {data && data.total > rows.length && <ViewMoreButton onClick={() => setLimit((v) => v + PAGE)} />}
    </AdminCard>
  )
}
