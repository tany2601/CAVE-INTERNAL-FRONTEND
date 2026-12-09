import { useState } from "react"
import { ChevronDown } from "lucide-react"
import { EmptyNote } from "../../../components/ui"
import { adminApi } from "../../../lib/api"
import { tidyName as tidy } from "../../../lib/names"
import { useAsyncData } from "../../../hooks/useAsyncData"
import { useAdminBranches } from "../../../hooks/useAdminBranches"
import { AdminCard } from "./AdminCard"
import { AdminSelect } from "./AdminSelect"
import { AsyncNotice } from "./AsyncNotice"
import { CardHeader } from "./CardHeader"
import { ViewMoreButton } from "./ViewMoreButton"

const SORTS = { "A–Z": "az", Newest: "newest", Oldest: "oldest" } as const
const PAGE = 10
/** Everything is fetched once and shown a page at a time, so "View more" is instant and the page does not jump. */
const FETCH = 500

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
  const [shown, setShown] = useState(PAGE)
  const [open, setOpen] = useState<string | null>(null)
  const { data, loading, error, reload } = useAsyncData(
    () => adminApi.getCustomerStylists({ branchId: branchList.idOf(branch), sort: SORTS[sort], limit: FETCH }),
    [branch, sort, branchList.branches.length],
  )
  const all = data?.data ?? []
  const rows = all.slice(0, shown)

  return (
    <AdminCard className="mt-3 p-5">
      <CardHeader title="Repeat customers and their stylists" meta="All time" />
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:max-w-xl">
        <AdminSelect
          value={branch}
          onChange={(v) => {
            setBranch(v)
            setShown(PAGE)
            setOpen(null)
          }}
          options={branchList.options}
          full
        />
        <AdminSelect
          value={sort}
          onChange={(v) => {
            setSort(v as keyof typeof SORTS)
            setShown(PAGE)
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
      {all.length > rows.length && <ViewMoreButton onClick={() => setShown((v) => v + PAGE)} />}
    </AdminCard>
  )
}
