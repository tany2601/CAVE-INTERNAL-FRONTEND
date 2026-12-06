import { EmptyNote, Switch } from "../../../components/ui"
import { useMemo, useState } from "react"
import { Banknote } from "lucide-react"
import { adminApi } from "../../../lib/api"
import { useAsyncData } from "../../../hooks/useAsyncData"
import { useAdminBranches } from "../../../hooks/useAdminBranches"
import { todayKey } from "../../../lib/dates"
import { formatMoney } from "../adminTypes"
import { AsyncNotice, CollapsiblePanel, PageHeading, AdminSelect, Field, ViewMoreButton } from "../components"
import { useAdminActions } from "../hooks/useAdminActions"

const VIA = { GPay: "GPAY", Cash: "CASH", "Bank transfer": "BANK_TRANSFER" } as const
const VIA_LABEL = { GPAY: "GPay", CASH: "Cash", BANK_TRANSFER: "Bank transfer" } as const

/** Rupees typed with up to two decimals. */
const money = (v: string) => {
  const clean = v.replace(/[^\d.]/g, "")
  const [whole, ...rest] = clean.split(".")
  return rest.length ? `${whole}.${rest.join("").slice(0, 2)}` : whole
}
const num = (v: string) => (v === "" || v === "." ? 0 : Number(v))
const round2 = (n: number) => Math.round(n * 100) / 100

function Figure({ label, value, tone }: { label: string; value: string; tone?: "good" | "bad" | "strong" }) {
  return (
    <div className="min-w-0">
      <div className="text-[9px] uppercase tracking-wider text-[var(--text-muted)]">{label}</div>
      <div
        className={`mt-0.5 truncate font-display font-700 ${tone === "strong" ? "text-lg" : "text-sm"} ${
          tone === "good" ? "text-[#4CAF86]" : tone === "bad" ? "text-[#E06060]" : ""
        }`}
      >
        {value}
      </div>
    </div>
  )
}

