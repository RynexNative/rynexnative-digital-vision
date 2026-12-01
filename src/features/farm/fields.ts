import type { FarmField, Values } from "./form"
import { CUSTOMER_KINDS, EXPENSE_CATEGORIES, NOTE_KINDS, PAYMENT_METHODS, ROUTES, today } from "./types"

const HEALTH_OPTIONS = { death: "Deaths", sickness: "Sickness", weighing: "Weighing", note: "Note" }
// Medicine and vaccines now have their own section (Medicine & vaccines); these stay for records made before it
const OLD_HEALTH_OPTIONS = { treatment: "Treatment", vaccination: "Vaccination" }
const RECEIVED = { cash: "Cash", mobile: "Mobile money", bank: "Bank" }

/** placeHouse: ask for the house (a new batch, or one whose birds are in no house yet); houseNames: the farm's houses, offered while typing */
export const batchFields = (isNew: boolean, canCost: boolean, houseNames: string[] = [], placeHouse = isNew): FarmField[] => [
  { name: "chicks_count", half: true, label: "Number of chicks", type: "number", required: true, step: "1", placeholder: "500" },
  { name: "started_on", half: true, label: "Arrived on", type: "date", required: true },
  { name: "breed", half: true, label: "Breed", type: "text", placeholder: "Broiler Ross 308, Kuroiler..." },
  ...(placeHouse
    ? [
        {
          name: "start_house",
          half: true,
          label: isNew ? "House (banda)" : "Its birds are in house",
          type: "text",
          placeholder: "Banda A",
          suggest: houseNames,
          hint: isNew ? "Choose or type a new one. Later you can split them over more houses." : undefined,
        } as FarmField,
      ]
    : []),
  { name: "supplier", more: true, label: "Bought from", type: "text", placeholder: "Hatchery or seller" },
  { name: "target_age_days", half: true, more: true, label: "Sell at age (days)", type: "number", step: "1", hint: "Broilers usually 35–42 days" },
  ...(isNew
    ? []
    : [{ name: "status", half: true, label: "Status", type: "select", options: { active: "Growing", selling: "Selling", closed: "Closed (all sold)" } } as FarmField]),
  ...(isNew && canCost
    ? [
        { name: "chick_cost", label: "What the chicks cost (TZS)", type: "number", hint: "Recorded as this batch's first cost", wide: true } as FarmField,
      ]
    : []),
  { name: "notes", more: true, label: "Notes", type: "textarea" },
]
export const batchDefaults = (): Values => ({ started_on: today(), target_age_days: 35 })

export const healthFields = (withBatch: boolean, editingKind?: string, house?: FarmField): FarmField[] => [
  ...(withBatch ? [{ name: "batch", label: "Batch", type: "batch", required: true, wide: true } as FarmField] : []),
  {
    name: "kind",
    half: true,
    label: "What happened",
    type: "select",
    options: editingKind && editingKind in OLD_HEALTH_OPTIONS ? { ...HEALTH_OPTIONS, ...OLD_HEALTH_OPTIONS } : HEALTH_OPTIONS,
    hint: editingKind ? undefined : "Medicine and vaccines: in Medicine & vaccines",
  },
  { name: "date", half: true, label: "Date", type: "date", required: true },
  ...(house ? [house] : []),
  {
    name: "count",
    label: "Number of birds",
    type: "number",
    step: "1",
    required: true,
    showIf: (v) => ["death", "sickness", "treatment", "vaccination"].includes(String(v.kind)),
    hint: "Dead, sick or treated",
  },
  { name: "disease", label: "Disease or cause", type: "text", placeholder: "Coccidiosis, Newcastle, cold, heat...", showIf: (v) => ["death", "sickness", "treatment"].includes(String(v.kind)) },
  { name: "medicine", label: "Medicine / vaccine and dose", type: "text", showIf: (v) => ["treatment", "vaccination"].includes(String(v.kind)) },
  { name: "avg_weight_kg", half: true, label: "Average weight (kg)", type: "number", required: true, showIf: (v) => v.kind === "weighing", placeholder: "1.8" },
  { name: "notes", more: true, label: "Notes", type: "textarea" },
]
export const healthDefaults = (): Values => ({ kind: "death", date: today() })

export const expenseFields = (withBatch: boolean): FarmField[] => [
  { name: "category", label: "What for", type: "select", options: EXPENSE_CATEGORIES },
  { name: "amount", half: true, label: "Amount paid (TZS)", type: "number", required: true },
  { name: "date", half: true, label: "Date", type: "date", required: true },
  ...(withBatch ? [{ name: "batch", label: "Batch", type: "batch", allowEmpty: "All batches (shared cost)" } as FarmField] : []),
  { name: "description", label: "Details", type: "text", wide: true, placeholder: "e.g. Starter feed, LUKU, bodaboda to the market" },
  { name: "quantity", half: true, more: true, label: "Quantity", type: "number" },
  { name: "unit", half: true, more: true, label: "Unit", type: "text", placeholder: "bags, kg, trips..." },
  { name: "paid_to", half: true, more: true, label: "Paid to", type: "text" },
  { name: "payment_method", half: true, more: true, label: "Paid by", type: "select", options: PAYMENT_METHODS },
  { name: "receipt", label: "Receipt", type: "receipt" },
]
export const expenseDefaults = (): Values => ({ category: "feed", date: today(), payment_method: "cash" })

