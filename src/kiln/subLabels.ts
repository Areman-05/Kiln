import { BAG_SIZES, type BagSizeOption } from "./data"

const CADENCES = [
  { weeks: 2, label: "Cada 2 semanas" },
  { weeks: 4, label: "Cada mes" },
  { weeks: 8, label: "Cada 2 meses" },
]

const BILLING_PLANS = [
  { shipments: 1, label: "Por envío" },
  { shipments: 3, label: "3 envíos" },
  { shipments: 6, label: "6 envíos" },
  { shipments: 12, label: "12 envíos" },
]

export const formatSubEndDate = (isoDay: string) =>
  new Date(`${isoDay}T12:00:00`).toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" })

export const sizeLabel = (size: BagSizeOption) => BAG_SIZES.find((s) => s.id === size)?.label ?? size

export const cadenceLabel = (weeks: number) => CADENCES.find((c) => c.weeks === weeks)?.label ?? `Cada ${weeks} semanas`

export const billingLabel = (shipments: number) =>
  BILLING_PLANS.find((b) => b.shipments === shipments)?.label ?? (shipments <= 1 ? "Por envío" : `${shipments} envíos`)

export const shipmentDates = (everyWeeks: number, count: number) => {
  const first = new Date()
  first.setDate(first.getDate() + ((9 - first.getDay()) % 7 || 7))
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(first)
    d.setDate(first.getDate() + i * everyWeeks * 7)
    return d.toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" })
  })
}