export function EmployeesView() {
  const actions = useAdminActions()
  const today = todayKey()
  const thisMonth = today.slice(0, 7)
  const [branch, setBranch] = useState("All Branches")
  const [month, setMonth] = useState(thisMonth)
  const [limit, setLimit] = useState(5)
  const [employee, setEmployee] = useState("")
  const [salaryPart, setSalaryPart] = useState("")
  const [commissionPart, setCommissionPart] = useState("")
  const [note, setNote] = useState("")
  const [via, setVia] = useState<"" | keyof typeof VIA>("")
  const [saved, setSaved] = useState<string | null>(null)
  const branchList = useAdminBranches()
  const { data, loading, error, reload } = useAsyncData(
    () => adminApi.getPayroll({ branchId: branchList.idOf(branch), month }),
    [branch, month, branchList.branches.length],
  )
  const modes = useAsyncData(() => adminApi.getPayrollSettings())
  const rows = data?.rows ?? []
  // Some branches pay commission at month end, others on the spot: each person follows their own branch.
  const anyMonthEnd = data?.commissionAtMonthEnd ?? false
  const labelOf = (item: { name: string; branch: string }) => `${item.name} (${item.branch})`
  const selected = rows.find((r) => labelOf(r) === employee) ?? rows[0]
  const selectedMonthEnd = selected?.commissionAtMonthEnd ?? false
  const canPayCommission = selectedMonthEnd && !!data?.commissionPayable
  const salaryValue = num(salaryPart)
  const commissionValue = canPayCommission ? num(commissionPart) : 0
  const total = round2(salaryValue + commissionValue)
  const overCommission = !!selected && commissionValue > selected.commissionDue + 0.001
  const canPay = !!selected && !!via && total > 0 && !overCommission

  // Pre-fill the amounts with what is left to pay whenever the person or the month changes.
  const prefill = (r: (typeof rows)[number] | undefined) => {
    setSalaryPart(r && r.toPayWithoutCommission > 0 ? String(round2(r.toPayWithoutCommission)) : "")
    setCommissionPart(r && r.commissionAtMonthEnd && data?.commissionPayable && r.commissionDue > 0 ? String(round2(r.commissionDue)) : "")
    setNote("")
  }
  // Only once the figures for the chosen month have arrived (the previous month's stay on screen while loading).
  const key = `${selected?.id}|${data?.month}|${selected?.commissionAtMonthEnd}|${rows.length}`
  const [filled, setFilled] = useState("")
  if (selected && data && data.month === month && filled !== key) {
    setFilled(key)
    prefill(selected)
  }

  const monthTotals = useMemo(() => data?.totals, [data])
  const monthEndCount = (modes.data?.branches ?? []).filter((b) => b.commissionAtMonthEnd).length
  // With commission: month-end branches add the commission still due; on-the-spot branches pay it day by day.
  const totalWithCommission = round2(rows.reduce((a, r) => a + (r.commissionAtMonthEnd ? r.toPayWithCommission : r.toPayWithoutCommission), 0))
  const changeMode = (b: { id: string; name: string }, next: boolean) =>
    actions.request({
      title: next ? `${b.name}: pay commission at month end?` : `${b.name}: pay commission on the spot?`,
      message: next
        ? `The manager at ${b.name} will no longer be able to hand commission to stylists on the spot.`
        : `The manager at ${b.name} will again hand commission to stylists on the spot, day by day.`,
      confirmLabel: next ? "Switch to month end" : "Switch to on the spot",
      action: async () => {
        await adminApi.savePayrollSettings(b.id, next)
        await Promise.all([modes.reload(), reload()])
      },
      successMessage: "Commission payment updated",
    })

  return (
    <div className="employee-page admin-photo-page min-h-full">
      <div className="max-w-[1450px] mx-auto px-4 sm:px-6 lg:px-8 py-7">
        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-5">
          <PageHeading
            eyebrow="Payroll"
            title="Team payroll"
            description="Salary, advances, commission and tips for each team member, month by month."
          />
          <div className="flex flex-col sm:flex-row gap-3">
            <AdminSelect value={branch} onChange={setBranch} options={branchList.options} />
            <input
              type="month"
              aria-label="Month"
              className="admin-input h-11 w-full sm:w-44"
              value={month}
              max={thisMonth}
              onChange={(e) => e.target.value && setMonth(e.target.value)}
            />
          </div>
        </div>

        <CollapsiblePanel
          className="mt-6"
          title="Commission payment"
          summary={
            modes.data
              ? monthEndCount === 0
                ? "Every branch pays commission on the spot."
                : `${monthEndCount} of ${modes.data.branches.length} branch${modes.data.branches.length === 1 ? "" : "es"} pay${monthEndCount === 1 ? "s" : ""} commission at month end, with salary.`
              : undefined
          }
        >
          <div className="text-[11px] leading-snug text-[var(--text-muted)]">
            Switch a branch on to pay its commission once a month with the salary. Off (the standard) means the manager hands it
            over on the spot, day by day.
          </div>
          <div className="mt-3 divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)]">
            {(modes.data?.branches ?? []).map((b) => (
              <div key={b.id} className="flex items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <div className="truncate font-display text-base font-800 uppercase tracking-wider">{b.name}</div>
                  <div className={`text-[11px] ${b.commissionAtMonthEnd ? "text-[#4CAF86]" : "text-[var(--text-muted)]"}`}>
                    {b.commissionAtMonthEnd ? "At month end, with salary" : "On the spot"}
                  </div>
                </div>
                <Switch size="sm" checked={b.commissionAtMonthEnd} label={`${b.name}: pay commission at month end`} onChange={(next) => changeMode(b, next)} />
              </div>
            ))}
            {modes.data && modes.data.branches.length === 0 && <EmptyNote className="m-3">No branches yet.</EmptyNote>}
          </div>
        </CollapsiblePanel>

        <AsyncNotice loading={loading && !data} error={error} onRetry={reload} />

        {data && monthTotals && (
          <section className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            <div className="settings-panel !p-4"><Figure label="Salary bill" value={formatMoney(monthTotals.salary)} /></div>
            <div className="settings-panel !p-4"><Figure label="Advances taken" value={formatMoney(monthTotals.advances)} tone="bad" /></div>
            <div className="settings-panel !p-4"><Figure label="Commission earned" value={formatMoney(monthTotals.commissionEarned)} /></div>
            <div className="settings-panel !p-4"><Figure label="Commission still due" value={formatMoney(monthTotals.commissionDue)} /></div>
            <div className="settings-panel !p-4"><Figure label="To pay, without commission" value={formatMoney(monthTotals.toPayWithoutCommission)} tone="good" /></div>
            {anyMonthEnd && <div className="settings-panel !p-4"><Figure label="To pay, with commission" value={formatMoney(totalWithCommission)} tone="good" /></div>}
          </section>
        )}

        <div className="mt-5 flex flex-col gap-3">
          {data && rows.length === 0 && <EmptyNote className="m-4">No employees to show yet.</EmptyNote>}
          {rows.slice(0, limit).map((r) => (
            <article key={r.id} className="settings-panel !p-4 sm:!p-5">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-[var(--text)] font-display text-lg font-800 text-[var(--bg)]">
                  {r.photoUrl ? <img className="h-full w-full object-cover" src={r.photoUrl} alt={r.name} /> : r.name.slice(0, 2).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-display text-xl font-800 uppercase tracking-wider">{r.name}</div>
                  <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                    {r.branch} · {r.customers} customers · {r.time} worked
                  </div>
                </div>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3 lg:grid-cols-5">
                <Figure label="Salary" value={formatMoney(r.salary)} />
                <Figure label="Advances" value={formatMoney(r.advances)} tone={r.advances > 0 ? "bad" : undefined} />
                <Figure label="Salary paid" value={formatMoney(r.salaryPaid)} />
                <Figure label="Sales (commission base)" value={formatMoney(r.sales)} />
                <Figure label="Commission earned" value={formatMoney(r.commissionEarned)} />
                <Figure label="Commission paid" value={formatMoney(r.commissionPaid)} />
                <Figure label="Commission due" value={formatMoney(r.commissionDue)} tone={r.commissionDue > 0 ? "strong" : undefined} />
                <Figure label="Tips earned" value={formatMoney(r.tipsEarned)} />
                <Figure label="Tips handed over" value={formatMoney(r.tipsPaid)} />
                <Figure label="Tips not yet handed over" value={formatMoney(r.tipsBalance)} />
              </div>
              <div className="mt-4 grid gap-3 border-t border-[var(--border-subtle)] pt-3 sm:grid-cols-2">
                <Figure label="To pay, without commission" value={formatMoney(r.toPayWithoutCommission)} tone="good" />
                {r.commissionAtMonthEnd && <Figure label="To pay, with commission" value={formatMoney(r.toPayWithCommission)} tone="good" />}
              </div>
            </article>
          ))}
        </div>
        {rows.length > limit && <ViewMoreButton onClick={() => setLimit((v) => v + 5)} />}

        <section className="payroll-console mt-5">
          <div className="payroll-console-copy">
            <div className="admin-kicker">Payroll action</div>
            <div className="font-display font-800 text-3xl uppercase tracking-wider mt-2">Pay salary</div>
            <div className="text-xs text-[var(--text-muted)] mt-2 max-w-xs">
              {selectedMonthEnd
                ? "Pay the month's salary and commission in one payment. Choose how it was paid."
                : "Record a verified salary payment for the month. Choose how it was paid."}
            </div>
            <Banknote size={44} className="text-[var(--text-faint)] mt-8" />
          </div>
          <div className="payroll-console-form">
            <div className="grid md:grid-cols-2 gap-3 mt-4">
              <Field label="Employee">
                <AdminSelect
                  value={selected ? labelOf(selected) : ""}
                  onChange={(v) => {
                    setEmployee(v)
                    setSaved(null)
                  }}
                  options={rows.map(labelOf)}
                  full
                />
              </Field>
              <Field label="Month">
                <div className="admin-input flex items-center">{data?.monthLabel ?? ""}</div>
              </Field>
              <Field label="Salary to pay">
                <label className="admin-input flex items-center gap-2">
                  <span>₹</span>
                  <input className="min-w-0 flex-1 bg-transparent outline-none" inputMode="decimal" value={salaryPart} onChange={(e) => setSalaryPart(money(e.target.value))} placeholder="0" />
                </label>
              </Field>
              {selectedMonthEnd && (
                <Field label={`Commission to pay${selected ? ` (due ${formatMoney(selected.commissionDue)})` : ""}`}>
                  <label className="admin-input flex items-center gap-2">
                    <span>₹</span>
                    <input
                      className="min-w-0 flex-1 bg-transparent outline-none disabled:opacity-50"
                      inputMode="decimal"
                      disabled={!canPayCommission}
                      value={canPayCommission ? commissionPart : ""}
                      onChange={(e) => setCommissionPart(money(e.target.value))}
                      placeholder="0"
                    />
                  </label>
                </Field>
              )}
              <Field label="Paid by">
                <AdminSelect value={via} placeholder="Choose how it was paid" onChange={(v) => v in VIA && setVia(v as keyof typeof VIA)} options={Object.keys(VIA)} full />
              </Field>
              <Field label="Note (optional)">
                <input className="admin-input w-full" placeholder="e.g. December salary" value={note} onChange={(e) => setNote(e.target.value)} />
              </Field>
            </div>
            {selectedMonthEnd && !data?.commissionPayable && (
              <div className="mt-3 text-[11px] text-[var(--text-muted)]">
                Commission for {data?.monthLabel} can be paid from {data?.lastDay}, when the month is over.
              </div>
            )}
            {overCommission && <div className="mt-3 text-[11px] text-[#E06060]">That is more commission than is due for this month.</div>}
            <div className="mt-4 flex items-center justify-between rounded-xl border border-[var(--border-subtle)] px-4 py-3">
              <span className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">Total payment</span>
              <strong className="font-display text-2xl">{formatMoney(total)}</strong>
            </div>
            <button
              className="admin-primary-button mt-4"
              disabled={!canPay}
              onClick={() =>
                selected &&
                via &&
                actions.request({
                  title: "Record this payment?",
                  message: `${formatMoney(total)} to ${selected.name} for ${data?.monthLabel}, paid by ${VIA_LABEL[VIA[via]]}${
                    commissionValue > 0 ? ` (salary ${formatMoney(salaryValue)} + commission ${formatMoney(commissionValue)})` : ""
                  }. This cannot be undone here.`,
                  confirmLabel: "Record payment",
                  action: async () => {
                    await adminApi.payMonth({
                      userId: selected.id,
                      month,
                      salaryAmount: salaryValue > 0 ? salaryValue : undefined,
                      commissionAmount: commissionValue > 0 ? commissionValue : undefined,
                      via: VIA[via],
                      note: note.trim() || undefined,
                    })
                    setSaved(`${formatMoney(total)} recorded for ${selected.name}.`)
                    setVia("")
                    setFilled("")
                    await reload()
                  },
                  successMessage: "Payment recorded",
                })
              }
            >
              <Banknote size={15} /> Record payment
            </button>
            {saved && <div className="mt-3 text-xs text-[#4CAF86]">{saved}</div>}
          </div>
        </section>
      </div>
      {actions.feedback}
    </div>
  )
}