export const customerFields: FarmField[] = [
  { name: "name", label: "Name", type: "text", required: true, wide: true, placeholder: "e.g. Serena Hotel" },
  { name: "kind", half: true, label: "Type", type: "select", options: CUSTOMER_KINDS },
  { name: "contact_person", half: true, label: "Contact person", type: "text", placeholder: "e.g. Chef Ali" },
  { name: "phone", half: true, label: "Phone", type: "tel", placeholder: "0712 345 678" },
  { name: "phone2", half: true, more: true, label: "Other phone", type: "tel", hint: "Kitchen, accountant..." },
  { name: "whatsapp", half: true, more: true, label: "WhatsApp number", type: "tel", hint: "Only if different from the phone" },
  { name: "email", more: true, label: "Email", type: "text" },
  { name: "location", half: true, label: "Location", type: "text" },
  { name: "is_active", half: true, label: "Status", type: "select", options: { true: "Active", false: "No longer buying" } },
  { name: "notes", more: true, label: "Notes", type: "textarea" },
]
export const customerDefaults = (): Values => ({ kind: "hotel", is_active: "true" })

export const saleFields = (isNew: boolean, withBatch: boolean, house?: FarmField): FarmField[] => [
  ...(withBatch ? [{ name: "batch", label: "Batch", type: "batch", required: true, wide: true } as FarmField] : []),
  ...(house ? [house] : []),
  { name: "customer", label: "Customer", type: "customer", allowEmpty: "Someone not in the list" },
  { name: "customer_name", label: "Buyer's name", type: "text", required: true, showIf: (v) => !v.customer },
  { name: "date", half: true, label: "Date", type: "date", required: true },
  { name: "birds", half: true, label: "Number of birds", type: "number", step: "1", required: true },
  { name: "pricing", half: true, label: "Sold by", type: "select", options: { per_kg: "Per kg", per_bird: "Per bird" } },
  { name: "weight_kg", half: true, label: "Total weight (kg)", type: "number", required: true, showIf: (v) => v.pricing === "per_kg" },
  { name: "unit_price", half: true, label: "Price (TZS)", type: "number", required: true, hint: "Per kg or per bird, as chosen" },
  ...(isNew
    ? [
        { name: "paid_now", half: true, label: "Paid now (TZS)", type: "number", hint: "Leave empty if they will pay later" } as FarmField,
        { name: "paid_method", half: true, label: "Paid by", type: "select", options: RECEIVED } as FarmField,
      ]
    : []),
  { name: "notes", more: true, label: "Notes", type: "text", wide: true },
]
export const saleDefaults = (): Values => ({ date: today(), pricing: "per_kg", paid_method: "cash" })

/** What the sale form adds up to, before saving */
export function saleTotal(v: Values) {
  const price = Number(v.unit_price || 0)
  const qty = v.pricing === "per_kg" ? Number(v.weight_kg || 0) : Number(v.birds || 0)
  return price * qty
}

export const orderFields = (isNew: boolean, withCustomer: boolean): FarmField[] => [
  ...(withCustomer
    ? [
        { name: "customer", label: "Customer", type: "customer", allowEmpty: "Someone not in the list" } as FarmField,
        { name: "customer_name", label: "Buyer's name", type: "text", required: true, showIf: (v: Values) => !v.customer } as FarmField,
        { name: "customer_phone", label: "Buyer's phone", type: "tel", showIf: (v: Values) => !v.customer } as FarmField,
      ]
    : []),
  { name: "birds", half: true, label: "Number of birds", type: "number", step: "1", required: true },
  { name: "wanted_on", half: true, label: "Wanted on", type: "date", hint: "When they want them" },
  { name: "pricing", half: true, label: "Sold by", type: "select", options: { per_kg: "Per kg", per_bird: "Per bird" } },
  { name: "unit_price", half: true, label: "Agreed price (TZS)", type: "number", hint: "Per kg or per bird; leave empty if not agreed yet" },
  { name: "est_weight_kg", half: true, label: "Expected total weight (kg)", type: "number", showIf: (v) => v.pricing === "per_kg", hint: "To work out what they owe" },
  { name: "batch", more: true, label: "From batch", type: "batch", allowEmpty: "Not decided yet" },
  ...(isNew
    ? [
        { name: "paid_now", half: true, label: "Deposit paid now (TZS)", type: "number", hint: "In full or in part; leave empty if nothing yet" } as FarmField,
        { name: "paid_method", half: true, label: "Paid by", type: "select", options: { cash: "Cash", mobile: "Mobile money", bank: "Bank" } } as FarmField,
        { name: "paid_reference", more: true, label: "Reference", type: "text", placeholder: "M-Pesa code, bank ref..." } as FarmField,
      ]
    : [{ name: "status", half: true, label: "Status", type: "select", options: { open: "Waiting", ready: "Ready to deliver" } } as FarmField]),
  { name: "notes", more: true, label: "Notes", type: "text", wide: true },
]
export const orderDefaults = (): Values => ({ pricing: "per_bird", paid_method: "cash", status: "open" })

