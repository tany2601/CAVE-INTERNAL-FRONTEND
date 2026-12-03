import { useState } from "react"
import { Download, FileSpreadsheet } from "lucide-react"
import { adminApi } from "../../../lib/api"
import { useAsyncData } from "../../../hooks/useAsyncData"
import { addDays, todayKey } from "../../../lib/dates"
import { AdminSelect } from "./AdminSelect"
import { CollapsiblePanel } from "./CollapsiblePanel"

const ALL = "All branches"

const save = (blob: Blob, name: string) => {
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

const monthOf = (day: string) => day.slice(0, 7)
const monthsAgo = (key: string, n: number) => {
  const [y, m] = key.split("-").map(Number)
  const d = new Date(y, m - 1 - n, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`
}

/** Admin → Settings: the two Excel files for the accountant. Nothing is sent anywhere; the file just downloads. */
export function AccountantPanel() {
  const branches = useAsyncData(() => adminApi.listBranches())
  const today = todayKey()
  const thisMonth = monthOf(today)
  const [branch, setBranch] = useState(ALL)
  const [from, setFrom] = useState(`${thisMonth}-01`)
  const [to, setTo] = useState(today)
  const [fromMonth, setFromMonth] = useState(monthsAgo(thisMonth, 11))
  const [toMonth, setToMonth] = useState(thisMonth)
  const [pFrom, setPFrom] = useState(`${thisMonth}-01`)
  const [pTo, setPTo] = useState(today)
  const [busy, setBusy] = useState<"bills" | "monthly" | "payments" | null>(null)
  const [note, setNote] = useState<{ for: "bills" | "monthly" | "payments"; text: string; bad?: boolean } | null>(null)

  const list = branches.data ?? []
  const branchId = branch === ALL ? null : (list.find((b) => b.name === branch)?.id ?? null)
  const scopeName = branch === ALL ? "all-branches" : branch.replace(/[^A-Za-z0-9]+/g, "-")
  const datesOk = /^\d{4}-\d{2}-\d{2}$/.test(from) && /^\d{4}-\d{2}-\d{2}$/.test(to) && from <= to && to <= today
  const paymentsOk = /^\d{4}-\d{2}-\d{2}$/.test(pFrom) && /^\d{4}-\d{2}-\d{2}$/.test(pTo) && pFrom <= pTo && pTo <= today
  const monthsOk = /^\d{4}-\d{2}$/.test(fromMonth) && /^\d{4}-\d{2}$/.test(toMonth) && fromMonth <= toMonth && toMonth <= thisMonth

  const run = async (kind: "bills" | "monthly" | "payments") => {
    setBusy(kind)
    setNote(null)
    try {
      if (kind === "bills") {
        save(await adminApi.downloadBillReport(from, to, branchId), `CAVE-bill-report-${scopeName}-${from === to ? from : `${from}-to-${to}`}.xlsx`)
      } else if (kind === "payments") {
        save(await adminApi.downloadPaymentsReport(pFrom, pTo, branchId), `CAVE-expenses-commission-tips-${scopeName}-${pFrom === pTo ? pFrom : `${pFrom}-to-${pTo}`}.xlsx`)
      } else {
        save(await adminApi.downloadMonthlySummary(fromMonth, toMonth, branchId), `CAVE-monthly-summary-${scopeName}-${fromMonth}-to-${toMonth}.xlsx`)
      }
      setNote({ for: kind, text: "Downloaded." })
    } catch (e) {
      setNote({ for: kind, text: e instanceof Error ? e.message : "Could not make the report. Please try again.", bad: true })
    } finally {
      setBusy(null)
    }
  }

  return (
    <CollapsiblePanel
      className="settings-accountant"
      title="Accountant reports"
      
    >
      <div className="max-w-sm">
        <div className="admin-kicker mb-2">Branch</div>
        <AdminSelect value={branch} onChange={setBranch} options={[ALL, ...list.map((b) => b.name)]} full />
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-soft)] p-4">
          <div className="flex items-center gap-2 text-sm font-600">
            <FileSpreadsheet size={16} /> Bill report
          </div>
          {/* <div className="mt-1 text-[11px] leading-snug text-[var(--text-muted)]">
            One row per bill: bill and invoice number, date, branch, customer, phone, services, products, subtotal, discount,
            taxable value, CGST, SGST, tips, total paid, GSTIN, paid by and whether it was edited. Cancelled bills are left
            out. A second sheet gives the GST for each rate.
          </div> */}
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-[10px] uppercase tracking-widest text-[var(--text-muted)]">From</span>
              <input
                type="date"
                className="admin-input w-full"
                value={from}
                max={today}
                onChange={(e) => {
                  setFrom(e.target.value)
                  if (e.target.value > to) setTo(e.target.value)
                  setNote(null)
                }}
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-[10px] uppercase tracking-widest text-[var(--text-muted)]">To</span>
              <input
                type="date"
                className="admin-input w-full"
                value={to}
                min={from}
                max={today}
                onChange={(e) => {
                  setTo(e.target.value)
                  setNote(null)
                }}
              />
            </label>
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {(
              [
                ["This month", `${thisMonth}-01`, today],
                ["Last month", `${monthsAgo(thisMonth, 1)}-01`, addDays(`${thisMonth}-01`, -1)],
              ] as const
            ).map(([label, f, t]) => (
              <button
                key={label}
                type="button"
                className="h-8 rounded-full border border-[var(--border)] px-3 text-[10px] uppercase tracking-widest text-[var(--text-muted)]"
                onClick={() => {
                  setFrom(f)
                  setTo(t)
                  setNote(null)
                }}
              >
                {label}
              </button>
            ))}
          </div>
          <button className="admin-primary-button mt-4 w-full sm:w-auto" disabled={busy !== null || !datesOk} onClick={() => void run("bills")}>
            <Download size={15} /> {busy === "bills" ? "Preparing…" : "Download bill report"}
          </button>
          {note?.for === "bills" && <div className={`mt-3 text-[11px] ${note.bad ? "text-[#E06060]" : "text-[var(--text-muted)]"}`}>{note.text}</div>}
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-soft)] p-4">
          <div className="flex items-center gap-2 text-sm font-600">
            <FileSpreadsheet size={16} /> Month-by-month summary
          </div>
          {/* <div className="mt-1 text-[11px] leading-snug text-[var(--text-muted)]">
            For each month: bills, sales before and with GST, CGST, SGST, tips, money received (cash and GPay), then expenses,
            advances, commission, tips paid to staff, salary, and how much of it went out in cash. Choosing all branches adds
            a sheet per branch.
          </div> */}
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-[10px] uppercase tracking-widest text-[var(--text-muted)]">From month</span>
              <input
                type="month"
                className="admin-input w-full"
                value={fromMonth}
                max={thisMonth}
                onChange={(e) => {
                  setFromMonth(e.target.value)
                  if (e.target.value > toMonth) setToMonth(e.target.value)
                  setNote(null)
                }}
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-[10px] uppercase tracking-widest text-[var(--text-muted)]">To month</span>
              <input
                type="month"
                className="admin-input w-full"
                value={toMonth}
                min={fromMonth}
                max={thisMonth}
                onChange={(e) => {
                  setToMonth(e.target.value)
                  setNote(null)
                }}
              />
            </label>
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {(
              [
                ["Last 12 months", monthsAgo(thisMonth, 11), thisMonth],
                ["This financial year", thisMonth >= `${thisMonth.slice(0, 4)}-04` ? `${thisMonth.slice(0, 4)}-04` : `${Number(thisMonth.slice(0, 4)) - 1}-04`, thisMonth],
              ] as const
            ).map(([label, f, t]) => (
              <button
                key={label}
                type="button"
                className="h-8 rounded-full border border-[var(--border)] px-3 text-[10px] uppercase tracking-widest text-[var(--text-muted)]"
                onClick={() => {
                  setFromMonth(f)
                  setToMonth(t)
                  setNote(null)
                }}
              >
                {label}
              </button>
            ))}
          </div>
          <button className="admin-primary-button mt-4 w-full sm:w-auto" disabled={busy !== null || !monthsOk} onClick={() => void run("monthly")}>
            <Download size={15} /> {busy === "monthly" ? "Preparing…" : "Download monthly summary"}
          </button>
          {note?.for === "monthly" && <div className={`mt-3 text-[11px] ${note.bad ? "text-[#E06060]" : "text-[var(--text-muted)]"}`}>{note.text}</div>}
        </div>
      </div>

      <div className="mt-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-soft)] p-4">
        <div className="flex items-center gap-2 text-sm font-600">
          <FileSpreadsheet size={16} /> Expenses, commission and tips
        </div>
        <div className="mt-1 text-[11px] leading-snug text-[var(--text-muted)]">
          Every expense and advance with how it was paid and its bill picture, every commission payout (who, how much, how it
          was paid, on the spot or with the salary) and every tip handed over, with totals by cash, GPay and bank transfer
          and a summary for each person.
        </div>
        <div className="mt-4 grid max-w-xl gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-[10px] uppercase tracking-widest text-[var(--text-muted)]">From</span>
            <input
              type="date"
              className="admin-input w-full"
              value={pFrom}
              max={today}
              onChange={(e) => {
                setPFrom(e.target.value)
                if (e.target.value > pTo) setPTo(e.target.value)
                setNote(null)
              }}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-[10px] uppercase tracking-widest text-[var(--text-muted)]">To</span>
            <input
              type="date"
              className="admin-input w-full"
              value={pTo}
              min={pFrom}
              max={today}
              onChange={(e) => {
                setPTo(e.target.value)
                setNote(null)
              }}
            />
          </label>
        </div>
        <button className="admin-primary-button mt-4 w-full sm:w-auto" disabled={busy !== null || !paymentsOk} onClick={() => void run("payments")}>
          <Download size={15} /> {busy === "payments" ? "Preparing…" : "Download expenses, commission and tips"}
        </button>
        {note?.for === "payments" && <div className={`mt-3 text-[11px] ${note.bad ? "text-[#E06060]" : "text-[var(--text-muted)]"}`}>{note.text}</div>}
      </div>
    </CollapsiblePanel>
  )
}
