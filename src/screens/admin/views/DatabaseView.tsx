import { useEffect, useRef, useState } from "react"
import { AlertTriangle, Download, Trash2 } from "lucide-react"
import { adminApi } from "../../../lib/api"
import type { ResetCounts, ResetPreview } from "../../../lib/api/admin"
import { useAsyncData } from "../../../hooks/useAsyncData"
import { formatMoney } from "../adminTypes"
import { AdminPage, AsyncNotice, AdminSelect, Field, PageHeading } from "../components"

const COUNTDOWN_SECONDS = 5
const PHRASE = "DELETE EVERYTHING"

/** What a clear removes, as plain lines (a line is left out when there is nothing of it). */
function Removal({ counts, all }: { counts: ResetCounts; all: boolean }) {
  const lines: [string, string][] = [
    ["Bills", `${counts.bills}${counts.bills ? ` (${formatMoney(counts.revenue)} of sales)` : ""}`],
    ["Customers in the chair right now", String(counts.openSessions)],
    ["Expenses and advances", String(counts.expenses)],
    ["Commission and tip payouts", String(counts.payouts)],
    ["Salary payments", String(counts.salaryPayments)],
    ["Opening and closing cash entries", String(counts.openingClosingBalances)],
    ["Checklist ticks", String(counts.checklistTicks)],
    ["WhatsApp messages sent for these bills", String(counts.whatsappMessages)],
    ...(all ? ([["WhatsApp offers sent", String(counts.offers)], ["Customers (name and number too)", String(counts.customersDeleted)]] as [string, string][]) : []),
  ]
  return (
    <dl className="grid grid-cols-[1fr_auto] gap-x-6 gap-y-1.5 text-sm [font-variant-numeric:tabular-nums]">
      {lines.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="text-[var(--text-secondary)]">{label}</dt>
          <dd className="text-right font-600">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

type Target = { kind: "branch"; id: string; name: string } | { kind: "all" }

/**
 * Admin → Clear database. Two things only: clear ONE branch (its bills, money, visits and invoice numbers; customers
 * keep their name and number), or clear everything. Each asks for the admin PIN, then shows a last confirmation whose
 * red button only works after a few seconds.
 */
export const DatabaseView = () => {
  const branches = useAsyncData(() => adminApi.listBranches())
  const list = branches.data ?? []
  const [branchName, setBranchName] = useState("")
  const branch = list.find((b) => b.name === branchName) ?? list[0]
  const branchPreview = useAsyncData(() => (branch ? adminApi.databasePreview(branch.id) : Promise.resolve(undefined)), [branch?.id])
  const allPreview = useAsyncData(() => adminApi.databasePreview("ALL"))

  const [target, setTarget] = useState<Target | null>(null)
  const [step, setStep] = useState<"pin" | "confirm" | "working" | "done">("pin")
  const [pin, setPin] = useState("")
  const [pinBusy, setPinBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [ticket, setTicket] = useState<string | null>(null)
  const [seconds, setSeconds] = useState(COUNTDOWN_SECONDS)
  const [phrase, setPhrase] = useState("")
  const [result, setResult] = useState<{ message: string; deleted: ResetCounts } | null>(null)
  const [saving, setSaving] = useState<string | null>(null)
  const pinBox = useRef<HTMLInputElement | null>(null)

  const close = () => {
    setTarget(null)
    setPin("")
    setTicket(null)
    setPhrase("")
    setError(null)
    setStep("pin")
  }
  const open = (t: Target) => {
    close()
    setTarget(t)
  }

  // The red button wakes up a few seconds after the confirmation appears.
  useEffect(() => {
    if (step !== "confirm") return
    setSeconds(COUNTDOWN_SECONDS)
    const timer = window.setInterval(() => setSeconds((s) => Math.max(0, s - 1)), 1000)
    return () => window.clearInterval(timer)
  }, [step])

  // The PIN ticket only lasts two minutes; after that the PIN is asked for again.
  useEffect(() => {
    if (step !== "confirm" || !ticket) return
    const timer = window.setTimeout(() => {
      setTicket(null)
      setPin("")
      setStep("pin")
      setError("That took too long, so for safety please enter your PIN again.")
    }, 115_000)
    return () => window.clearTimeout(timer)
  }, [step, ticket])

  useEffect(() => {
    if (target && step === "pin") pinBox.current?.focus()
  }, [target, step])

  const scopeOf = (t: Target) => (t.kind === "all" ? "ALL" : t.id)

  const checkPin = async () => {
    if (!target) return
    setPinBusy(true)
    setError(null)
    try {
      const res = await adminApi.databasePin(pin, scopeOf(target))
      setTicket(res.ticket)
      setPin("")
      setStep("confirm")
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not check the PIN.")
      setPin("")
    } finally {
      setPinBusy(false)
    }
  }

  const run = async () => {
    if (!target || !ticket) return
    setStep("working")
    setError(null)
    try {
      const res = target.kind === "all" ? await adminApi.databaseResetAll(ticket, phrase) : await adminApi.databaseResetBranch(ticket, target.id)
      setResult(res)
      setStep("done")
      void branchPreview.reload()
      void allPreview.reload()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Nothing was cleared.")
      setTicket(null)
      setStep("pin")
    }
  }

  /** The last year as an Excel file, so there is a copy before anything is cleared. */
  const download = async (id: string | null, label: string) => {
    setSaving(label)
    try {
      const to = new Date()
      const from = new Date(to.getTime() - 365 * 86_400_000)
      const key = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
      const blob = await adminApi.downloadAssistantReport(key(from), key(to), id)
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = `CAVE-backup-${label.replace(/\s+/g, "-")}-${key(to)}.xlsx`
      document.body.appendChild(a)
      a.click()
      a.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 10_000)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not make the Excel file.")
    } finally {
      setSaving(null)
    }
  }

  const bp: ResetPreview | undefined = branchPreview.data
  const ap: ResetPreview | undefined = allPreview.data
  const confirmReady = seconds === 0 && (target?.kind !== "all" || phrase.trim().toUpperCase() === PHRASE)
  const targetName = target?.kind === "branch" ? target.name : "the whole database"

  return (
    <AdminPage>
      <PageHeading
        eyebrow="Danger zone"
        title="Clear database"
        description="Start a branch, or the whole business, again from zero. This cannot be undone."
      />

      <div className="mb-6 flex gap-3 rounded-xl border-2 border-[#C62828] bg-[rgba(198,40,40,0.1)] p-4 text-sm leading-relaxed" role="note">
        <AlertTriangle className="mt-0.5 shrink-0 text-[#F0605D]" size={20} />
        <div>
          <strong className="text-[#F0605D]">Everything cleared here is gone for good.</strong> Download the Excel copy first (the button in each box).
          Every clear asks for your admin PIN and then a last confirmation.
        </div>
      </div>
      {error && !target && <div className="mb-4 text-sm text-[#E06060]">{error}</div>}

      <div className="grid gap-5 lg:grid-cols-2">
        {/* ── One branch ── */}
        <section className="rounded-xl border-2 border-[rgba(198,40,40,0.55)] bg-[var(--surface)] p-5" aria-label="Clear one branch">
          <h2 className="font-display text-2xl font-800 uppercase tracking-wider text-[#F0605D]">Clear one branch</h2>
          <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
            Sets this branch's bills, sales and money back to zero. Other branches are not touched.
          </p>
          <AsyncNotice loading={branches.loading && !branches.data} error={branches.error} onRetry={() => void branches.reload()} />
          {branch && (
            <>
              <div className="mt-4 max-w-sm">
                <Field label="Branch">
                  <AdminSelect value={branch.name} onChange={setBranchName} options={list.map((b) => b.name)} full />
                </Field>
              </div>
              <div className="mt-4 rounded-lg border border-[var(--border-subtle)] p-4">
                <div className="admin-kicker mb-2">Will be removed from {branch.name}</div>
                {bp ? <Removal counts={bp.counts} all={false} /> : <div className="text-xs text-[var(--text-muted)]">Counting…</div>}
              </div>
              <div className="mt-3 rounded-lg border border-[var(--border-subtle)] p-4 text-xs leading-relaxed text-[var(--text-secondary)]">
                <div className="admin-kicker mb-1.5">Stays</div>
                Customers keep their <strong>name and phone number</strong>
                {bp && bp.counts.customersReset > 0 ? ` (${bp.counts.customersReset} of them were billed here)` : ""}, but their visits and free-visit progress here
                go back to zero (visits at other branches are kept). Staff, the menu, prices, products and settings stay. This branch's invoice numbers
                start again from <strong>1</strong>
                {bp?.nextInvoice?.prefix ? ` (${bp.nextInvoice.prefix}/…/00001)` : ""}.
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-[#C62828] px-5 font-display text-sm font-700 uppercase tracking-wider text-white active:opacity-80"
                  onClick={() => open({ kind: "branch", id: branch.id, name: branch.name })}
                >
                  <Trash2 size={16} /> Clear {branch.name}
                </button>
                <button
                  className="admin-secondary-button justify-center"
                  disabled={saving !== null}
                  onClick={() => void download(branch.id, branch.name)}
                >
                  <Download size={15} /> {saving === branch.name ? "Making…" : "Download Excel first"}
                </button>
              </div>
            </>
          )}
        </section>

        {/* ── Everything ── */}
        <section className="rounded-xl border-2 border-[#C62828] bg-[rgba(198,40,40,0.07)] p-5" aria-label="Clear the whole database">
          <h2 className="font-display text-2xl font-800 uppercase tracking-wider text-[#F0605D]">Clear the whole database</h2>
          <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
            Every branch, every customer and every record, all at once.
          </p>
          <div className="mt-4 rounded-lg border border-[var(--border-subtle)] p-4">
            <div className="admin-kicker mb-2">Will be removed</div>
            {ap ? <Removal counts={ap.counts} all /> : <div className="text-xs text-[var(--text-muted)]">Counting…</div>}
          </div>
          <div className="mt-3 rounded-lg border border-[var(--border-subtle)] p-4 text-xs leading-relaxed text-[var(--text-secondary)]">
            <div className="admin-kicker mb-1.5">Stays</div>
            The branches, staff and their PINs, the menu and prices, products, checklist tasks, discounts, GST and other settings, your admin login, and
            the list of numbers that asked not to be messaged. Every branch's invoice numbers start again from <strong>1</strong>.
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-[#C62828] px-5 font-display text-sm font-700 uppercase tracking-wider text-white active:opacity-80"
              onClick={() => open({ kind: "all" })}
            >
              <Trash2 size={16} /> Clear everything
            </button>
            <button className="admin-secondary-button justify-center" disabled={saving !== null} onClick={() => void download(null, "all branches")}>
              <Download size={15} /> {saving === "all branches" ? "Making…" : "Download Excel first"}
            </button>
          </div>
        </section>
      </div>

      {/* ── The two questions: PIN first, then "are you sure" ── */}
      {target && (
        <div className="fixed inset-0 z-[95] flex items-center justify-center bg-black/80 p-5 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={`Clear ${targetName}`}>
          <div className="w-full max-w-md rounded-xl border-2 border-[#C62828] bg-[var(--surface)] p-6 animate-slide-up">
            {step === "pin" && (
              <>
                <div className="font-display text-2xl font-800 uppercase tracking-wider text-[#F0605D]">Enter your admin PIN</div>
                <p className="mt-2 text-sm text-[var(--text-secondary)]">
                  To clear <strong>{targetName}</strong>, type your 6-digit admin PIN.
                </p>
                <input
                  ref={pinBox}
                  type="password"
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={6}
                  aria-label="Admin PIN"
                  className="admin-input mt-4 h-14 w-full text-center text-2xl tracking-[0.5em]"
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  onKeyDown={(e) => e.key === "Enter" && pin.length === 6 && !pinBusy && void checkPin()}
                />
                {error && <div role="alert" className="mt-3 text-sm text-[#E06060]">{error}</div>}
                <div className="mt-5 flex gap-3">
                  <button className="admin-secondary-button flex-1 justify-center" onClick={close}>
                    Cancel
                  </button>
                  <button className="admin-primary-button flex-1 justify-center" disabled={pin.length !== 6 || pinBusy} onClick={() => void checkPin()}>
                    {pinBusy ? "Checking…" : "Continue"}
                  </button>
                </div>
              </>
            )}

            {step === "confirm" && (
              <>
                <div className="font-display text-2xl font-800 uppercase tracking-wider text-[#F0605D]">Are you absolutely sure?</div>
                <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                  {target.kind === "all" ? (
                    <>You are about to permanently delete <strong>every branch's bills, money and customers</strong>. This cannot be undone.</>
                  ) : (
                    <>You are about to permanently delete <strong>all the bills, expenses and money of {target.name}</strong>. Customers keep their name and number. This cannot be undone, and no other branch is touched.</>
                  )}
                </p>
                {target.kind === "all" && (
                  <div className="mt-4">
                    <Field label={`Type ${PHRASE} to continue`}>
                      <input className="admin-input w-full" autoComplete="off" value={phrase} onChange={(e) => setPhrase(e.target.value)} aria-label="Type the words to confirm" />
                    </Field>
                  </div>
                )}
                <div className="mt-5 flex gap-3">
                  <button className="admin-secondary-button flex-1 justify-center" onClick={close}>
                    No, keep my data
                  </button>
                  <button
                    className="inline-flex h-12 flex-1 items-center justify-center rounded-xl bg-[#C62828] px-4 font-display text-sm font-700 uppercase tracking-wider text-white disabled:opacity-40"
                    disabled={!confirmReady}
                    onClick={() => void run()}
                  >
                    {seconds > 0 ? `Yes, clear it (${seconds})` : "Yes, clear it"}
                  </button>
                </div>
                <div className="mt-3 text-center text-[11px] text-[var(--text-muted)]">
                  {seconds > 0 ? "Take a moment to read this. The red button wakes up in a few seconds." : target.kind === "all" && !confirmReady ? `Type ${PHRASE} above to enable the button.` : " "}
                </div>
              </>
            )}

            {step === "working" && (
              <div className="py-6 text-center">
                <div className="mx-auto mb-4 h-8 w-8 animate-spin rounded-full border-2 border-[var(--text-muted)] border-t-transparent" />
                <div className="font-display text-xl font-700 uppercase tracking-wider">Clearing…</div>
                <p className="mt-1 text-xs text-[var(--text-muted)]">Please keep this page open.</p>
              </div>
            )}

            {step === "done" && result && (
              <>
                <div className="font-display text-2xl font-800 uppercase tracking-wider text-[#4CAF86]">Done</div>
                <p className="mt-2 text-sm text-[var(--text-secondary)]">{result.message}</p>
                <div className="mt-4 rounded-lg border border-[var(--border-subtle)] p-4">
                  <Removal counts={result.deleted} all={target.kind === "all"} />
                  {target.kind === "branch" && result.deleted.customersReset > 0 && (
                    <div className="mt-2 text-xs text-[var(--text-muted)]">{result.deleted.customersReset} customers kept their name and number, with visits set back.</div>
                  )}
                </div>
                <button className="admin-primary-button mt-5 w-full justify-center" onClick={close}>
                  OK
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </AdminPage>
  )
}