export const noteFields: FarmField[] = [
  { name: "kind", half: true, label: "What", type: "select", options: NOTE_KINDS },
  { name: "date", half: true, label: "Date", type: "date", required: true },
  { name: "text", label: "What was said or agreed", type: "textarea", required: true, placeholder: "e.g. Wants 50 birds every Friday; asks for a lower price above 100 birds" },
  { name: "follow_up_on", label: "Get back to them on", type: "date", hint: "A reminder appears on the overview that day" },
]
export const noteDefaults = (): Values => ({ kind: "call", date: today() })

const KINDS = { vaccine: "Vaccination", medicine: "Medicine", vitamin: "Vitamins & supplements", other: "Other" }

export const treatmentFields = (withBatch: boolean, isNew: boolean, canCost: boolean): FarmField[] => [
  ...(withBatch ? [{ name: "batch", label: "Batch", type: "batch", required: true, wide: true } as FarmField] : []),
  { name: "kind", half: true, label: "Type", type: "select", options: KINDS },
  { name: "product", half: true, label: "Medicine / vaccine", type: "text", required: true, placeholder: "e.g. Amprolium, Lasota" },
  { name: "reason", label: "For (disease or reason)", type: "text", placeholder: "e.g. Coccidiosis, Newcastle, stress after transport" },
  { name: "route", half: true, label: "Given", type: "select", options: ROUTES },
  { name: "dose", half: true, label: "Dose", type: "text", placeholder: "e.g. 1 g per 2 L of water" },
  { name: "start_date", half: true, label: "First day", type: "date", required: true },
  { name: "days", half: true, label: "For how many days", type: "number", step: "1", required: true, hint: "1 for a single vaccination" },
  { name: "times_per_day", half: true, label: "Times a day", type: "number", step: "1", required: true },
  {
    name: "dose_times",
    half: true,
    label: "At (times)",
    type: "text",
    placeholder: "07:00, 13:00, 18:00",
    hint: "Optional, one per dose",
    showIf: (v) => Number(v.times_per_day) > 1 || Boolean(v.dose_times),
  },
  {
    name: "withdrawal_days",
    label: "Withdrawal (days)",
    type: "number",
    step: "1",
    hint: "Days after the last dose before the birds may be sold or slaughtered (on the label; 0 if none). Sales are refused until then.",
  },
  ...(isNew && canCost ? [{ name: "cost", half: true, label: "What it cost (TZS)", type: "number", hint: "Recorded as a cost of the batch" } as FarmField] : []),
  { name: "given_by", half: true, more: true, label: "Vet / person in charge", type: "text" },
  { name: "notes", more: true, label: "Notes", type: "textarea", placeholder: "e.g. Change the water every morning; no chlorine" },
]
export const treatmentDefaults = (): Values => ({ kind: "medicine", route: "water", start_date: today(), days: 5, times_per_day: 1, withdrawal_days: 0 })

export const vaccineScheduleFields: FarmField[] = [
  { name: "name", label: "Vaccine", type: "text", required: true, wide: true, placeholder: "e.g. Newcastle (Lasota)" },
  { name: "age_days", half: true, label: "At age (days)", type: "number", step: "1", required: true, hint: "The day the chicks arrive is day 0" },
  { name: "route", half: true, label: "Given", type: "select", options: ROUTES },
  { name: "disease", label: "Protects against", type: "text" },
  { name: "dose", label: "Dose", type: "text", placeholder: "e.g. 1 vial (1000 doses) in 10 L of water" },
  { name: "notes", more: true, label: "Notes", type: "text" },
  { name: "is_active", half: true, label: "Plan it for new batches", type: "select", options: { true: "Yes", false: "No (paused)" } },
]
export const vaccineScheduleDefaults = (): Values => ({ route: "water", is_active: "true" })

export const houseFields: FarmField[] = [
  { name: "name", label: "Name", type: "text", required: true, wide: true, placeholder: "e.g. Banda B" },
  { name: "capacity", half: true, label: "Holds (birds)", type: "number", step: "1", hint: "Grown birds it holds comfortably; a warning shows when it holds more" },
  { name: "is_active", half: true, label: "In use", type: "select", options: { true: "Yes", false: "No longer used" } },
  { name: "notes", label: "Notes", type: "text", placeholder: "e.g. Size 10 × 6 m, behind the store" },
]
export const houseDefaults = (): Values => ({ is_active: "true" })
