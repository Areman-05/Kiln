"use client"

import React, { useEffect, useId, useMemo, useState } from "react"
import { BREW_COFFEES, RecipeMode, buildRecipe, methodName, type MethodId } from "./Brew"
import {
  CoffeeThumb,
  DEMO_ACCOUNT,
  Field,
  TextSelect,
  accountCards,
  buildSavedCard,
  cardFieldErrors,
  cardLabel,
  formatCardNumber,
  formatExp,
  newPasswordError,
  personNameError,
  removeAccountCard,
  upsertAccountCard,
  type Account,
  type SavedCard,
} from "./Checkout"
import { formatEur, type ActiveSubscription, type CartItem } from "./Components"
import { BAG_SIZES, COFFEE_LOTS, GRIND_OPTIONS, type BagSizeOption, type CoffeeLot, type GrindOption } from "./data"
import { billingLabel, cadenceLabel, formatSubEndDate, shipmentDates, sizeLabel } from "./Subscriptions"

/* ==========================================================================
   Cuenta: zona privada simulada sobre la sesión local del checkout
   ========================================================================== */
export type Order = { number: string; date: string; items: CartItem[]; total: number }
export type Rating = "like" | "dislike"
// Mis cafés: guardados, recetas terminadas y el ritual (último café y método)
export type UsedEntry = { lotId: string; date: string; method: MethodId }
export type MyCoffees = { saved: string[]; used: UsedEntry[]; ritual?: { lotId: string; method: MethodId } }
export const EMPTY_MY_COFFEES: MyCoffees = { saved: [], used: [] }
type ByEmail<T> = Record<string, T>

const ORDERS_KEY = "kiln-orders"
const RATINGS_KEY = "kiln-ratings"
const MY_COFFEES_KEY = "kiln-my-coffees"
const SUBS_KEY = "kiln-subscriptions"
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const DAY = 86_400_000

const orderLine = (lotId: string, qty = 1, size: BagSizeOption = "250g", grind: GrindOption = "En grano"): CartItem => {
  const lot = COFFEE_LOTS.find((l) => l.id === lotId) ?? COFFEE_LOTS[0]
  const multiplier = BAG_SIZES.find((s) => s.id === size)?.multiplier ?? 1
  return {
    key: `${lot.id}-${size}-${grind}- puntual`,
    lotId: lot.id,
    name: lot.name,
    origin: lot.origin,
    tone: lot.tone,
    no: lot.no,
    size,
    grind,
    purchaseMode: " puntual",
    unitPrice: Math.round(lot.price250 * multiplier * 100) / 100,
    qty,
  }
}

const demoOrder = (number: string, daysAgo: number, items: CartItem[]): Order => {
  const subtotal = items.reduce((sum, i) => sum + i.unitPrice * i.qty, 0)
  return { number, date: new Date(Date.now() - daysAgo * DAY).toISOString(), items, total: subtotal + (subtotal >= 38 ? 0 : 3.9) }
}

// Historial de la cuenta de prueba, con fechas relativas a hoy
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

// Historial por cuenta (migra el formato antiguo de una sola suscripción)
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

export type SubListFilter = "todas" | "activas" | "canceladas"

export const filterSubscriptions = (list: ActiveSubscription[], filter: SubListFilter) => {
  if (filter === "activas") return list.filter((s) => s.status === "Activa" || s.status === "Pausada")
  if (filter === "canceladas") return list.filter((s) => s.status === "Cancelada")
  return list
}

// Suscripción de ejemplo de la cuenta de prueba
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

const orderStatus = (order: Order) => (Date.now() - new Date(order.date).getTime() < 3 * DAY ? "En camino" : "Entregado")
const longDate = (iso: string) => new Date(iso).toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" })
const firstName = (name: string) => name.trim().split(/\s+/)[0] || name
const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const isCoffee = (item: CartItem) => !item.kind && COFFEE_LOTS.some((l) => l.id === item.lotId)

/* ---------- Perfil de sabor ---------- */
type Family = "florales" | "achocolatados" | "afrutados"
const CHOCOLATE_RE = /cacao|chocolate|caramelo|avellana|almendra|toffee|nuez|melaza|praliné|tostado/i
const familyOf = (lot: CoffeeLot): Family =>
  lot.sensory.floral >= 7 ? "florales" : lot.sensory.body >= 7 && lot.notes.some((n) => CHOCOLATE_RE.test(n)) ? "achocolatados" : "afrutados"
const PROCESS_WORD: Record<CoffeeLot["process"], string> = {
  Lavado: "lavados",
  Natural: "naturales",
  "Honey / Semilavado": "honey",
  "Maceración carbónica": "cafés de maceración carbónica",
  Ensamblaje: "ensamblajes",
}
const DISLIKE_LINE: Record<Family, string> = {
  florales: "Los perfiles muy florales, no tanto.",
  achocolatados: "Los de cacao y mucho cuerpo, no tanto.",
  afrutados: "Los muy afrutados, no tanto.",
}
function mostCommon<T>(values: T[]): [T, number] | null {
  const counts = new Map<T, number>()
  values.forEach((v) => counts.set(v, (counts.get(v) ?? 0) + 1))
  let best: [T, number] | null = null
  counts.forEach((n, v) => {
    if (!best || n > best[1]) best = [v, n]
  })
  return best
}

export function tasteProfile(ratings: Record<string, Rating>) {
  const rated = (value: Rating) => COFFEE_LOTS.filter((l) => ratings[l.id] === value)
  const liked = rated("like")
  const disliked = rated("dislike")
  if (!liked.length) return null
  const process = mostCommon(liked.map((l) => l.process))![0]
  const family = mostCommon(liked.map(familyOf))![0]
  const country = mostCommon(liked.map((l) => l.country))!
  const place = country[1] * 2 >= liked.length ? ` de ${country[0]}` : ""
  const like =
    process === "Maceración carbónica"
      ? `Te gustan los cafés ${family} de maceración carbónica${place}.`
      : `Te gustan los ${PROCESS_WORD[process]} ${family}${place}.`
  const dislikedFamily = disliked.length ? mostCommon(disliked.map(familyOf))![0] : null
  const summary = dislikedFamily && dislikedFamily !== family ? `${like} ${DISLIKE_LINE[dislikedFamily]}` : like

  // Sugerencias (no son «los que te gustaron»): misma familia, prioriza afinidad y novedad
  const pool = COFFEE_LOTS.filter((l) => l.category !== "Formatos" && ratings[l.id] !== "dislike" && familyOf(l) === family)
  const ranked = [...pool].sort((a, b) => {
    const score = (l: CoffeeLot) =>
      (l.process === process ? 2 : 0) + (l.country === country[0] ? 2 : 0) + (ratings[l.id] === "like" ? -4 : 0)
    return score(b) - score(a)
  })
  // Pocas valoraciones → pocas sugerencias (p. ej. 2 likes → 4 cafés, no toda la carta)
  const limit = Math.min(4, Math.max(2, liked.length * 2))
  const fresh = ranked.filter((l) => ratings[l.id] !== "like")
  const picks = (fresh.length >= 2 ? fresh : ranked).slice(0, limit).map((l) => l.id)
  return { summary, picks, likedCount: liked.length }
}

