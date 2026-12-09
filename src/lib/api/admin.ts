import type { GstConfig, GstMode } from "../gst"
import { request, requestBlob } from "./http"
import type {
  ApiProduct,
  ApiProductSummary,
  RolePinValues,
  AdminChecklistTask,
  AdminProfile,
  BranchSummaryReport,
  CommissionReport,
  CustomersReport,
  EmployeeRow,
  MonthlyReport,
  OverviewReport,
  ReportPeriod,
  RetentionReport,
  SessionsReport,
  ApiBranch,
  ApiBranchPricing,
  ApiCommissionModel,
  ApiPaymentMode,
  ApiRoleRef,
  ApiService,
  ApiStaff,
  ApiStaffSlab,
  ApiTransaction,
  ApiTransactionType,
  Paginated,
  SummaryPeriod,
  BranchDiscountConfig,
} from "../../types/api"

const MAX = 100 // backend page-size ceiling

// ── Branches ─────────────────────────────────────────────────────────
/** Oldest first, so the first branch created is #1, the next #2, and so on. */
export const listBranches = (query: { search?: string; isActive?: boolean } = {}) =>
  request<Paginated<ApiBranch>>("GET", "/admin/branches", {
    query: { limit: MAX, ...query },
  }).then((r) =>
    [...r.data].sort(
      (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
    ),
  )

export interface BranchInput {
  name: string
  code: string
  address?: string
  city?: string
  state?: string
  phone?: string
  /** The branch's Google review link; null clears it on an edit. */
  reviewUrl?: string | null
  imageUrl?: string
  monthlyTarget?: number
  managerId?: string | null
  /** 4-digit login PINs, saved together with the branch (all or nothing). */
  managerPin?: string
  stylistPin?: string
}

export const createBranch = (body: BranchInput) =>
  request<{ branch?: ApiBranch } & Partial<ApiBranch>>("POST", "/admin/branches", {
    body,
  }).then((r) => (r.branch ?? r) as ApiBranch)

export const updateBranch = (id: string, body: Partial<BranchInput>) => request("PATCH", `/admin/branches/${id}`, { body })

export const setBranchStatus = (id: string, isActive: boolean) =>
  request("PATCH", `/admin/branches/${id}/status`, { body: { isActive } })

/** Permanently removes a branch that has never traded (the server refuses otherwise). */
export const deleteBranch = (id: string) => request<unknown>("DELETE", `/admin/branches/${id}`)

export const setBranchRolePin = (branchId: string, role: "MANAGER" | "STYLIST", pin: string) =>
  request("PUT", `/admin/branches/${branchId}/role-pins/${role}`, { body: { pin } })

/** Current PINs (null where only the hash is stored, i.e. never re-set since PINs became viewable). */
export const getBranchRolePinValues = (branchId: string) =>
  request<RolePinValues>("GET", `/admin/branches/${branchId}/role-pins/values`)

export const getAdminPin = () =>
  request<{ pin: string | null }>("GET", "/admin/auth/pin").then((r) => r.pin)

export const getBranchRolePins = (branchId: string) =>
  request<{ branchId: string; roles: { role: string; isConfigured: boolean }[] }>(
    "GET",
    `/admin/branches/${branchId}/role-pins`,
  )

// ── Roles & staff ────────────────────────────────────────────────────
export const listRoles = () =>
  request<{ data: ApiRoleRef[] }>("GET", "/admin/roles").then((r) => r.data)

export interface StaffInput {
  name: string
  roleId: string
  branchId: string
  // On an edit, null clears the value (the server treats a missing field as "leave it as it is").
  monthlySalary?: number | null
  phone?: string | null
  photoUrl?: string
  dailyRevenueTarget?: number | null
  monthlyRevenueTarget?: number | null
  /** null (or left out) means no commission. */
  commissionModel?: ApiCommissionModel | null
  flatCommissionPercentage?: number
  dailyTargetAmount?: number
  commissionSlabs?: ApiStaffSlab[]
}

export const listStaff = (query: { branchId?: string; isActive?: boolean; search?: string } = {}) =>
  request<Paginated<ApiStaff>>("GET", "/admin/staff", {
    query: { limit: MAX, ...query },
  }).then((r) => r.data)

export const createStaff = (body: StaffInput) =>
  request<unknown>("POST", "/admin/staff", { body })

export const updateStaff = (id: string, body: Partial<StaffInput>) =>
  request<unknown>("PATCH", `/admin/staff/${id}`, { body })

export const setStaffStatus = (id: string, isActive: boolean) =>
  request<unknown>("PATCH", `/admin/staff/${id}/status`, { body: { isActive } })

/** Permanently removes a staff member with no history (the server refuses otherwise). */
export const deleteStaff = (id: string) => request<unknown>("DELETE", `/admin/staff/${id}`)

// ── Services & per-branch menu pricing ───────────────────────────────
export const listServices = () =>
  request<Paginated<ApiService>>("GET", "/admin/services", {
    query: { limit: MAX },
  }).then((r) => r.data)

export const createService = (body: { name: string; category?: string }) =>
  request<{ service?: ApiService } & Partial<ApiService>>("POST", "/admin/services", {
    body,
  }).then((r) => (r.service ?? r) as ApiService)

export const updateService = (id: string, body: { name?: string; category?: string }) =>
  request<unknown>("PATCH", `/admin/services/${id}`, { body })

export const listBranchPricing = (branchId: string) =>
  request<Paginated<ApiBranchPricing>>(
    "GET",
    `/admin/branches/${branchId}/menu-pricing`,
    { query: { limit: MAX } },
  ).then((r) => r.data)

export const createBranchPricing = (branchId: string, body: { serviceId: string; price: number }) =>
  request<unknown>("POST", `/admin/branches/${branchId}/menu-pricing`, { body })

export const updateBranchPricing = (
  branchId: string,
  pricingId: string,
  body: { price?: number; isActive?: boolean },
) => request<unknown>("PATCH", `/admin/branches/${branchId}/menu-pricing/${pricingId}`, { body })

export const deleteBranchPricing = (branchId: string, pricingId: string) =>
  request<unknown>("DELETE", `/admin/branches/${branchId}/menu-pricing/${pricingId}`)

// ── Transactions (expenses / advances) ───────────────────────────────
export const listTransactions = (
  query: {
    branchId?: string
    type?: ApiTransactionType
    startDate?: string
    endDate?: string
  } = {},
) =>
  request<Paginated<ApiTransaction>>("GET", "/admin/transactions", {
    query: { limit: MAX, ...query },
  }).then((r) => r.data)

export const getTransactionsSummary = (query: { branchId?: string; period?: SummaryPeriod } = {}) =>
  request<Record<string, unknown>>("GET", "/admin/transactions/summary", { query })

export const createTransaction = (body: {
  branchId: string
  type: ApiTransactionType
  description: string
  amount: number
  paymentMode: ApiPaymentMode
  employeeId?: string
  receiptUrl?: string
}) => request<unknown>("POST", "/admin/transactions", { body })

export const deleteTransaction = (id: string) => request<{ message: string }>("DELETE", `/admin/transactions/${id}`)

export const updateTransaction = (
  id: string,
  body: { description?: string; amount?: number; paymentMode?: ApiPaymentMode; receiptUrl?: string | null },
) => request<unknown>("PATCH", `/admin/transactions/${id}`, { body })

// ── Admin account ────────────────────────────────────────────────────
export const changeAdminPin = (currentPin: string, newPin: string) =>
  request<{ message: string }>("PATCH", "/admin/auth/pin", {
    body: { currentPin, newPin },
  })

// ── Reports ──────────────────────────────────────────────────────────
export interface RevenueSummary {
  period: SummaryPeriod
  sessions: number
  collected: number
  tips: number
  revenue: number
  cashCollected: number
  gpayCollected: number
  /** Commission and tips handed to staff in the period. */
  commissionPaid: number
  tipWithdrawals: number
  byBranch: { branchId: string; name: string; collected: number; sessions: number }[]
}

export const getRevenueSummary = (
  query: { branchId?: string; period?: SummaryPeriod; from?: string; to?: string } = {},
) =>
  request<RevenueSummary>("GET", "/admin/reports/revenue", { query })

const reportQuery = (query: { branchId?: string; period?: ReportPeriod; from?: string; to?: string }) => query

export const getOverview = (
  query: { branchId?: string; period?: ReportPeriod; from?: string; to?: string } = {},
) =>
  request<OverviewReport>("GET", "/admin/reports/overview", { query: reportQuery(query) })

export const getBranchSummary = (
  branchId: string,
  period: ReportPeriod,
  range: { from?: string; to?: string } = {},
) =>
  request<BranchSummaryReport>("GET", `/admin/reports/branches/${branchId}/summary`, {
    query: { period, ...range },
  })

export const getSessionsReport = (query: {
  branchId?: string
  period?: ReportPeriod
  from?: string
  to?: string
  page?: number
  limit?: number
}) => request<SessionsReport>("GET", "/admin/reports/sessions", { query })

export const getCustomersReport = (query: {
  branchId?: string
  search?: string
  sort?: "SPEND" | "VISITS" | "RECENT"
  limit?: number
}) => request<CustomersReport>("GET", "/admin/reports/customers", { query: { limit: 500, ...query } })

/** A customer with two or more visits and the stylists they have had. */
export interface RepeatCustomer {
  customerId: string
  name: string
  phone: string
  visits: number
  branches: { branchId: string; branch: string; visits: number }[]
  topStylist: { stylistId: string; name: string; visits: number } | null
  stylists: { stylistId: string | null; name: string; visits: number }[]
  firstVisit: string
  lastVisit: string
}

export const getCustomerStylists = (query: { branchId?: string; sort?: "az" | "newest" | "oldest"; limit?: number }) =>
  request<{ total: number; data: RepeatCustomer[] }>("GET", "/admin/reports/customer-stylists", { query })

export const getRetentionReport = (query: { branchId?: string } = {}) =>
  request<RetentionReport>("GET", "/admin/reports/retention", { query })

export const getEmployeesReport = (query: { branchId?: string; period?: ReportPeriod; from?: string; to?: string }) =>
  request<{ data: EmployeeRow[] }>("GET", "/admin/reports/employees", { query }).then(
    (r) => r.data,
  )

export const getCommissionReport = (query: { branchId?: string; period?: ReportPeriod }) =>
  request<CommissionReport>("GET", "/admin/reports/commission", { query })

export const getMonthlyReport = (query: { branchId?: string; year?: number; month?: number }) =>
  request<MonthlyReport>("GET", "/admin/reports/monthly", { query })

// ── Salary payments ──────────────────────────────────────────────────
export const createSalaryPayment = (body: {
  userId: string
  amount: number
  via: "CASH" | "GPAY" | "BANK_TRANSFER"
  note?: string
}) => request<unknown>("POST", "/admin/salary-payments", { body })

// ── Payroll (month by month) ─────────────────────────────────────────
export interface PayrollRow {
  id: string
  name: string
  branchId: string | null
  branch: string
  role: string
  photoUrl: string | null
  /** This person's branch pays commission at month end, with the salary. */
  commissionAtMonthEnd: boolean
  customers: number
  minutesWorked: number
  time: string
  /** Sales without tips and GST: what commission is worked on. */
  sales: number
  salary: number
  advances: number
  salaryPaid: number
  commissionEarned: number
  commissionPaid: number
  commissionDue: number
  tipsEarned: number
  tipsPaid: number
  tipsBalance: number
  toPayWithoutCommission: number
  toPayWithCommission: number
}

export interface Payroll {
  month: string
  monthLabel: string
  firstDay: string
  lastDay: string
  /** Commission for this month can be paid (the month is over). */
  commissionPayable: boolean
  /** True when any branch shown pays commission at month end. */
  commissionAtMonthEnd: boolean
  rows: PayrollRow[]
  totals: Omit<PayrollRow, "id" | "name" | "branchId" | "branch" | "role" | "photoUrl" | "commissionAtMonthEnd">
}

export const getPayroll = (query: { month?: string; branchId?: string }) => request<Payroll>("GET", "/admin/payroll", { query })

export const payMonth = (body: {
  userId: string
  month: string
  salaryAmount?: number
  commissionAmount?: number
  via: "CASH" | "GPAY" | "BANK_TRANSFER"
  note?: string
}) => request<{ employee: string; month: string; via: string; salary: number; commission: number; total: number }>("POST", "/admin/payroll/pay", { body })

export interface PayrollBranchSetting {
  id: string
  name: string
  commissionAtMonthEnd: boolean
}

/** How each branch pays commission: on the spot, or at month end with the salary. */
export const getPayrollSettings = () => request<{ branches: PayrollBranchSetting[] }>("GET", "/admin/payroll/settings")
export const savePayrollSettings = (branchId: string, commissionAtMonthEnd: boolean) =>
  request<{ branches: PayrollBranchSetting[] }>("PUT", "/admin/payroll/settings", { body: { branchId, commissionAtMonthEnd } })

// ── Checklist template ───────────────────────────────────────────────
export const listChecklist = () =>
  request<{ data: AdminChecklistTask[] }>("GET", "/admin/checklist").then((r) => r.data)

export const createChecklistTask = (task: string, description?: string) =>
  request<AdminChecklistTask>("POST", "/admin/checklist", { body: { task, description } })

export const updateChecklistTask = (id: string, body: { task?: string; description?: string }) =>
  request<AdminChecklistTask>("PATCH", `/admin/checklist/${id}`, { body })

export const deleteChecklistTask = (id: string) =>
  request<unknown>("DELETE", `/admin/checklist/${id}`)

// ── Profile & uploads ────────────────────────────────────────────────
export const getAdminProfile = () => request<AdminProfile>("GET", "/admin/auth/me")

/** Uploads a staff / branch photo to Supabase Storage and returns its public URL. */
export const uploadImage = (file: File, folder: "staff" | "branches" | "products" | "offers" | "receipts") => {
  const form = new FormData()
  form.append("file", file)
  return request<{ url: string }>("POST", "/admin/uploads/image", {
    body: form,
    query: { folder },
  }).then((r) => r.url)
}

// ── WhatsApp ─────────────────────────────────────────────────────────
export type WhatsappMode = "off" | "api" | "manual"

/** When the scheduled reports go out (Indian time). */
export interface ReportTimes {
  /** "HH:MM", 24-hour */
  dailyTime: string
  /** 0 = Sunday … 6 = Saturday */
  weeklyDay: number
  weeklyTime: string
  /** 1 to 28 */
  monthlyDay: number
  monthlyTime: string
}

/** How each scheduled report goes out: a text message, or the message with the Excel file. */
export interface ReportFormats {
  daily: "text" | "excel"
  weekly: "text" | "excel"
  monthly: "text" | "excel"
}

export interface WhatsappStatus {
  /** True once the server has its WhatsApp keys; nothing can be sent before that. */
  configured: boolean
  /** How bills are sent: not at all, automatically (Business API), or by hand from the staff app. */
  mode: WhatsappMode
  billFormat: "text" | "image"
  phones: string[]
  daily: boolean
  weekly: boolean
  monthly: boolean
  times: ReportTimes
  formats: ReportFormats
  /** Sending is paused (WhatsApp complained, or the token failed); null when running normally. */
  paused: { until: string; reason: string } | null
  pausedScope: "all" | "offers" | null
  /** The webhook is set up on the server, so delivery status and STOP replies work. */
  webhookReady: boolean
  suppressed: { optedOut: number; undeliverable: number }
  offerLimit: { perDay: number; sentToday: number; minDaysBetween: number }
  templates: { bill: string; report: string; billImage: string; offer: string; offerImage: string; reportFile: string }
}

export interface WhatsappMessageRow {
  id: string
  kind: "BILL" | "REPORT" | "TEST" | "OFFER"
  status: "PENDING" | "SENT" | "FAILED"
  to: string
  attempts: number
  error: string | null
  errorCode: number | null
  /** After WhatsApp accepted it: "delivered", "read" or "failed". */
  deliveryStatus: "delivered" | "read" | "failed" | null
  createdAt: string
  sentAt: string | null
}

export const getWhatsapp = () => request<WhatsappStatus>("GET", "/admin/whatsapp")

export const saveWhatsapp = (
  body: Pick<WhatsappStatus, "phones" | "daily" | "weekly" | "monthly" | "times" | "formats" | "mode" | "billFormat">,
) =>
  request<WhatsappStatus>("PUT", "/admin/whatsapp", { body })

/** Sends a report to the saved numbers now. `from`/`to` (YYYY-MM-DD) pick the period; today so far by default. */
export const testWhatsapp = (range: { from?: string; to?: string } = {}) =>
  request<{ queued: number }>("POST", "/admin/whatsapp/test", { body: range })

/** The Excel report for a period, to check it without sending anything. */
export const downloadWhatsappReport = (from: string, to: string) =>
  requestBlob(`/admin/whatsapp/report?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`)

export interface WhatsappOfferRow {
  id: string
  message: string
  imageUrl: string | null
  branches: string[]
  audience: number
  sent: number
  failed: number
  waiting: number
  createdAt: string
}

/** How many customers an offer to these branches (none = all) would reach. */
export interface WhatsappAudience {
  count: number
  /** Left out because they replied STOP or can't receive WhatsApp. */
  optedOut: number
  /** Left out because they already got an offer recently. */
  recentlyMessaged: number
}

export const whatsappAudience = (branchIds: string[]) =>
  request<WhatsappAudience>("GET", "/admin/whatsapp/offers/audience", {
    query: { branchIds: branchIds.join(",") },
  })

/** Start sending again after a pause, once the cause is fixed. */
export const resumeWhatsapp = () => request<{ resumed: boolean }>("POST", "/admin/whatsapp/resume", { body: {} })

export const sendWhatsappOffer = (body: { message: string; imageUrl?: string; branchIds: string[] }) =>
  request<{ offerId: string; audience: number; queued: number }>("POST", "/admin/whatsapp/offers", { body })

export const listWhatsappOffers = () =>
  request<{ data: WhatsappOfferRow[] }>("GET", "/admin/whatsapp/offers").then((r) => r.data)

export const retryFailedWhatsapp = () =>
  request<{ requeued: number }>("POST", "/admin/whatsapp/messages/retry", { body: {} })

export const listWhatsappMessages = () =>
  request<{ data: WhatsappMessageRow[] }>("GET", "/admin/whatsapp/messages").then((r) => r.data)

// ── Products ─────────────────────────────────────────────────────────
export interface ProductInput {
  name: string
  price: number
  description?: string
  category?: string
  imageUrl?: string
  isActive?: boolean
}

export type ProductPeriod = "TODAY" | "THIS_WEEK" | "THIS_MONTH" | "ALL_TIME"

/** Products with units sold / revenue for the period, plus the period's totals. */
export const listProducts = (period: ProductPeriod = "ALL_TIME") =>
  request<{ data: ApiProduct[]; summary: ApiProductSummary }>("GET", "/admin/products", {
    query: { period },
  })

export const createProduct = (body: ProductInput) =>
  request<ApiProduct>("POST", "/admin/products", { body })

export const updateProduct = (id: string, body: Partial<ProductInput>) =>
  request<ApiProduct>("PATCH", `/admin/products/${id}`, { body })

export const deleteProduct = (id: string) =>
  request<unknown>("DELETE", `/admin/products/${id}`)


// ── Baron, the admin's business assistant ─────────────────────────────────────

export interface AssistantContext {
  /** "all" for the whole business, or a branch id. */
  branch?: string
  period?: { from: string; to: string; name: string | null }
  awaiting?: "branch" | "period" | "dates"
  intent?: "report" | "insights" | "download"
}

export interface AssistantReply {
  text: string
  speech: string
  card?: {
    title: string
    stats: { label: string; value: string }[]
    insights: { tone: "good" | "warn" | "info"; text: string }[]
  }
  chips: string[]
  action?: { type: "download"; label: string; from: string; to: string; branchId: string | null }
  context: AssistantContext
}

export const assistantStatus = () => request<{ name: string; neuralVoice: boolean }>("GET", "/admin/assistant/status")

export const assistantChat = (message: string, context?: AssistantContext) =>
  request<AssistantReply>("POST", "/admin/assistant/chat", { body: { message, context } })

/** The answer as natural speech (MP3). Fails when no neural voice is set up; the app then uses the browser's voice. */
export const assistantSpeak = (text: string) => requestBlob("/admin/assistant/speak", { method: "POST", body: { text } })

/** The Excel report for one branch (or all, with no branchId) over any dates. */
export const downloadAssistantReport = (from: string, to: string, branchId: string | null) =>
  requestBlob(
    `/admin/assistant/report?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}${branchId ? `&branchId=${encodeURIComponent(branchId)}` : ""}`,
  )

// ── Accountant reports ───────────────────────────────────────────────

const branchQuery = (branchId: string | null) => (branchId ? `&branchId=${encodeURIComponent(branchId)}` : "")

/** Every bill of a branch (or all) over any dates, for the CA: bill and invoice numbers, GST and totals. */
export const downloadBillReport = (from: string, to: string, branchId: string | null) =>
  requestBlob(`/admin/reports/accountant/bills?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}${branchQuery(branchId)}`)

/** Expenses (with bill pictures), commission and tips over any dates, for one branch or all. */
export const downloadPaymentsReport = (from: string, to: string, branchId: string | null) =>
  requestBlob(`/admin/reports/accountant/payments?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}${branchQuery(branchId)}`)

/** The month-by-month summary (sales, GST, tips, expenses, payouts) from one month to another, "YYYY-MM". */
export const downloadMonthlySummary = (from: string, to: string, branchId: string | null) =>
  requestBlob(`/admin/reports/accountant/monthly?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}${branchQuery(branchId)}`)

// ── Clear database ───────────────────────────────────────────────────

/** What was (or would be) removed by a clear. */
export interface ResetCounts {
  bills: number
  openSessions: number
  revenue: number
  expenses: number
  payouts: number
  salaryPayments: number
  openingClosingBalances: number
  checklistTicks: number
  whatsappMessages: number
  customersReset: number
  customersDeleted: number
  offers: number
}

export interface ResetPreview {
  scope: string
  branchName: string | null
  nextInvoice: { prefix: string | null; issuedSoFar: number } | null
  counts: ResetCounts
}

export const databasePreview = (scope: string) =>
  request<ResetPreview>("GET", "/admin/database/preview", { query: { scope } })

/** Checks the admin PIN again; the ticket it returns lasts two minutes, for this one thing, and can be used once. */
export const databasePin = (pin: string, scope: string) =>
  request<{ ticket: string; expiresInSeconds: number }>("POST", "/admin/database/pin", { body: { pin, scope } })

export const databaseResetBranch = (ticket: string, branchId: string) =>
  request<{ message: string; deleted: ResetCounts }>("POST", "/admin/database/reset-branch", { body: { ticket, branchId } })

export const databaseResetAll = (ticket: string, phrase: string) =>
  request<{ message: string; deleted: ResetCounts }>("POST", "/admin/database/reset-all", { body: { ticket, phrase } })

// ── Discounts (per branch) ───────────────────────────────────────────

export interface BranchDiscountRow extends BranchDiscountConfig {
  branchId: string
  branchName: string
  isActive: boolean
}

export const getGst = () => request<GstConfig>("GET", "/admin/gst")

export const saveGst = (body: GstConfig) => request<GstConfig>("PUT", "/admin/gst", { body })

/** One branch's GST: its switch, its rates and which services include GST in their price. */
export interface BranchGstRow {
  branchId: string
  branchName: string
  isActive: boolean
  /** false while the branch follows the business defaults */
  customised: boolean
  enabled: boolean
  servicesRate: number
  productsRate: number
  productsInclusive: boolean
  /** How GST works for each service at this branch; a service that is missing is "+ GST". */
  serviceModes: Record<string, GstMode>
}

export const listBranchGst = () => request<{ data: BranchGstRow[] }>("GET", "/admin/gst/branches").then((r) => r.data)

export const saveBranchGst = (
  branchId: string,
  body: Omit<BranchGstRow, "branchId" | "branchName" | "isActive" | "customised">,
) => request<{ data: BranchGstRow }>("PUT", `/admin/gst/branches/${branchId}`, { body }).then((r) => r.data)

export const resetBranchGst = (branchId: string) =>
  request<{ data: BranchGstRow }>("DELETE", `/admin/gst/branches/${branchId}`).then((r) => r.data)

export const listDiscounts = () =>
  request<{ data: BranchDiscountRow[] }>("GET", "/admin/discounts").then((r) => r.data)

export const saveDiscount = (branchId: string, body: BranchDiscountConfig) =>
  request<unknown>("PUT", `/admin/discounts/${branchId}`, { body })
