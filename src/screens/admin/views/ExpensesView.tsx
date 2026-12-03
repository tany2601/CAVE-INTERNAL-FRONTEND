import { useState } from "react"
import { ReceiptLink, ReceiptPicker } from "../../../components/ui"
import { round2, sumMoney } from "../../../lib/money"
import {
  ArrowRight,
  Pencil,
  Plus,
  Trash2,
  Save,
  SlidersHorizontal,
} from "lucide-react"
import { adminApi } from "../../../lib/api"
import { useAsyncData } from "../../../hooks/useAsyncData"
import type { ApiTransaction, SummaryPeriod } from "../../../types/api"
import { formatMoney } from "../adminTypes"
import type { DateRange } from "../components"
import { AdminModal, AsyncNotice, DateRangePicker, PageHeading, PeriodTabs, AdminSelect, Field, StatusBadge, ViewMoreButton } from "../components"
import { useAdminActions } from "../hooks/useAdminActions"
import type { Period } from "../types"

const PERIOD_MAP: Record<Period, SummaryPeriod> = {
  Today: "TODAY",
  "This Week": "THIS_WEEK",
  "This Month": "THIS_MONTH",
  Custom: "CUSTOM",
}

const EXPENSE_TYPES = ["General expense", "Advance", "Utilities", "Supplies"]

/** Start of the period in the browser's (branch) local time, as an ISO string. */
const periodStartISO = (period: Period, range: DateRange): string | undefined => {
  if (period === "Custom") return range.from ? `${range.from}T00:00:00+05:30` : undefined
  const now = new Date()
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  if (period === "Today") return start.toISOString()
  if (period === "This Week") {
    start.setDate(start.getDate() - ((start.getDay() + 6) % 7))
    return start.toISOString()
  }
  if (period === "This Month") {
    start.setDate(1)
    return start.toISOString()
  }
  return undefined
}

/** End of a custom range (inclusive of the last day); other periods run up to now. */
const periodEndISO = (period: Period, range: DateRange): string | undefined =>
  period === "Custom" && range.to ? `${range.to}T23:59:59.999+05:30` : undefined

