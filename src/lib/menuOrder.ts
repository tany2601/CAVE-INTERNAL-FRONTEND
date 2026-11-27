/**
 * Services are always listed Hair, Beard, Skin, Combo, then anything else. A service's category is the one saved
 * with it, or (for older services added without one) a guess from its name. Same rule as the server.
 */
export const CATEGORY_ORDER = ["Hair", "Beard", "Skin", "Combo"]

export function inferCategory(name: string): string | null {
  const n = name.toLowerCase()
  if (/\(|combo|package|\bthe \w+/.test(n)) return "Combo"
  if (/beard|moustache|mustache|shave/.test(n)) return "Beard"
  if (/facial|clean-?up|de-?tan|skin|bleach|wax|scrub|face/.test(n)) return "Skin"
  if (/hair|head|colour|color|spa|massage|straighten|smooth|perm|styl/.test(n)) return "Hair"
  return null
}

/** Hair / Beard / Skin / Combo (any capitalisation), the custom name it has, or "Other". */
export function categoryOf(name: string, category: string | null | undefined): string {
  const c = (category ?? "").trim() || inferCategory(name) || ""
  return CATEGORY_ORDER.find((x) => x.toLowerCase() === c.toLowerCase()) ?? (c || "Other")
}

const rank = (category: string) => {
  const i = CATEGORY_ORDER.indexOf(category)
  return i >= 0 ? i : CATEGORY_ORDER.length + (category === "Other" ? 1 : 0)
}

/** Puts services in menu order. Services in the same category keep the order they came in. */
export function sortByCategory<T extends { name: string; category: string | null }>(rows: T[]): T[] {
  return rows
    .map((row, i) => ({ row, i, r: rank(categoryOf(row.name, row.category)) }))
    .sort((a, b) => a.r - b.r || a.i - b.i)
    .map((x) => x.row)
}

/**
 * Billing order, worked out from the service names alone, so every branch (and every branch added later) lists the
 * same menu the same way: hair services, beard services, de-tan, clean-up, everything else, then the combos.
 * Services that fall in the same place keep the order they came in.
 */
const BILLING_ORDER: RegExp[] = [
  // Hair
  /hair\s*-?cut/,
  /hair\s*-?colou?r/,
  /hair\s*-?spa/,
  // Beard
  /beard\s*(trim|shape)|trim.*beard/,
  /beard\s*colou?r/,
  /beard\s*spa/,
  // De-tan, then clean-up
  /de-?\s?tan/,
  /clean-?\s?up/,
  // After clean-up
  /smooth/,
  /perm/,
  /head\s*massage/,
  /straighten/,
]
const OTHER = BILLING_ORDER.length
const COMBOS = OTHER + 1
const BEARD_ANY = /beard|moustache|mustache|shave/
const HAIR_ANY = /hair|head|colou?r|styl/

/** A bundle sold under its own name ("The Essential", "… Combo", "… Package", "(…)"). */
const COMBO_NAME = /\bcombo\b|package|\(|^the\s/i

function billingRank(name: string, category: string | null | undefined): number {
  const n = name.toLowerCase().trim()
  if (COMBO_NAME.test(n)) return COMBOS
  const at = BILLING_ORDER.findIndex((re) => re.test(n))
  if (at >= 0) return at
  // Not one of the named services: a saved Combo goes last; any other hair or beard service stays with its group.
  if (categoryOf(name, category) === "Combo") return COMBOS
  if (BEARD_ANY.test(n)) return 7.5
  if (HAIR_ANY.test(n)) return 4.5
  return OTHER
}

export function sortForBilling<T extends { name: string; category: string | null }>(rows: T[]): T[] {
  return rows
    .map((row, i) => ({ row, i, r: billingRank(row.name, row.category) }))
    .sort((a, b) => a.r - b.r || a.i - b.i)
    .map((x) => x.row)
}
