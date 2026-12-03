import { EmptyNote } from "../../components/ui"
import { useState } from "react"
import { Badge, SectionLabel, Button } from "../../components/ui"
import { formatAmount } from "../../lib/format"
import { round2, sumMoney } from "../../lib/money"
import { useBranchData } from "../../context/BranchDataContext"
import { staffApi } from "../../lib/api"
import { toApiMode } from "../../lib/mappers"
import { Stylist } from "../../types"
import { X } from "lucide-react"
import { ManagerNav } from "../../components/layout"

/** Commission earned today that has not been handed over yet. */
const owedOf = (s: Stylist) => round2(Math.max(0, s.commission - (s.commissionPaidAmount ?? 0)))

interface Props {
  onNav: (screen: string) => void
  navTab: string
}

export default function Commission({ onNav, navTab }: Props) {
  const { stylists, refresh, payroll } = useBranchData()
  // The admin can choose to pay commission once a month with the salary: nothing is handed over on the spot then.
  const atMonthEnd = payroll.commissionAtMonthEnd
  const [paying, setPaying] = useState<Stylist | null>(null)
  /** What the open sheet settles: the day's commission, or tips handed over to the stylist. */
  const [payKind, setPayKind] = useState<"COMMISSION" | "TIP_WITHDRAWAL">("COMMISSION")
  const isTips = payKind === "TIP_WITHDRAWAL"
  const payAmount = paying ? (isTips ? (paying.tipsAvailable ?? 0) : owedOf(paying)) : 0
  const openSheet = (stylist: Stylist, kind: "COMMISSION" | "TIP_WITHDRAWAL") => {
    setPayError(null)
    setPayKind(kind)
    setPayMode(null)
    setConfirming(false)
    setPaying(stylist)
  }
  // Nothing is chosen until the manager taps Cash or GPay: how it was handed over must be a deliberate choice.
  const [payMode, setPayMode] = useState<"cash" | "gpay" | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [saving, setSaving] = useState(false)
  const [payError, setPayError] = useState<string | null>(null)

  // Records the payout in the backend ledger, then refreshes today's data.
  const markPaid = async (stylist: Stylist) => {
    if (!payMode) return
    setSaving(true)
    setPayError(null)
    try {
      await staffApi.createPayout({
        userId: stylist.id,
        paymentMode: toApiMode(payMode),
        kind: payKind,
        amount: payAmount,
      })
      await refresh()
      setPaying(null)
      setConfirming(false)
    } catch (e) {
      setConfirming(false)
      setPayError(e instanceof Error ? e.message : "Could not record the payout.")
    } finally {
      setSaving(false)
    }
  }

  // Commission keeps accruing after a payout, so "pending" is earned minus already paid, per stylist.
  const totalPending = sumMoney(stylists.map(owedOf))
  const totalPaid = sumMoney(stylists.map((s) => s.commissionPaidAmount ?? 0))

  return (
    <div className="flex flex-col h-full bg-[var(--bg)]">
      <div className="flex-1 overflow-y-auto pb-nav">
        {/* Header */}
        <div className="px-5 pt-page pb-5 border-b border-[var(--border-subtle)]">
          <div className="text-[10px] tracking-[0.25em] uppercase text-[var(--text-subtle)]">
            Today's stylist
          </div>
          <div className="font-display font-800 text-2xl tracking-wider text-[var(--text)] mt-0.5">
            Commission
          </div>
          {atMonthEnd && (
            <div className="mt-3 border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-[11px] leading-snug text-[var(--text-secondary)]">
              Commission is paid together with the salary at month end, so there is nothing to hand over on the spot.
              Tips can still be withdrawn.
            </div>
          )}

          <div className="flex gap-3 mt-4">
            <div className="flex-1 bg-[var(--surface)] border border-[var(--border-subtle)] rounded-sm p-3">
              <div className="text-[9px] text-[var(--text-subtle)] tracking-widest uppercase mb-1">
                {atMonthEnd ? "Earned today" : "Pending"}
              </div>
              <div className="font-display font-800 text-xl text-[var(--text)]">
                {formatAmount(totalPending)}
              </div>
            </div>
            <div className="flex-1 bg-[var(--surface)] border border-[var(--border-subtle)] rounded-sm p-3">
              <div className="text-[9px] text-[var(--text-subtle)] tracking-widest uppercase mb-1">
                Paid
              </div>
              <div className="font-display font-800 text-xl text-[#4CAF86]">
                {formatAmount(totalPaid)}
              </div>
            </div>
          </div>
        </div>

        <div className="px-5 py-4 flex flex-col gap-3">
          <SectionLabel>Staff Payouts</SectionLabel>
          {stylists.length === 0 && (
            <EmptyNote>No staff to pay out yet. Add staff from the admin dashboard.</EmptyNote>
          )}
          {stylists.map((s) => (
            <div
              key={s.id}
              className="bg-[var(--surface)] border border-[var(--border-subtle)]"
              style={{ borderRadius: "4px" }}
            >
              {/* Staff info */}
              <div className="flex items-center gap-3 p-4 pb-3">
                <div className="w-10 h-10 rounded-full bg-[var(--elevated)] border border-[var(--border)] flex items-center justify-center font-display font-800 text-sm text-[var(--text-secondary)] flex-shrink-0">
                  {s.name.slice(0, 2).toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-display font-800 tracking-wider uppercase text-sm text-[var(--text)]">
                      {s.name}
                    </span>
                    <span
                      className={`inline-flex items-center justify-center min-w-[4.75rem] shrink-0 whitespace-nowrap text-[9px] tracking-widest uppercase px-2 py-0.5 rounded-full border ${
                        s.commissionPaid && !atMonthEnd
                          ? "text-[#4CAF86] border-[rgba(46,125,88,0.25)] bg-[rgba(46,125,88,0.08)]"
                          : "text-[var(--text-secondary)] border-[rgba(128,128,128,0.25)] bg-[rgba(128,128,128,0.08)]"
                      }`}
                    >
                      {atMonthEnd ? "Month end" : s.commissionPaid ? "Paid" : "Pending"}
                    </span>
                  </div>
                  <div className="text-[10px] text-[var(--text-subtle)] mt-0.5">
                    {s.completedToday} customers ·{" "}
                    {formatAmount(s.revenueToday)}
                  </div>
                </div>
              </div>

              {/* Metrics */}
              <div className="grid grid-cols-3 gap-0 border-t border-[var(--border-subtle)]">
                <MetricCell
                  label="Revenue"
                  value={formatAmount(s.revenueToday)}
                />
                <MetricCell
                  label="Commission"
                  value={formatAmount(s.commission)}
                  highlight
                />
                <MetricCell label="Tips" value={formatAmount(s.tips)} />
              </div>

              {/* CTA */}
              {atMonthEnd ? (
                <div className="border-t border-[var(--border-subtle)] py-3 text-center text-[9px] text-[var(--text-muted)] tracking-widest uppercase">
                  Paid with salary at month end
                </div>
              ) : owedOf(s) > 0 ? (
                <button
                  className="w-full border-t border-[var(--border-subtle)] py-3 font-display font-700 tracking-[0.2em] uppercase text-xs text-[var(--text)] tap-target active:bg-[var(--text)] active:text-[var(--bg)] transition-all"
                  onClick={() => openSheet(s, "COMMISSION")}
                >
                  {(s.commissionPaidAmount ?? 0) > 0 ? "Pay remaining" : "Mark Paid"} · {formatAmount(owedOf(s))}
                </button>
              ) : (
                <div className="border-t border-[var(--border-subtle)] py-3 text-center text-[9px] text-[#4CAF86] tracking-widest uppercase">
                  Commission settled
                </div>
              )}

              {/* Tips: handed over separately from commission */}
              <button
                className="w-full border-t border-[var(--border-subtle)] py-3 font-display font-700 tracking-[0.2em] uppercase text-xs text-[var(--text-secondary)] tap-target active:bg-[var(--text)] active:text-[var(--bg)] transition-all disabled:opacity-40 disabled:pointer-events-none"
                disabled={(s.tipsAvailable ?? 0) <= 0}
                onClick={() => openSheet(s, "TIP_WITHDRAWAL")}
              >
                {(s.tipsAvailable ?? 0) > 0
                  ? `Withdraw tips · ${formatAmount(s.tipsAvailable ?? 0)}`
                  : (s.tipsWithdrawn ?? 0) > 0
                    ? `Tips withdrawn · ${formatAmount(s.tipsWithdrawn ?? 0)}`
                    : "No tips to withdraw"}
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Mark paid sheet */}
      {paying && (
        <div
          className="fixed inset-0 z-[60] flex flex-col justify-end"
          style={{ background: "rgba(0,0,0,0.75)" }}
        >
          <div className="bg-[var(--surface)] border-t border-[var(--border-subtle)] rounded-t-xl p-6 max-h-[92dvh] overflow-y-auto animate-sheet-up flex flex-col gap-5">
            <div className="flex items-start justify-between">
              <div>
                <div className="font-display font-700 tracking-wider uppercase text-sm text-[var(--text)]">
                  {isTips ? "Withdraw Tips" : "Mark Commission Paid"}
                </div>
                <div className="text-[11px] text-[var(--text-muted)] mt-1">
                  {paying.name}
                </div>
              </div>
              <button
                className="text-[var(--text-muted)] tap-target"
                onClick={() => setPaying(null)}
              >
                <X size={18} strokeWidth={1.5} />
              </button>
            </div>

            <div className="bg-[var(--surface-soft)] border border-[var(--border-subtle)] rounded-sm p-5 text-center">
              <div className="text-[9px] text-[var(--text-subtle)] tracking-widest uppercase mb-2">
                {isTips ? "Tips to hand over" : "Amount to Pay"}
              </div>
              <div className="font-display font-800 text-4xl text-[var(--text)]">
                {formatAmount(payAmount)}
              </div>
            </div>

            {!confirming ? (
              <>
                <div>
                  <div className="text-[9px] text-[var(--text-subtle)] tracking-widest uppercase mb-2">
                    How was it handed over?
                  </div>
                  <div className="flex gap-2">
                    {(["cash", "gpay"] as const).map((m) => (
                      <button
                        key={m}
                        aria-pressed={payMode === m}
                        className={`flex-1 h-12 font-display font-700 tracking-wider uppercase text-xs tap-target transition-all rounded-sm ${
                          payMode === m
                            ? "bg-[var(--text)] text-[var(--bg)]"
                            : "bg-[var(--elevated)] border border-[var(--border)] text-[var(--text-muted)]"
                        }`}
                        onClick={() => setPayMode(m)}
                      >
                        {m === "gpay" ? "GPay" : "Cash"}
                      </button>
                    ))}
                  </div>
                  {!payMode && <div className="mt-2 text-[11px] text-[var(--text-muted)]">Choose Cash or GPay to continue.</div>}
                </div>

                {payError && <div className="text-xs text-[#E06060] tracking-wide text-center">{payError}</div>}
                <div className="flex gap-3">
                  <Button variant="secondary" fullWidth onClick={() => setPaying(null)}>
                    Cancel
                  </Button>
                  <Button variant="primary" fullWidth disabled={!payMode || payAmount <= 0} onClick={() => setConfirming(true)}>
                    Continue
                  </Button>
                </div>
              </>
            ) : (
              <>
                <div className="border border-[var(--border)] bg-[var(--surface-soft)] p-4 text-center text-sm leading-relaxed text-[var(--text)]">
                  {isTips ? "Hand over" : "Mark as paid:"} <b>{formatAmount(payAmount)}</b> {isTips ? "of tips" : "commission"} to <b>{paying.name}</b>, paid by{" "}
                  <b>{payMode === "gpay" ? "GPay" : "Cash"}</b>?
                  <div className="mt-2 text-[11px] text-[var(--text-muted)]">This is recorded in today's books and cannot be undone here.</div>
                </div>
                <div className="flex gap-3">
                  <Button variant="secondary" fullWidth disabled={saving} onClick={() => setConfirming(false)}>
                    Back
                  </Button>
                  <Button variant="primary" fullWidth disabled={saving} onClick={() => void markPaid(paying)}>
                    {saving ? "Saving…" : isTips ? "Yes, handed over" : "Yes, paid"}
                  </Button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      <ManagerNav active={navTab} onSelect={onNav} />
    </div>
  )
}

function MetricCell({
  label,
  value,
  highlight,
}: {
  label: string
  value: string
  highlight?: boolean
}) {
  return (
    <div className="p-3 text-center border-r border-[var(--border-subtle)] last:border-r-0">
      <div className="text-[8px] text-[var(--text-faint)] tracking-widest uppercase mb-1">
        {label}
      </div>
      <div
        className={`font-display font-700 text-sm ${
          highlight ? "text-[var(--text)]" : "text-[var(--text-secondary)]"
        }`}
      >
        {value}
      </div>
    </div>
  )
}