export const ExpensesView = () => {
  const actions = useAdminActions()
  const [showAdd, setShowAdd] = useState(false)
  const [period, setPeriod] = useState<Period>("This Month")
  const [range, setRange] = useState<DateRange>({})
  const customReady = period !== "Custom" || (!!range.from && !!range.to)
  const [branchFilter, setBranchFilter] = useState("All Branches")
  const [description, setDescription] = useState("")
  const [amount, setAmount] = useState("")
  const [branch, setBranch] = useState("")
  const [expenseType, setExpenseType] = useState(EXPENSE_TYPES[0])
  const [employee, setEmployee] = useState("")
  const [receipt, setReceipt] = useState<string | null>(null)
  const [editReceipt, setEditReceipt] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [mode, setMode] = useState("Cash")
  const [limit, setLimit] = useState(5)

  const lookups = useAsyncData(async () => {
    const [branches, staff] = await Promise.all([
      adminApi.listBranches(),
      adminApi.listStaff({ isActive: true }),
    ])
    return { branches, staff }
  })
  const branches = lookups.data?.branches ?? []
  const filterBranchId = branches.find((b) => b.name === branchFilter)?.id

  const ledgerState = useAsyncData(async () => {
    if (!customReady) return undefined
    const [transactions, revenue] = await Promise.all([
      adminApi.listTransactions({
        branchId: filterBranchId,
        startDate: periodStartISO(period, range),
        endDate: periodEndISO(period, range),
      }),
      adminApi.getRevenueSummary({
        branchId: filterBranchId,
        period: PERIOD_MAP[period],
        ...(period === "Custom" ? { from: range.from, to: range.to } : {}),
      }),
    ])
    return { transactions, revenue }
  }, [filterBranchId, period, range.from, range.to])

  const ledger: ApiTransaction[] = ledgerState.data?.transactions ?? []
  const moneyIn = ledgerState.data?.revenue.collected ?? 0
  const total = sumMoney(ledger.map((item) => item.amount))
  const cashOut = sumMoney(ledger.filter((t) => t.paymentMode === "CASH").map((t) => t.amount))
  const gpayOut = round2(total - cashOut)
  // Commission and tips handed to staff leave the till as well; they sit outside the expense list.
  const payouts = round2(
    (ledgerState.data?.revenue.commissionPaid ?? 0) + (ledgerState.data?.revenue.tipWithdrawals ?? 0),
  )
  const moneyOut = round2(total + payouts)

  const activeBranches = branches.filter((b) => b.isActive)
  const addBranch = activeBranches.find((b) => b.name === branch) ?? activeBranches[0]
  const branchStaff = (lookups.data?.staff ?? []).filter((s) => s.branchId === addBranch?.id)
  const isAdvance = expenseType === "Advance"
  const advanceEmployee = branchStaff.find((s) => s.name === employee) ?? branchStaff[0]
  const canSave =
    !!description.trim() && !!amount && Number(amount) > 0 && !!addBranch && (!isAdvance || !!advanceEmployee)

  const [editing, setEditing] = useState<ApiTransaction | null>(null)
  const [editDescription, setEditDescription] = useState("")
  const [editAmount, setEditAmount] = useState("")
  const [editMode, setEditMode] = useState("Cash")

  const startEdit = (item: ApiTransaction) => {
    setEditing(item)
    setEditDescription(item.description)
    setEditAmount(String(item.amount))
    setEditMode(item.paymentMode === "GPAY" ? "GPay" : "Cash")
    setEditReceipt(item.receiptUrl ?? null)
  }
  const editAmountValue = Number(editAmount)
  const canSaveEdit =
    !!editDescription.trim() && editAmountValue > 0 && Math.round(editAmountValue * 100) / 100 === editAmountValue

  const saveEdit = async () => {
    if (!editing) return
    await adminApi.updateTransaction(editing.id, {
      description: editDescription.trim(),
      amount: editAmountValue,
      paymentMode: editMode === "GPay" ? "GPAY" : "CASH",
      receiptUrl: editReceipt,
    })
    setEditing(null)
    await ledgerState.reload()
  }

  const saveExpense = async () => {
    if (!addBranch) return
    const category = expenseType === "Utilities" || expenseType === "Supplies" ? expenseType : null
    await adminApi.createTransaction({
      branchId: addBranch.id,
      type: isAdvance ? "EMPLOYEE_ADVANCE" : "GENERAL_EXPENSE",
      description: category ? `${category}: ${description.trim()}` : description.trim(),
      amount: Number(amount),
      paymentMode: mode === "GPay" ? "GPAY" : "CASH",
      ...(isAdvance && advanceEmployee ? { employeeId: advanceEmployee.id } : {}),
      ...(receipt ? { receiptUrl: receipt } : {}),
    })
    setDescription("")
    setAmount("")
    setReceipt(null)
    setShowAdd(false)
    await ledgerState.reload()
  }

  return (
    <div className="expense-page admin-photo-page min-h-full">
      <div className="max-w-[1450px] mx-auto px-4 sm:px-6 lg:px-8 py-7">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
          <PageHeading
            eyebrow="Expenses and cash flow"
            title="Expense dashboard"
            description="Money received from sessions against money spent, with every expense listed."
          />
          <button
            className="admin-primary-button"
            disabled={!lookups.data}
            onClick={() => {
              setBranch(activeBranches[0]?.name ?? "")
              setShowAdd(true)
            }}
          >
            <Plus size={15} /> Add expense
          </button>
        </div>

        <section className="expense-balance-strip mt-7">
          <div>
            <span className="admin-kicker">Money in</span>
            <strong className="text-[#4CAF86]">{formatMoney(moneyIn)}</strong>
            <small>Collected from customers, tips included</small>
          </div>
          <div className="expense-flow-line">
            <ArrowRight size={19} />
          </div>
          <div>
            <span className="admin-kicker">Money out</span>
            <strong className="text-[#E06060]">{formatMoney(moneyOut)}</strong>
            <small>
              Expenses + advances {formatMoney(total)}
              {payouts > 0 ? ` · staff payouts ${formatMoney(payouts)}` : ""}
            </small>
          </div>
          <div className="expense-flow-line">
            <ArrowRight size={19} />
          </div>
          <div>
            <span className="admin-kicker">Net position</span>
            <strong>{formatMoney(round2(moneyIn - moneyOut))}</strong>
            <small>Money in minus money out</small>
          </div>
        </section>

        <div className="flex flex-col sm:flex-row gap-3 mt-6">
          <AdminSelect
            value={branchFilter}
            onChange={(value) => {
              setBranchFilter(value)
              setLimit(5)
            }}
            options={["All Branches", ...branches.map((b) => b.name)]}
          />
          <PeriodTabs
            value={period}
            onChange={(value) => {
              setPeriod(value)
              setLimit(5)
            }}
            options={["Today", "This Week", "This Month", "Custom"]}
          />
          {period === "Custom" && (
            <DateRangePicker value={range} onChange={setRange} autoOpen={!range.from} />
          )}
        </div>
        {period === "Custom" && !customReady && (
          <div className="mt-4 rounded-xl border border-dashed border-[var(--border)] px-5 py-8 text-center text-xs text-[var(--text-muted)]">
            Choose a start and end date to see expenses for that range.
          </div>
        )}

        <AsyncNotice
          loading={ledgerState.loading && !ledgerState.data}
          error={ledgerState.error || lookups.error}
          onRetry={() => {
            void lookups.reload()
            void ledgerState.reload()
          }}
        />

        <div className="grid lg:grid-cols-[1fr_20rem] gap-4 mt-5">
          <section className="expense-ledger">
            <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
              <div>
                <div className="admin-kicker">Outgoing ledger</div>
                <div className="text-xs text-[var(--text-muted)] mt-1">
                  {ledger.length} verified transactions
                </div>
              </div>
              <SlidersHorizontal size={17} className="text-[var(--text-muted)]" />
            </div>
            {ledger.slice(0, limit).map((item) => {
              const date = new Date(item.createdAt)
              return (
                <article key={item.id} className="expense-ledger-row">
                  <div className="expense-date">
                    <span>{String(date.getDate()).padStart(2, "0")}</span>
                    <small>{date.toLocaleDateString("en-IN", { month: "short" })}</small>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-600">{item.description}</div>
                    <div className="flex items-center gap-2 mt-1.5">
                      <StatusBadge
                        label={item.type === "EMPLOYEE_ADVANCE" ? "Advance" : "Expense"}
                        tone="info"
                      />
                      <span className="text-[10px] text-[var(--text-muted)]">
                        {item.branch?.name}
                        {item.employee ? ` · ${item.employee.name}` : ""} ·{" "}
                        {item.paymentMode === "GPAY" ? "GPay" : "Cash"}
                      </span>
                      <ReceiptLink url={item.receiptUrl} />
                    </div>
                  </div>
                  <div className="expense-actions">
                    <div className="font-display font-800 text-xl text-[#E06060]">
                      -{formatMoney(item.amount)}
                    </div>
                    <button
                      type="button"
                      aria-label={`Edit ${item.description}`}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--border)] text-[var(--text-secondary)] hover:text-[var(--text)]"
                      onClick={() => startEdit(item)}
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${item.description}`}
                      className="admin-danger-icon shrink-0"
                      onClick={() =>
                        actions.request({
                          title: `Delete this ${item.type === "EMPLOYEE_ADVANCE" ? "advance" : "expense"}?`,
                          message: `“${item.description}” (${formatMoney(item.amount)}, ${item.paymentMode === "GPAY" ? "GPay" : "Cash"}${
                            item.branch ? `, ${item.branch.name}` : ""
                          }) will be removed from the books. This cannot be undone. A record of the deletion is kept.`,
                          confirmLabel: "Delete",
                          action: async () => {
                            await adminApi.deleteTransaction(item.id)
                            await ledgerState.reload()
                          },
                          successMessage: "Deleted",
                        })
                      }
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </article>
              )
            })}
            {ledgerState.data && ledger.length === 0 && (
              <div className="px-5 py-8 text-center text-xs text-[var(--text-muted)]">
                No expenses recorded for this period.
              </div>
            )}
            {ledger.length > limit && (
              <ViewMoreButton onClick={() => setLimit((value) => value + 5)} />
            )}
          </section>

          <aside className="expense-receipt">
            <div className="admin-kicker">Period receipt</div>
            <div className="font-display font-800 text-4xl mt-5">{formatMoney(total)}</div>
            <div className="text-xs text-[var(--text-muted)] mt-1">Total money out</div>
            <div className="border-t border-dashed border-[var(--border)] my-6" />
            <div className="flex justify-between text-xs">
              <span>Cash out</span>
              <strong>{formatMoney(cashOut)}</strong>
            </div>
            <div className="flex justify-between text-xs mt-3">
              <span>GPay out</span>
              <strong>{formatMoney(gpayOut)}</strong>
            </div>
            <div className="border-t border-[var(--border)] my-5" />
            <div className="flex justify-between">
              <span className="font-600">Net total</span>
              <strong>{formatMoney(total)}</strong>
            </div>
          </aside>
        </div>
      </div>

      {showAdd && (
        <AdminModal title="Add branch expense" onClose={() => setShowAdd(false)}>
          <div className="grid sm:grid-cols-2 gap-3">
            <Field label="Branch">
              <AdminSelect
                value={addBranch?.name ?? ""}
                onChange={(value) => {
                  setBranch(value)
                  setEmployee("")
                }}
                options={activeBranches.map((b) => b.name)}
                full
              />
            </Field>
            <Field label="Expense type">
              <AdminSelect
                value={expenseType}
                onChange={setExpenseType}
                options={EXPENSE_TYPES}
                full
              />
            </Field>
            {isAdvance && (
              <div className="sm:col-span-2">
                <Field label="Employee">
                  <AdminSelect
                    value={advanceEmployee?.name ?? ""}
                    onChange={setEmployee}
                    options={branchStaff.map((s) => s.name)}
                    full
                  />
                </Field>
              </div>
            )}
            <div className="sm:col-span-2">
              <Field label="Description / reason">
                <input
                  className="admin-input w-full"
                  placeholder="e.g. Product restock, AC repair"
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                />
              </Field>
            </div>
            <Field label="Amount">
              <input
                className="admin-input w-full"
                inputMode="numeric"
                placeholder="₹0"
                value={amount}
                onChange={(event) =>
                  setAmount(event.target.value.replace(/\D/g, ""))
                }
              />
            </Field>
            <Field label="Payment mode">
              <AdminSelect
                value={mode}
                onChange={setMode}
                options={["Cash", "GPay"]}
                full
              />
            </Field>
            <div className="sm:col-span-2">
              <div className="flex flex-col gap-1.5">
                <span className="text-[9px] tracking-wider uppercase text-[var(--text-muted)]">Bill picture</span>
                <ReceiptPicker value={receipt} onChange={setReceipt} upload={(f) => adminApi.uploadImage(f, "receipts")} onBusy={setUploading} />
              </div>
            </div>
          </div>
          <button
            className="admin-primary-button w-full mt-5"
            disabled={!canSave || uploading}
            onClick={() =>
              actions.request({
                title: "Save this expense?",
                message: `${formatMoney(
                  Number(amount),
                )} for “${description}” will be recorded under ${addBranch?.name}.`,
                confirmLabel: "Save expense",
                action: saveExpense,
                successMessage: "Expense saved successfully",
              })
            }
          >
            <Save size={15} /> Save expense
          </button>
        </AdminModal>
      )}
      {editing && (
        <AdminModal title="Edit expense" onClose={() => setEditing(null)}>
          <div className="text-xs text-[var(--text-muted)] mb-3">
            {editing.branch?.name}
            {editing.employee ? ` · advance for ${editing.employee.name}` : ""}. The branch, type and employee stay as
            recorded.
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <Field label="Description / reason">
                <input
                  className="admin-input w-full"
                  value={editDescription}
                  onChange={(event) => setEditDescription(event.target.value)}
                />
              </Field>
            </div>
            <Field label="Amount">
              <input
                className="admin-input w-full"
                inputMode="decimal"
                value={editAmount}
                onChange={(event) => setEditAmount(event.target.value.replace(/[^\d.]/g, ""))}
              />
            </Field>
            <Field label="Payment mode">
              <AdminSelect value={editMode} onChange={setEditMode} options={["Cash", "GPay"]} full />
            </Field>
            <div className="sm:col-span-2">
              <div className="flex flex-col gap-1.5">
                <span className="text-[9px] tracking-wider uppercase text-[var(--text-muted)]">Bill picture</span>
                <ReceiptPicker value={editReceipt} onChange={setEditReceipt} upload={(f) => adminApi.uploadImage(f, "receipts")} onBusy={setUploading} />
              </div>
            </div>
          </div>
          <button
            className="admin-primary-button w-full mt-5"
            disabled={!canSaveEdit || uploading}
            onClick={() =>
              actions.request({
                title: "Save these changes?",
                message: `This expense will become ${formatMoney(editAmountValue)} for “${editDescription.trim()}”.`,
                confirmLabel: "Save changes",
                action: saveEdit,
                successMessage: "Expense updated",
              })
            }
          >
            <Save size={15} /> Save changes
          </button>
        </AdminModal>
      )}
      {actions.feedback}
    </div>
  )
}
