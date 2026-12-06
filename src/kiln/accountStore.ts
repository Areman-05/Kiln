import { DEMO_ACCOUNT } from "./Checkout"
import type { ActiveSubscription, CartItem } from "./Components"
import { BAG_SIZES, COFFEE_LOTS, type BagSizeOption, type GrindOption } from "./data"
import { shipmentDates } from "./subLabels"
import type { MethodId } from "./Brew"

export type Order = { number: string; date: string; items: CartItem[]; total: number }
export type Rating = "like" | "dislike"
export type UsedEntry = { lotId: string; date: string; method: MethodId }
export type MyCoffees = { saved: string[]; used: UsedEntry[]; ritual?: { lotId: string; method: MethodId } }
export type AccountTab = "orders" | "subscription" | "mycoffees" | "details"
export type SubListFilter = "todas" | "activas" | "canceladas"

export const EMPTY_MY_COFFEES: MyCoffees = { saved: [], used: [] }

type ByEmail<T> = Record<string, T>

const ORDERS_KEY = "kiln-orders"
const RATINGS_KEY = "kiln-ratings"
const MY_COFFEES_KEY = "kiln-my-coffees"
const SUBS_KEY = "kiln-subscriptions"
const DAY = 86_400_000

const orderLine = (lotId: string, qty = 1, size: BagSizeOption = "250g", grind: GrindOption = "En grano"): CartItem => {
  const lot = COFFEE_LOTS.find((l) => l.id === lotId) ?? COFFEE_LOTS[0]
  const multiplier = BAG_SIZES.find((s) => s.id === size)?.multiplier ?? 1
  return {
    key: `${lot.id}-${size}-${grind}-puntual`,
    lotId: lot.id,
    name: lot.name,
    origin: lot.origin,
    tone: lot.tone,
    no: lot.no,
    size,
    grind,
    purchaseMode: "puntual",
    unitPrice: Math.round(lot.price250 * multiplier * 100) / 100,
    qty,
  }
}

const demoOrder = (number: string, daysAgo: number, items: CartItem[]): Order => {
  const subtotal = items.reduce((sum, i) => sum + i.unitPrice * i.qty, 0)
  return { number, date: new Date(Date.now() - daysAgo * DAY).toISOString(), items, total: subtotal + (subtotal >= 38 ? 0 : 3.9) }
}

const DEMO_ORDERS = (): Order[] => [
  demoOrder("KLN-4821", 1, [orderLine("halo-hartume"), orderLine("sidama-bensa")]),
  demoOrder("KLN-3307", 19, [orderLine("karinga-ab", 2, "250g", "Filtro / V60")]),
  demoOrder("KLN-2954", 47, [orderLine("puno-sandia"), orderLine("cerrado-patrocinio", 1, "500g", "Espresso")]),
]
const DEMO_RATINGS: Record<string, Rating> = { "halo-hartume": "like", "sidama-bensa": "like", "cerrado-patrocinio": "dislike" }

function loadByEmail<T>(key: string, demo: () => T): ByEmail<T> {
  try {
    const stored = JSON.parse(window.localStorage.getItem(key) ?? "{}")
    const map: ByEmail<T> = stored && typeof stored === "object" && !Array.isArray(stored) ? stored : {}
    return DEMO_ACCOUNT.email in map ? map : { ...map, [DEMO_ACCOUNT.email]: demo() }
  } catch {
    return { [DEMO_ACCOUNT.email]: demo() }
  }
}

function persist(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* almacenamiento no disponible */
  }
}

export const loadOrders = () => loadByEmail<Order[]>(ORDERS_KEY, DEMO_ORDERS)
export const persistOrders = (orders: ByEmail<Order[]>) => persist(ORDERS_KEY, orders)
export const loadRatings = () => loadByEmail<Record<string, Rating>>(RATINGS_KEY, () => ({ ...DEMO_RATINGS }))
export const persistRatings = (ratings: ByEmail<Record<string, Rating>>) => persist(RATINGS_KEY, ratings)
export const loadMyCoffees = () => loadByEmail<MyCoffees>(MY_COFFEES_KEY, () => ({ ...EMPTY_MY_COFFEES }))
export const persistMyCoffees = (value: ByEmail<MyCoffees>) => persist(MY_COFFEES_KEY, value)

const normalizeSub = (s: ActiveSubscription): ActiveSubscription => ({
  ...s,
  billingShipments: s.billingShipments ?? 1,
  chargeToday: s.chargeToday ?? s.pricePerShipment,
})

export const loadSubs = (): ByEmail<ActiveSubscription[]> => {
  try {
    const stored = JSON.parse(window.localStorage.getItem(SUBS_KEY) ?? "{}")
    if (!stored || typeof stored !== "object" || Array.isArray(stored)) return {}
    const out: ByEmail<ActiveSubscription[]> = {}
    for (const [email, value] of Object.entries(stored as Record<string, unknown>)) {
      if (Array.isArray(value)) out[email] = (value as ActiveSubscription[]).map(normalizeSub)
      else if (value && typeof value === "object") out[email] = [normalizeSub(value as ActiveSubscription)]
    }
    return out
  } catch {
    return {}
  }
}

export const persistSubs = (value: ByEmail<ActiveSubscription[]>) => persist(SUBS_KEY, value)

export const subStillCovers = (sub: ActiveSubscription) => {
  if (sub.status === "Activa" || sub.status === "Pausada") return true
  if (sub.status === "Cancelada" && sub.endsOn) {
    return new Date(`${sub.endsOn}T23:59:59`).getTime() >= Date.now()
  }
  return false
}

export const filterSubscriptions = (list: ActiveSubscription[], filter: SubListFilter) => {
  if (filter === "activas") return list.filter((s) => s.status === "Activa" || s.status === "Pausada")
  if (filter === "canceladas") return list.filter((s) => s.status === "Cancelada")
  return list
}

export const demoSubscription = (): ActiveSubscription => {
  const lot = COFFEE_LOTS.find((l) => l.id === "halo-hartume") ?? COFFEE_LOTS[0]
  const pricePerShipment = Math.round(lot.price250 * 0.88 * 100) / 100
  return {
    id: "SUB-2718",
    planName: lot.name,
    size: "250g",
    grind: "En grano",
    bagsPerShipment: 1,
    cadenceWeeks: 4,
    billingShipments: 1,
    roastPreference: lot.notes.join(", "),
    status: "Activa",
    nextDeliveryDate: shipmentDates(4, 1)[0],
    skippedDates: [],
    pricePerShipment,
    chargeToday: pricePerShipment,
  }
}