/* ==========================================================================
   VISTA CUENTA
   ========================================================================== */
export type AccountTab = "orders" | "subscription" | "mycoffees" | "details"
type Tab = AccountTab
const TABS: [Tab, string][] = [
  ["subscription", "Suscripción"],
  ["orders", "Pedidos"],
  ["mycoffees", "Mis cafés"],
  ["details", "Datos"],
]

export function AccountView(props: {
  session: Account | null
  findAccount: (email: string) => Account | undefined
  onSignIn: (account: Account) => void
  onSignOut: () => void
  onCreateAccount: (account: Account) => boolean
  onUpdateAccount: (previousEmail: string, account: Account) => boolean | void
  orders: Order[]
  onRepeatOrder: (order: Order) => void
  onOpenLot: (lot: CoffeeLot) => void
  onShop: () => void
  subscriptions: ActiveSubscription[]
  activeSub: ActiveSubscription | null
  onSkipDate: (subId: string, date: string) => void
  onUpdateSubStatus: (subId: string, status: "Activa" | "Pausada") => void
  onCancelSub: (subId: string) => void
  onResumeSub: (subId: string) => void
  onChangeCoffee: () => void
  onLearnSubscription: () => void
  ratings: Record<string, Rating>
  onRate: (lotId: string, rating: Rating | null) => void
  onShowPicks: (lotIds: string[]) => void
  onNotify: (message: string) => void
  myCoffees: MyCoffees
  onSaveCoffee: (lotId: string) => void
  onRemoveSaved: (lotId: string) => void
  onSetRitual: (lotId: string, method: MethodId) => void
  onRecipeDone: (lotId: string, method: MethodId) => void
  initialTab?: AccountTab
}) {
  const [tab, setTab] = useState<Tab>(props.initialTab ?? "subscription")
  const [cooking, setCooking] = useState<{ lotId: string; method: MethodId } | null>(null)
  // Detalle de una suscripción: pantalla limpia, sin cabecera ni tabs de cuenta
  const [subDetailId, setSubDetailId] = useState<string | null>(null)
  // Instantánea en negro al entrar o salir, con el nombre
  const [gate, setGate] = useState<{ kind: "in" | "out"; name: string } | null>(null)
  const [gateLeaving, setGateLeaving] = useState(false)
  const [justEntered, setJustEntered] = useState(false)
  const { session, orders, myCoffees, subscriptions } = props
  const detailSub = subDetailId ? subscriptions.find((s) => s.id === subDetailId) ?? null : null
  const ritual = ritualFor(myCoffees, orders)
  const recipe = useMemo(() => {
    const lot = cooking && COFFEE_LOTS.find((l) => l.id === cooking.lotId)
    return cooking && lot ? buildRecipe(cooking.method, lot) : null
  }, [cooking])

  useEffect(() => {
    if (!gate) return
    window.scrollTo({ top: 0 })
    const kind = gate.kind
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    const hold = reduce ? 500 : 2000
    const fade = reduce ? 0 : 550
    const out = window.setTimeout(() => setGateLeaving(true), hold)
    const done = window.setTimeout(() => {
      setGate(null)
      setGateLeaving(false)
      if (kind === "out") props.onSignOut()
      else setJustEntered(true)
    }, hold + fade)
    return () => {
      window.clearTimeout(out)
      window.clearTimeout(done)
    }
    // Solo al cambiar la puerta; onSignOut del padre no debe reiniciar el tempo
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gate])

  const greet = (account: Account) => {
    setGateLeaving(false)
    setJustEntered(false)
    setGate({ kind: "in", name: firstName(account.name) })
  }

  const leave = () => {
    if (!session || gate) return
    setGateLeaving(false)
    setJustEntered(false)
    setGate({ kind: "out", name: firstName(session.name) })
  }

  if (gate) {
    return (
      <section className={`k-welcome${gateLeaving ? " is-out" : ""}`} aria-live="polite" aria-busy="true">
        <p className="k-welcome-label">{gate.kind === "in" ? "Bienvenido" : "Adiós"}</p>
        <h1 className="k-welcome-name">{gate.name}</h1>
      </section>
    )
  }

  if (!session) {
    return (
      <SignIn
        {...props}
        onSignIn={(account) => {
          greet(account)
          props.onSignIn(account)
        }}
        onCreateAccount={(account) => {
          const created = props.onCreateAccount(account)
          if (created) greet(account)
          return created
        }}
      />
    )
  }

  // Preparar desde cualquier sitio de la cuenta: pasa a ser el ritual y abre la receta
  const prepare = (lotId: string) => {
    const method = ritual?.method ?? "v60"
    props.onSetRitual(lotId, method)
    setTab("mycoffees")
    setCooking({ lotId, method })
  }

  const openSubDetail = (id: string) => {
    setSubDetailId(id)
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  const closeSubDetail = () => {
    setSubDetailId(null)
    setTab("subscription")
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  // Detalle de suscripción: solo esa info, sin Hola ni pestañas
  if (detailSub) {
    return (
      <section className="k-account k-account-sub-detail">
        <SubscriptionDetail {...props} activeSub={detailSub} onBack={closeSubDetail} />
      </section>
    )
  }

  return (
    <section className={`k-account${justEntered ? " is-enter" : ""}`}>
      <header className="k-account-head">
        <div className="k-account-head-row">
          <div>
            <h1 className="k-view-title">Hola, {firstName(session.name)}</h1>
            <p>{session.email}</p>
          </div>
          <button type="button" className="k-text-link" onClick={leave}>
            — Cerrar sesión
          </button>
        </div>
      </header>
      <nav className="k-account-tabs" aria-label="Secciones de la cuenta">
        {TABS.map(([id, label], i) => (
          <React.Fragment key={id}>
            {i > 0 && <span aria-hidden="true">·</span>}
            <button
              type="button"
              aria-current={tab === id ? "page" : undefined}
              onClick={() => {
                setSubDetailId(null)
                setTab(id)
              }}
            >
              {label}
            </button>
          </React.Fragment>
        ))}
      </nav>
      <div className="k-account-panel" key={tab}>
        {tab === "orders" && <Orders {...props} onPrepare={prepare} />}
        {tab === "subscription" && <SubscriptionList {...props} onOpenDetail={openSubDetail} />}
        {tab === "mycoffees" && <MyCoffeesPanel {...props} ritual={ritual} onPrepare={prepare} onStartRitual={() => ritual && setCooking(ritual)} />}
        {tab === "details" && <Details key={session.email} {...props} session={session} />}
      </div>

      {recipe && cooking && (
        <RecipeMode
          key={`${cooking.lotId}-${cooking.method}`}
          recipe={recipe}
          backLabel="— Volver a mis cafés"
          onClose={() => setCooking(null)}
          onComplete={() => props.onRecipeDone(cooking.lotId, cooking.method)}
          onBackToCoffee={() => {
            setCooking(null)
            setTab("mycoffees")
            window.scrollTo({ top: 0 })
          }}
        />
      )}
    </section>
  )
}

/* ---------- Mis cafés ---------- */
// Ritual: el último café preparado o, si no hay, el del pedido más reciente con V60
function ritualFor(mine: MyCoffees, orders: Order[]) {
  if (mine.ritual && COFFEE_LOTS.some((l) => l.id === mine.ritual?.lotId)) return mine.ritual
  const latest = orders.flatMap((o) => o.items).find(isCoffee)
  return latest ? { lotId: latest.lotId, method: "v60" as MethodId } : null
}
const shortDay = (iso: string) => new Date(iso).toLocaleDateString("es-ES", { day: "numeric", month: "short" }).replace(".", "")
const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()

const USED_PREVIEW = 3

function MyCoffeesPanel({
  myCoffees,
  orders,
  ritual,
  ratings,
  onRate,
  onShowPicks,
  onPrepare,
  onStartRitual,
  onSaveCoffee,
  onRemoveSaved,
  onOpenLot,
  onShop,
}: React.ComponentProps<typeof AccountView> & {
  ritual: { lotId: string; method: MethodId } | null
  onPrepare: (lotId: string) => void
  onStartRitual: () => void
}) {
  const [query, setQuery] = useState("")
  const [usedOpen, setUsedOpen] = useState(false)
  const lotById = (id: string) => COFFEE_LOTS.find((l) => l.id === id)
  const isSaved = (id: string) => myCoffees.saved.includes(id)

  // Usados: pedidos y recetas (sin repetir el ritual ni los ya guardados)
  const used = useMemo(() => {
    const skip = new Set<string>([...(ritual ? [ritual.lotId] : []), ...myCoffees.saved])
    const rows = new Map<string, { lot: CoffeeLot; time: number; context: string }>()
    const add = (lotId: string, iso: string, context: string) => {
      if (skip.has(lotId)) return
      const lot = COFFEE_LOTS.find((l) => l.id === lotId)
      const time = new Date(iso).getTime()
      if (lot && (!rows.has(lotId) || rows.get(lotId)!.time < time)) rows.set(lotId, { lot, time, context })
    }
    orders.forEach((o) => o.items.filter(isCoffee).forEach((i) => add(i.lotId, o.date, `Pedido ${o.number}`)))
    myCoffees.used.forEach((u) => add(u.lotId, u.date, `${shortDay(u.date)} · ${methodName(u.method)}`))
    return Array.from(rows.values()).sort((a, b) => b.time - a.time)
  }, [orders, myCoffees.used, myCoffees.saved, ritual])

  const usedVisible = usedOpen ? used : used.slice(0, USED_PREVIEW)
  const q = normalize(query.trim())
  const results = q
    ? BREW_COFFEES.filter((l) => normalize(`${l.name} ${l.notes.join(" ")} ${l.country} ${l.process}`).includes(q)).slice(0, 4)
    : []
  const ritualLot = ritual && lotById(ritual.lotId)
  const emptyHome = !ritualLot && myCoffees.saved.length === 0 && used.length === 0

  const saveAction = (id: string) =>
    isSaved(id) ? (
      <span className="k-saved-label">Guardado</span>
    ) : (
      <button type="button" className="k-text-link" onClick={() => onSaveCoffee(id)}>
        — Guardar
      </button>
    )

  return (
    <div className="k-mine">
      <header className="k-mine-intro">
        <p className="k-co-label">Mis cafés</p>
        <p className="k-mine-promise">Preparar, guardar y afinar tu gusto.</p>
      </header>

      {ritualLot && ritual ? (
        <section className="k-ritual" aria-labelledby="k-ritual-title">
          <p className="k-co-label">Tu ritual</p>
          <h2 id="k-ritual-title">{ritualLot.name}</h2>
          <p className="k-ritual-method">{methodName(ritual.method)}</p>
          <button type="button" className="k-btn-solid" onClick={onStartRitual}>
            Empezar
          </button>
        </section>
      ) : emptyHome ? (
        <div className="k-account-empty">
          <p className="k-prose">Cuando prepares o guardes un café, quedará aquí para repetirlo en un toque.</p>
          <button type="button" className="k-text-link" onClick={onShop}>
            — Ver la carta
          </button>
        </div>
      ) : null}

      <section className="k-mine-list" aria-labelledby="k-mine-saved">
        <h3 id="k-mine-saved" className="k-co-label">
          Guardados
        </h3>
        {myCoffees.saved.length > 0 ? (
          <ul>
            {myCoffees.saved
              .map(lotById)
              .filter((l): l is CoffeeLot => !!l)
              .map((lot) => (
                <li key={lot.id}>
                  <CoffeeThumb item={{ name: lot.name, no: lot.no, origin: lot.origin, tone: lot.tone, size: "250g" }} />
                  <div className="k-taste-info">
                    <button type="button" className="k-cart-name" onClick={() => onOpenLot(lot)}>
                      {lot.name}
                    </button>
                    <small>{lot.notes.join(" · ")}</small>
                  </div>
                  <div className="k-mine-actions">
                    <button type="button" className="k-text-link" onClick={() => onPrepare(lot.id)}>
                      — Preparar
                    </button>
                    <button type="button" className="k-text-link" onClick={() => onRemoveSaved(lot.id)}>
                      — Quitar
                    </button>
                  </div>
                </li>
              ))}
          </ul>
        ) : (
          <p className="k-mine-aside">Guarda un café para tenerlo siempre a mano.</p>
        )}
      </section>

      <section className="k-mine-search" aria-label="Añadir a guardados">
        <label htmlFor="k-mine-search" className="k-co-label">
          Añadir
        </label>
        <input
          id="k-mine-search"
          type="search"
          placeholder="Nombre del café…"
          autoComplete="off"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {q &&
          (results.length ? (
            <ul className="k-mine-results" aria-live="polite">
              {results.map((lot) => (
                <li key={lot.id}>
                  <span className="k-mine-name">{lot.name}</span>
                  <small>{lot.origin}</small>
                  <div className="k-mine-actions">
                    <button type="button" className="k-text-link" onClick={() => onPrepare(lot.id)}>
                      — Preparar
                    </button>
                    {saveAction(lot.id)}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="k-mine-none" aria-live="polite">
              No hay coincidencias. Prueba otro nombre.
            </p>
          ))}
      </section>

      {used.length > 0 && (
        <section className="k-mine-list k-mine-used" aria-labelledby="k-mine-used">
          <h3 id="k-mine-used" className="k-co-label">
            Recientes
          </h3>
          <ul>
            {usedVisible.map(({ lot, context }) => (
              <li key={lot.id}>
                <CoffeeThumb item={{ name: lot.name, no: lot.no, origin: lot.origin, tone: lot.tone, size: "250g" }} />
                <div className="k-taste-info">
                  <button type="button" className="k-cart-name" onClick={() => onOpenLot(lot)}>
                    {lot.name}
                  </button>
                  <small>{context}</small>
                </div>
                <div className="k-mine-actions">
                  <button type="button" className="k-text-link" onClick={() => onPrepare(lot.id)}>
                    — Preparar
                  </button>
                  {!isSaved(lot.id) && saveAction(lot.id)}
                </div>
              </li>
            ))}
          </ul>
          {used.length > USED_PREVIEW && (
            <button type="button" className="k-text-link" onClick={() => setUsedOpen((v) => !v)}>
              {usedOpen ? "— Ver menos" : `— Ver todos (${used.length})`}
            </button>
          )}
        </section>
      )}

      <TasteSection orders={orders} ratings={ratings} onRate={onRate} onOpenLot={onOpenLot} onShowPicks={onShowPicks} />
    </div>
  )
}

/* ---------- Entrar / crear cuenta ---------- */
function SignIn({ findAccount, onSignIn, onCreateAccount }: React.ComponentProps<typeof AccountView>) {
  const [mode, setMode] = useState<"signin" | "create">("signin")
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [tried, setTried] = useState(false)

  const trimmed = email.trim().toLowerCase()
  const existing = EMAIL_RE.test(trimmed) ? findAccount(trimmed) : undefined
  const errors = {
    name: mode === "create" ? personNameError(name) : "",
    email: !EMAIL_RE.test(trimmed)
      ? "Introduce un email válido."
      : mode === "signin" && !existing
        ? "No hay ninguna cuenta con este email."
        : mode === "create" && existing
          ? "Ya hay una cuenta con este email."
          : "",
    password:
      mode === "create"
        ? newPasswordError(password)
        : password.length < 4
          ? "Introduce tu contraseña."
          : existing?.password && existing.password !== password
            ? "La contraseña no coincide."
            : "",
  }
  const show = (key: keyof typeof errors) => (tried && errors[key]) || undefined

  const switchMode = (next: "signin" | "create") => {
    setMode(next)
    setTried(false)
    setPassword("")
  }
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    setTried(true)
    if (Object.values(errors).some(Boolean)) return
    if (mode === "signin" && existing) onSignIn(existing)
    if (mode === "create") {
      const created = onCreateAccount({ email: trimmed, name: name.trim(), password })
      if (!created) setTried(true)
    }
  }

  return (
    <section className="k-account k-account-signin">
      <form className="k-account-form" onSubmit={submit} noValidate>
        <h1 className="k-view-title">{mode === "signin" ? "Entrar" : "Crear cuenta"}</h1>
        <p className="k-prose k-lede">
          {mode === "signin" ? "Tus pedidos, tu suscripción y lo que te gusta, en un solo sitio." : "Guarda tus datos y ve directo a confirmar en cada pedido."}
        </p>
        <div className="k-co-fields">
          {mode === "create" && <Field label="Nombre" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} error={show("name")} />}
          <Field label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} error={show("email")} />
          <Field
            label="Contraseña"
            type="password"
            autoComplete={mode === "create" ? "new-password" : "current-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={show("password")}
          />
        </div>
        <button type="submit" className="k-btn-solid">
          {mode === "signin" ? "Entrar" : "Crear cuenta"}
        </button>
        <div className="k-account-links">
          {mode === "signin" ? (
            <>
              <button type="button" className="k-text-link" onClick={() => onSignIn(DEMO_ACCOUNT)}>
                — Usar la cuenta de prueba
              </button>
              <button type="button" className="k-text-link" onClick={() => switchMode("create")}>
                — Crear cuenta
              </button>
            </>
          ) : (
            <button type="button" className="k-text-link" onClick={() => switchMode("signin")}>
              — Ya tengo cuenta
            </button>
          )}
        </div>
      </form>
    </section>
  )
}

/* ---------- Pedidos ---------- */
const orderSearchBlob = (order: Order) => {
  const date = new Date(order.date)
  const monthName = date.toLocaleDateString("es-ES", { month: "long" })
  const monthShort = date.toLocaleDateString("es-ES", { month: "short" }).replace(".", "")
  const day = String(date.getDate())
  const month = String(date.getMonth() + 1)
  const year = String(date.getFullYear())
  return [
    order.number,
    longDate(order.date),
    monthName,
    monthShort,
    day,
    month,
    year,
    `${day}/${month}`,
    `${day}/${month}/${year}`,
    orderStatus(order),
    ...order.items.map((item) => `${item.name} ${item.origin ?? ""} ${item.kind ?? ""}`),
  ]
    .join(" ")
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
}

function Orders({ orders, onRepeatOrder, onShop, onPrepare }: React.ComponentProps<typeof AccountView> & { onPrepare: (lotId: string) => void }) {
  const [openNumber, setOpenNumber] = useState<string | null>(null)
  const [query, setQuery] = useState("")
  const filtered = useMemo(() => {
    const raw = query.trim().toLowerCase().normalize("NFD").replace(/\p{M}/gu, "")
    if (!raw) return orders
    const tokens = raw.split(/\s+/).filter(Boolean)
    return orders.filter((order) => {
      const blob = orderSearchBlob(order)
      return tokens.every((token) => blob.includes(token))
    })
  }, [orders, query])

  if (!orders.length) {
    return (
      <div className="k-account-empty">
        <p className="k-prose">Aún no has hecho ningún pedido.</p>
        <button type="button" className="k-text-link" onClick={onShop}>
          — Ver los cafés
        </button>
      </div>
    )
  }

  return (
    <div className="k-orders-wrap">
      <div className="k-orders-toolbar">
        <label className="k-orders-search">
          <span className="k-co-label">Buscar pedidos</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Café, nº, mes o día…"
            autoComplete="off"
            enterKeyHint="search"
          />
        </label>
        {query.trim() && (
          <p className="k-orders-count" aria-live="polite">
            {filtered.length === 0
              ? "Ningún pedido coincide."
              : `${filtered.length} ${filtered.length === 1 ? "pedido" : "pedidos"}`}
          </p>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="k-account-empty k-orders-empty">
          <p className="k-prose">Prueba con el nombre de un café, el número del pedido o una fecha (marzo, 12, 2025…).</p>
          <button type="button" className="k-text-link" onClick={() => setQuery("")}>
            — Limpiar búsqueda
          </button>
        </div>
      ) : (
        <ul className="k-orders">
          {filtered.map((order) => {
            const status = orderStatus(order)
            const open = openNumber === order.number
            const bags = order.items.reduce((n, i) => n + i.qty, 0)
            return (
              <li key={order.number} className="k-order">
                <div className="k-order-row">
                  <div className="k-order-id">
                    <strong>Pedido {order.number}</strong>
                    <span>{longDate(order.date)}</span>
                  </div>
                  <div className="k-order-thumbs" aria-label={`${bags} ${bags === 1 ? "artículo" : "artículos"}`}>
                    {order.items.slice(0, 3).map((item) => (
                      <CoffeeThumb key={item.key} item={item} />
                    ))}
                  </div>
                  <span className="k-order-total">{formatEur(order.total)}</span>
                  <span className={`k-order-status ${status === "En camino" ? "is-live" : ""}`}>{status}</span>
                  <div className="k-order-actions">
                    <button type="button" className="k-text-link" aria-expanded={open} onClick={() => setOpenNumber(open ? null : order.number)}>
                      {open ? "— Ocultar" : "— Ver pedido"}
                    </button>
                    <button type="button" className="k-text-link" onClick={() => onRepeatOrder(order)}>
                      — Repetir pedido
                    </button>
                  </div>
                </div>
                {open && (
                  <ul className="k-order-lines">
                    {order.items.map((item) => (
                      <li key={item.key}>
                        <span>
                          {item.qty} × {item.name}
                        </span>
                        <small>{item.kind ? item.origin : `${sizeLabel(item.size)} · ${item.grind}`}</small>
                        <span>{formatEur(item.unitPrice * item.qty)}</span>
                        {isCoffee(item) ? (
                          <button type="button" className="k-text-link" onClick={() => onPrepare(item.lotId)}>
                            — Preparar
                          </button>
                        ) : (
                          <span aria-hidden="true" />
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

/* ---------- Suscripción: lista en cuenta ---------- */
function SubscriptionList({
  subscriptions,
  onChangeCoffee,
  onLearnSubscription,
  onOpenDetail,
}: React.ComponentProps<typeof AccountView> & { onOpenDetail: (id: string) => void }) {
  const [filter, setFilter] = useState<SubListFilter>("todas")
  const filtered = filterSubscriptions(subscriptions, filter)

  if (!subscriptions.length) {
    return (
      <div className="k-account-empty">
        <p className="k-prose">No tienes ninguna suscripción. Café recién tostado a tu ritmo, con un 12 % menos.</p>
        <button type="button" className="k-text-link" onClick={onChangeCoffee}>
          — Ver planes de suscripción
        </button>
        <button type="button" className="k-text-link" onClick={onLearnSubscription}>
          — Cómo funciona y FAQ
        </button>
      </div>
    )
  }

  const statusLabel = (sub: ActiveSubscription) =>
    sub.status === "Cancelada" ? "Cancelada" : sub.status === "Pausada" ? "En pausa" : "Activa"

  return (
    <div className="k-account-sub">
      <p className="k-co-label">Mis suscripciones</p>
      <div className="k-sub-filters" role="tablist" aria-label="Filtrar suscripciones">
        {(
          [
            ["todas", "Todas"],
            ["activas", "Activas"],
            ["canceladas", "Canceladas"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={filter === id}
            className={filter === id ? "is-on" : undefined}
            onClick={() => setFilter(id)}
          >
            {label}
          </button>
        ))}
      </div>
      {filtered.length === 0 ? (
        <p className="k-prose k-sub-filter-empty">
          {filter === "activas" ? "No tienes suscripciones activas." : "No hay suscripciones canceladas."}
        </p>
      ) : (
        <ul className="k-sub-list" aria-label="Tus suscripciones">
          {filtered.map((sub) => {
            const cancelled = sub.status === "Cancelada"
            const endsLabel = sub.endsOn ? formatSubEndDate(sub.endsOn) : ""
            const ended = cancelled && sub.endsOn && new Date(`${sub.endsOn}T23:59:59`).getTime() < Date.now()
            return (
              <li key={sub.id}>
                <div className="k-sub-list-main">
                  <span className="k-sub-list-name">{sub.planName}</span>
                  <small className={cancelled ? "is-cancelled" : undefined}>
                    {statusLabel(sub)}
                    {cancelled && endsLabel ? (ended ? ` · acabó el ${endsLabel}` : ` · hasta ${endsLabel}`) : ` · ${formatEur(sub.pricePerShipment)} / envío`}
                  </small>
                </div>
                <button type="button" className="k-text-link" onClick={() => onOpenDetail(sub.id)}>
                  — Ver suscripción
                </button>
              </li>
            )
          })}
        </ul>
      )}
      <div className="k-account-actions">
        <button type="button" className="k-text-link" onClick={onChangeCoffee}>
          — Ver planes de suscripción
        </button>
        <button type="button" className="k-text-link" onClick={onLearnSubscription}>
          — Cómo funciona y FAQ
        </button>
      </div>
    </div>
  )
}

/* ---------- Detalle de una suscripción (sin chrome de cuenta) ---------- */
function SubscriptionDetail({
  activeSub,
  onBack,
  onSkipDate,
  onUpdateSubStatus,
  onCancelSub,
  onResumeSub,
}: React.ComponentProps<typeof AccountView> & {
  activeSub: NonNullable<React.ComponentProps<typeof AccountView>["activeSub"]>
  onBack: () => void
}) {
  const [confirming, setConfirming] = useState(false)
  const cancelled = activeSub.status === "Cancelada"
  const paused = activeSub.status === "Pausada"
  const statusLabel = cancelled ? "Cancelada" : paused ? "En pausa" : "Activa"
  const dates = shipmentDates(activeSub.cadenceWeeks, 8)
  const next = dates.find((d) => !activeSub.skippedDates.includes(d))
  const skipped = dates.filter((d) => activeSub.skippedDates.includes(d))
  const endsLabel = activeSub.endsOn ? formatSubEndDate(activeSub.endsOn) : ""
  const ended = cancelled && !!activeSub.endsOn && new Date(`${activeSub.endsOn}T23:59:59`).getTime() < Date.now()

  return (
    <div className="k-account-sub k-account-sub-only">
      <button
        type="button"
        className="k-text-link k-subs-back"
        onClick={() => {
          setConfirming(false)
          onBack()
        }}
      >
        — Volver
      </button>

      <h1 className="k-view-title">{activeSub.planName}</h1>

      {cancelled && endsLabel && (
        <p className="k-sub-cancel-note" role="status">
          {ended ? "Ha finalizado." : "Ha sido cancelada."}
          <br />
          {ended ? `Acabó el ${endsLabel}.` : `Se te acaba el ${endsLabel}.`}
        </p>
      )}

      <dl className="k-pairs">
        <div>
          <dt>Formato</dt>
          <dd>
            {sizeLabel(activeSub.size)} · {activeSub.grind}
          </dd>
        </div>
        <div>
          <dt>Envío</dt>
          <dd>{cadenceLabel(activeSub.cadenceWeeks)}</dd>
        </div>
        <div>
          <dt>Cobro</dt>
          <dd>{billingLabel(activeSub.billingShipments ?? 1)}</dd>
        </div>
        <div>
          <dt>Estado</dt>
          <dd className={cancelled ? "is-cancelled" : undefined}>{statusLabel}</dd>
        </div>
        <div>
          <dt>{cancelled ? "Fin del periodo" : "Próximo envío"}</dt>
          <dd className={cancelled ? "is-cancelled" : undefined}>
            {cancelled ? endsLabel || "—" : paused ? "En pausa" : next ? capitalize(next) : "—"}
          </dd>
        </div>
        <div>
          <dt>Por envío</dt>
          <dd>{formatEur(activeSub.pricePerShipment)}</dd>
        </div>
      </dl>

      {!cancelled && !paused && skipped.length > 0 && (
        <ul className="k-subs-dates" aria-label="Envíos saltados">
          {skipped.map((d) => (
            <li key={d} className="is-skipped">
              <span>{d}</span>
              <button type="button" className="k-text-link" onClick={() => onSkipDate(activeSub.id, d)}>
                — Restaurar
              </button>
            </li>
          ))}
        </ul>
      )}

      {confirming ? (
        <div className="k-account-confirm" role="alert">
          <p className="k-prose">
            ¿Cancelar? El mes ya pagado sigue hasta el final del periodo; no se renovará el mes siguiente.
          </p>
          <div className="k-account-actions">
            <button
              type="button"
              className="k-text-link"
              onClick={() => {
                setConfirming(false)
                onCancelSub(activeSub.id)
              }}
            >
              — Sí, cancelar
            </button>
            <button type="button" className="k-text-link" onClick={() => setConfirming(false)}>
              — Mantenerla
            </button>
          </div>
        </div>
      ) : (
        <div className="k-account-actions">
          {cancelled ? (
            <button type="button" className="k-text-link" onClick={() => onResumeSub(activeSub.id)}>
              — Reanudar
            </button>
          ) : (
            <>
              {!paused && next && (
                <button type="button" className="k-text-link" onClick={() => onSkipDate(activeSub.id, next)}>
                  — Saltar el próximo envío
                </button>
              )}
              <button type="button" className="k-text-link" onClick={() => onUpdateSubStatus(activeSub.id, paused ? "Activa" : "Pausada")}>
                {paused ? "— Reactivar" : "— Pausar"}
              </button>
              <button type="button" className="k-text-link" onClick={() => setConfirming(true)}>
                — Cancelar
              </button>
            </>
          )}
        </div>
      )}
    </div>
  )
}

/* ---------- Tu gusto (bloque dentro de Mis cafés) ---------- */
function TasteSection({
  orders,
  ratings,
  onRate,
  onOpenLot,
  onShowPicks,
}: Pick<React.ComponentProps<typeof AccountView>, "orders" | "ratings" | "onRate" | "onOpenLot" | "onShowPicks">) {
  // Cafés probados: los de sus pedidos, del más reciente al más antiguo
  const tried: CoffeeLot[] = []
  orders.forEach((o) =>
    o.items.filter(isCoffee).forEach((i) => {
      const lot = COFFEE_LOTS.find((l) => l.id === i.lotId)
      if (lot && !tried.includes(lot)) tried.push(lot)
    })
  )
  const pending = tried.filter((lot) => !ratings[lot.id])
  const rated = tried.filter((lot) => ratings[lot.id])
  const profile = tasteProfile(ratings)

  const rateRow = (lot: CoffeeLot) => {
    const rating = ratings[lot.id]
    return (
      <li key={lot.id}>
        <CoffeeThumb item={{ name: lot.name, no: lot.no, origin: lot.origin, tone: lot.tone, size: "250g" }} />
        <div className="k-taste-info">
          <button type="button" className="k-cart-name" onClick={() => onOpenLot(lot)}>
            {lot.name}
          </button>
          <small>
            {lot.process} · {lot.country} · {lot.notes.slice(0, 2).join(" · ")}
          </small>
        </div>
        <div className="k-taste-rate" role="group" aria-label={`Valora ${lot.name}`}>
          {(
            [
              ["like", "Me gustó"],
              ["dislike", "No es para mí"],
            ] as [Rating, string][]
          ).map(([value, label]) => (
            <button key={value} type="button" aria-pressed={rating === value} onClick={() => onRate(lot.id, rating === value ? null : value)}>
              {label}
            </button>
          ))}
        </div>
      </li>
    )
  }

  if (!tried.length) {
    return (
      <section className="k-taste k-mine-taste" aria-labelledby="k-mine-taste">
        <header className="k-taste-intro">
          <h3 id="k-mine-taste" className="k-co-label">
            Tu gusto
          </h3>
          <p className="k-mine-aside">Cuando pruebes un café de Kiln, valóralo aquí y te orientamos en la carta.</p>
        </header>
      </section>
    )
  }

  return (
    <section className="k-taste k-mine-taste" aria-labelledby="k-mine-taste">
      <header className="k-taste-intro">
        <h3 id="k-mine-taste" className="k-co-label">
          Tu gusto
        </h3>
        <p className="k-taste-promise">Valora lo que has probado y te orientamos.</p>
      </header>

      <div className="k-taste-summary" aria-live="polite">
        {profile ? (
          <>
            <p>{profile.summary}</p>
            <button type="button" className="k-btn-solid k-taste-cta" onClick={() => onShowPicks(profile.picks)}>
              Ver cafés para ti
            </button>
          </>
        ) : (
          <p className="k-taste-nudge">Marca «Me gustó» en al menos un café para dibujar tu perfil.</p>
        )}
      </div>

      {pending.length > 0 && (
        <div className="k-taste-block" aria-labelledby="k-taste-pending">
          <h4 id="k-taste-pending" className="k-co-label">
            Por valorar
          </h4>
          <ul className="k-taste-list">{pending.map(rateRow)}</ul>
        </div>
      )}

      {rated.length > 0 && (
        <div className="k-taste-block k-taste-rated" aria-labelledby="k-taste-rated">
          <h4 id="k-taste-rated" className="k-co-label">
            Ya valorados
          </h4>
          <ul className="k-taste-list">{rated.map(rateRow)}</ul>
        </div>
      )}

      {profile && (pending.length > 0 || rated.length > 0) && (
        <div className="k-taste-footer">
          <button type="button" className="k-btn-solid k-taste-cta" onClick={() => onShowPicks(profile.picks)}>
            Ver cafés para ti
          </button>
        </div>
      )}
    </section>
  )
}

/* ---------- Contraseña con ojo para mostrar / ocultar ---------- */
function PasswordField({
  label,
  value,
  onChange,
  error,
  autoComplete = "current-password",
}: {
  label: string
  value: string
  onChange: (value: string) => void
  error?: string
  autoComplete?: string
}) {
  const id = useId()
  const [visible, setVisible] = useState(false)
  return (
    <div className={`k-field k-field-password ${error ? "is-error" : ""}`}>
      <label htmlFor={id}>{label}</label>
      <div className="k-field-password-row">
        <input
          id={id}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-error` : undefined}
        />
        <button
          type="button"
          className="k-field-eye"
          aria-label={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
          aria-pressed={visible}
          onClick={() => setVisible((v) => !v)}
        >
          {visible ? "Ocultar" : "Ver"}
        </button>
      </div>
      {error && (
        <p id={`${id}-error`} className="k-field-error">
          {error}
        </p>
      )}
    </div>
  )
}

/* ---------- Datos ---------- */
function Details({ session, findAccount, onUpdateAccount, onNotify }: React.ComponentProps<typeof AccountView> & { session: Account }) {
  const [name, setName] = useState(session.name)
  const [email, setEmail] = useState(session.email)
  const [password, setPassword] = useState(session.password ?? "")
  const [address, setAddress] = useState(session.address?.address ?? "")
  const [postal, setPostal] = useState(session.address?.postal ?? "")
  const [city, setCity] = useState(session.address?.city ?? "")
  const [phone, setPhone] = useState(session.address?.phone ?? "")
  const [grind, setGrind] = useState<GrindOption>(session.grind ?? "En grano")
  const [tried, setTried] = useState(false)

  const trimmed = email.trim().toLowerCase()
  const emailTaken = trimmed !== session.email && !!findAccount(trimmed)
  const passwordChanged = password !== (session.password ?? "")
  const errors = {
    name: personNameError(name),
    email: !EMAIL_RE.test(trimmed) ? "Introduce un email válido." : emailTaken ? "Ya hay otra cuenta con este email." : "",
    password: passwordChanged ? newPasswordError(password) : "",
    postal: postal.trim() && !/^\d{5}$/.test(postal.trim()) ? "El código postal tiene 5 cifras." : "",
  }
  const show = (key: keyof typeof errors) => (tried && errors[key]) || undefined

  const save = (e: React.FormEvent) => {
    e.preventDefault()
    setTried(true)
    if (Object.values(errors).some(Boolean)) return
    const hasAddress = [address, postal, city, phone].some((v) => v.trim())
    const saved = onUpdateAccount(session.email, {
      ...session,
      name: name.trim(),
      email: trimmed,
      password,
      grind,
      address: hasAddress
        ? { name: name.trim(), address: address.trim(), postal: postal.trim(), city: city.trim(), phone: phone.trim() }
        : undefined,
    })
    if (saved === false) return
    setTried(false)
    onNotify(passwordChanged ? "Contraseña y datos guardados." : "Datos guardados.")
  }

  return (
    <div className="k-account-details-wrap">
      <form className="k-account-form k-account-details" onSubmit={save} noValidate>
        <section className="k-account-block" aria-labelledby="k-account-identity">
          <div className="k-account-block-head">
            <h2 id="k-account-identity">Cuenta</h2>
            <p>Nombre, email y acceso.</p>
          </div>
          <div className="k-co-fields">
            <Field label="Nombre" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} error={show("name")} />
            <Field label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} error={show("email")} />
            <PasswordField
              label="Contraseña"
              value={password}
              onChange={setPassword}
              error={show("password")}
              autoComplete="new-password"
            />
          </div>
        </section>

        <section className="k-account-block" aria-labelledby="k-account-address">
          <div className="k-account-block-head">
            <h2 id="k-account-address">Dirección de envío</h2>
            <p>La usamos en pedidos y suscripciones.</p>
          </div>
          <div className="k-co-fields">
            <Field label="Dirección" autoComplete="street-address" value={address} onChange={(e) => setAddress(e.target.value)} />
            <div className="k-co-row">
              <Field label="Código postal" inputMode="numeric" autoComplete="postal-code" value={postal} onChange={(e) => setPostal(e.target.value)} error={show("postal")} />
              <Field label="Ciudad" autoComplete="address-level2" value={city} onChange={(e) => setCity(e.target.value)} />
            </div>
            <Field label="Teléfono" type="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
        </section>

        <section className="k-account-block" aria-labelledby="k-account-prefs">
          <div className="k-account-block-head">
            <h2 id="k-account-prefs">Preferencias</h2>
            <p>Cómo te llega el café por defecto.</p>
          </div>
          <div className="k-co-fields">
            <div className="k-field k-field-select">
              <span className="k-field-label">Molienda preferida</span>
              <TextSelect label="Molienda preferida" value={grind} options={GRIND_OPTIONS.map((g) => ({ value: g.id, label: g.id }))} onChange={(v) => setGrind(v as GrindOption)} />
            </div>
          </div>
        </section>

        <button type="submit" className="k-btn-solid">
          Guardar cambios
        </button>
      </form>

      <PaymentMethods session={session} onUpdateAccount={onUpdateAccount} onNotify={onNotify} />
    </div>
  )
}

/* ---------- Métodos de pago guardados ---------- */
function PaymentMethods({
  session,
  onUpdateAccount,
  onNotify,
}: {
  session: Account
  onUpdateAccount: (previousEmail: string, account: Account) => boolean | void
  onNotify: (message: string) => void
}) {
  const cards = accountCards(session)
  const [mode, setMode] = useState<"list" | "add" | "edit">("list")
  const [editing, setEditing] = useState<SavedCard | null>(null)
  const [holder, setHolder] = useState("")
  const [number, setNumber] = useState("")
  const [exp, setExp] = useState("")
  const [cvc, setCvc] = useState("")
  const [tried, setTried] = useState(false)

  const openAdd = () => {
    setEditing(null)
    setHolder("")
    setNumber("")
    setExp("")
    setCvc("")
    setTried(false)
    setMode("add")
  }

  const openEdit = (card: SavedCard) => {
    setEditing(card)
    setHolder(card.holder)
    setNumber("")
    setExp(card.exp)
    setCvc("")
    setTried(false)
    setMode("edit")
  }

  const cancelForm = () => {
    setMode("list")
    setEditing(null)
    setTried(false)
  }

  const errors =
    mode === "edit" && !number.replace(/\D/g, "")
      ? {
          ...cardFieldErrors("4242424242424242", exp, cvc || "123", holder),
          number: "",
          cvc: "",
        }
      : cardFieldErrors(number, exp, cvc, holder)

  const persist = (next: Account, message: string) => {
    const ok = onUpdateAccount(session.email, next)
    if (ok === false) return
    onNotify(message)
    cancelForm()
  }

  const submitCard = (e: React.FormEvent) => {
    e.preventDefault()
    setTried(true)
    if (Object.values(errors).some(Boolean)) return
    if (mode === "edit" && editing) {
      const digits = number.replace(/\D/g, "")
      const card: SavedCard = digits
        ? buildSavedCard(holder, number, exp, editing.id)
        : { ...editing, holder: holder.trim(), exp }
      persist(upsertAccountCard(session, card), "Tarjeta actualizada.")
      return
    }
    persist(upsertAccountCard(session, buildSavedCard(holder, number, exp)), "Tarjeta guardada.")
  }

  const remove = (id: string) => {
    persist(removeAccountCard(session, id), "Tarjeta eliminada.")
  }

  return (
    <section className="k-account-payments" aria-labelledby="k-account-payments-title">
      <div className="k-account-payments-head">
        <h2 id="k-account-payments-title">Métodos de pago</h2>
        <p>Tarjetas guardadas para suscripciones y pedidos.</p>
      </div>

      {mode === "list" ? (
        <>
          {cards.length === 0 ? (
            <p className="k-account-payments-empty">Aún no tienes tarjetas guardadas.</p>
          ) : (
            <ul className="k-account-card-list">
              {cards.map((card) => (
                <li key={card.id}>
                  <div>
                    <strong>{cardLabel(card)}</strong>
                    <span>
                      {card.holder} · caduca {card.exp}
                    </span>
                  </div>
                  <div className="k-account-card-actions">
                    <button type="button" className="k-text-link" onClick={() => openEdit(card)}>
                      Editar
                    </button>
                    <button type="button" className="k-text-link is-danger" onClick={() => remove(card.id)}>
                      Eliminar
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <button type="button" className="k-btn-solid k-account-add-card" onClick={openAdd}>
            Añadir tarjeta
          </button>
        </>
      ) : (
        <form className="k-account-form k-account-card-form" onSubmit={submitCard} noValidate>
          <p className="k-account-card-form-title">{mode === "edit" ? "Editar tarjeta" : "Añadir tarjeta"}</p>
          <div className="k-co-fields">
            <Field
              label="Titular"
              autoComplete="cc-name"
              value={holder}
              onChange={(e) => setHolder(e.target.value)}
              error={tried ? errors.holder || undefined : undefined}
            />
            <Field
              label={mode === "edit" ? "Número (dejar vacío para no cambiarlo)" : "Número de tarjeta"}
              autoComplete="cc-number"
              inputMode="numeric"
              placeholder={mode === "edit" && editing ? `···· ${editing.last4}` : "0000 0000 0000 0000"}
              value={number}
              onChange={(e) => setNumber(formatCardNumber(e.target.value))}
              error={tried ? errors.number || undefined : undefined}
            />
            <div className="k-co-row">
              <Field
                label="Caducidad"
                autoComplete="cc-exp"
                inputMode="numeric"
                placeholder="MM/AA"
                value={exp}
                onChange={(e) => setExp(formatExp(e.target.value))}
                error={tried ? errors.exp || undefined : undefined}
              />
              {mode === "add" && (
                <Field
                  label="CVC"
                  autoComplete="cc-csc"
                  inputMode="numeric"
                  maxLength={4}
                  value={cvc}
                  onChange={(e) => setCvc(e.target.value.replace(/\D/g, ""))}
                  error={tried ? errors.cvc || undefined : undefined}
                />
              )}
            </div>
          </div>
          <button type="submit" className="k-btn-solid">
            {mode === "edit" ? "Guardar cambios" : "Guardar tarjeta"}
          </button>
          <button type="button" className="k-text-link" onClick={cancelForm}>
            — Cancelar
          </button>
        </form>
      )}
    </section>
  )
}
