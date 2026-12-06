"use client"

import React, { Suspense, lazy, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { flushSync } from "react-dom"
import { KilnWordmark } from "./Brand"
import {
  BAG_SIZES,
  COFFEE_LOTS,
  OBJECTS,
  PRODUCERS,
  stockOf,
  type KilnObject,
  type Producer,
  type BagSizeOption,
  type CoffeeLot,
  type GrindOption,
} from "./data"
import { formatEur, type ActiveSubscription, type CartItem, type SubTab, type ViewName } from "./Components"
import { HomeView, NewArrivalsView, ProductDetailView, ShopView } from "./Views"
import {
  CartDrawer,
  CheckoutView,
  DEMO_ACCOUNT,
  loadAccounts,
  loadSessionEmail,
  persistAccounts,
  persistSessionEmail,
  upsertAccountCard,
  type Account,
  type DeliveryMethod,
} from "./Checkout"
import {
  EMPTY_MY_COFFEES,
  demoSubscription,
  loadMyCoffees,
  loadOrders,
  loadRatings,
  loadSubs,
  persistMyCoffees,
  persistOrders,
  persistRatings,
  persistSubs,
  subStillCovers,
  type AccountTab,
  type MyCoffees,
  type Order,
  type Rating,
} from "./accountStore"
import type { MethodId } from "./Brew"
import { PrepareView } from "./Brew"
import { OriginView } from "./Origin"
import { ObjectsView, ObjectDetailView } from "./Objects"
import { SubscriptionsView } from "./Subscriptions"
import {
  HistoryView,
  VisitView,
  WholesaleView,
  ShippingView,
  ReturnsView,
  FaqView,
  ContactView,
} from "./Pages"

/* Solo Cuenta sigue lazy: el footer/menú ya traen sus vistas listas para el velo. */
const AccountView = lazy(() => import("./Account").then((m) => ({ default: m.AccountView })))

const prefetchAccount = () => {
  void import("./Account")
}

type ViewTransitionDocument = Document & {
  startViewTransition?: (update: () => void) => { finished: Promise<void>; ready: Promise<void> }
}

const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches

const VIEW_COVER_MS = 140
const VIEW_REVEAL_MS = 200
const VIEW_EASE = "cubic-bezier(0.65, 0, 0.35, 1)"

const getViewVeil = () => document.querySelector<HTMLElement>(".k-view-veil")

const waitAnim = (anim: Animation | null | undefined) =>
  anim ? anim.finished.catch(() => undefined) : Promise.resolve()

/** Cubre toda la pantalla con negro (menú/footer incluidos). */
const coverWithVeil = async () => {
  const veil = getViewVeil()
  if (!veil || prefersReducedMotion()) return
  veil.getAnimations().forEach((a) => a.cancel())
  veil.classList.add("is-active")
  await waitAnim(
    veil.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: VIEW_COVER_MS,
      easing: VIEW_EASE,
      fill: "forwards",
    })
  )
}

/** True mientras Suspense aún muestra el fallback (vistas lazy). */
const mainStillLoading = (main: HTMLElement) => !!main.querySelector(":scope > .k-view-fallback")

/** Espera al contenido real bajo el velo (chunks lazy del footer/menú). */
const waitForMainReady = () =>
  new Promise<void>((resolve) => {
    let tries = 0
    const tick = () => {
      const main = document.querySelector<HTMLElement>(".k-main")
      if (!main || !mainStillLoading(main) || tries >= 120) {
        resolve()
        return
      }
      tries += 1
      window.requestAnimationFrame(tick)
    }
    window.requestAnimationFrame(tick)
  })

/** Retira el velo y deja ver la nueva vista. */
const revealFromVeil = async () => {
  const veil = getViewVeil()
  if (!veil || prefersReducedMotion()) {
    veil?.classList.remove("is-active")
    if (veil) veil.style.opacity = ""
    return
  }
  veil.getAnimations().forEach((a) => a.cancel())
  await waitAnim(
    veil.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: VIEW_REVEAL_MS,
      easing: VIEW_EASE,
      fill: "forwards",
    })
  )
  veil.classList.remove("is-active")
  veil.style.opacity = ""
  veil.getAnimations().forEach((a) => a.cancel())
}

/** Primera pintura: revelado suave sin cover (ya estamos en negro). */
const playFirstEnter = async () => {
  if (prefersReducedMotion()) return
  const veil = getViewVeil()
  if (!veil) return
  veil.classList.add("is-active")
  veil.style.opacity = "1"
  await waitForMainReady()
  await revealFromVeil()
}

const normalizeSearch = (value: string) =>
  value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()

/** Secciones y ayudas del sitio (además de café, objetos y productores). */
const SITE_PAGES: {
  id: string
  title: string
  meta: string
  keywords: string
  view: ViewName
  gift?: boolean
}[] = [
  { id: "home", title: "Inicio", meta: "Sección", keywords: "inicio home portada", view: "home" },
  { id: "news", title: "Novedades", meta: "Sección", keywords: "novedades temporada nuevos lotes", view: "news" },
  { id: "shop", title: "Café", meta: "Sección", keywords: "cafe carta tienda comprar granos", view: "shop" },
  { id: "objects", title: "Objetos", meta: "Sección", keywords: "objetos accesorios utensilios", view: "objects" },
  {
    id: "subscriptions",
    title: "Suscripciones",
    meta: "Sección",
    keywords: "suscripcion cafe mensual entrega",
    view: "subscriptions",
  },
  {
    id: "gifts",
    title: "Regalos",
    meta: "Sección",
    keywords: "regalo regalos gift tarjeta presente caja temporada box",
    view: "subscriptions",
    gift: true,
  },
  { id: "origin", title: "Origen", meta: "Sección", keywords: "origen finca productores", view: "origin" },
  { id: "studio", title: "Historia", meta: "Sección", keywords: "historia kiln estudio marca", view: "studio" },
  { id: "brew", title: "Preparar", meta: "Sección", keywords: "preparar receta brew metodo", view: "brew" },
  { id: "visit", title: "Visítanos", meta: "Sección", keywords: "visitar gracia tienda local barcelona", view: "visit" },
  {
    id: "wholesale",
    title: "Profesionales",
    meta: "Sección",
    keywords: "profesionales horeca mayorista wholesale",
    view: "wholesale",
  },
  { id: "account", title: "Cuenta", meta: "Sección", keywords: "cuenta perfil pedidos mis cafes", view: "account" },
  { id: "shipping", title: "Envíos", meta: "Ayuda", keywords: "envios entrega shipping portes", view: "shipping" },
  { id: "returns", title: "Devoluciones", meta: "Ayuda", keywords: "devoluciones cambio return", view: "returns" },
  {
    id: "faq",
    title: "Preguntas frecuentes",
    meta: "Ayuda",
    keywords: "faq preguntas frecuentes ayuda",
    view: "faq",
  },
  { id: "contact", title: "Contacto", meta: "Ayuda", keywords: "contacto email escribir", view: "contact" },
]

type GiftKindId = "card" | "subscription" | "box"

/** Productos concretos de Regalos (tarjeta, suscripción, caja). */
const GIFT_ITEMS: {
  id: string
  title: string
  meta: string
  keywords: string
  giftKind: GiftKindId
}[] = [
  {
    id: "gift-card",
    title: "Tarjeta regalo",
    meta: "Regalo · email",
    keywords: "tarjeta regalo gift card vale email presente",
    giftKind: "card",
  },
  {
    id: "gift-subscription",
    title: "Suscripción regalo",
    meta: "Regalo · 3 / 6 / 12 meses",
    keywords: "suscripcion regalo cafe meses tostado presente",
    giftKind: "subscription",
  },
  {
    id: "gift-box",
    title: "Caja de temporada",
    meta: "Regalo · tres cafés",
    keywords: "caja temporada regalo box pack tres cafes bolsas presente",
    giftKind: "box",
  },
]

type SearchHit =
  | { kind: "lot"; key: string; title: string; meta: string; score: number; lot: CoffeeLot }
  | { kind: "object"; key: string; title: string; meta: string; score: number; obj: KilnObject }
  | { kind: "producer"; key: string; title: string; meta: string; score: number; producer: Producer }
  | {
      kind: "page"
      key: string
      title: string
      meta: string
      score: number
      view: ViewName
      gift?: boolean
      giftKind?: GiftKindId
    }

const SEARCH_STOPWORDS = new Set(["de", "del", "la", "el", "los", "las", "un", "una", "y", "o", "en", "al", "a", "para", "con", "por", "the", "of"])

const scoreMatch = (q: string, title: string, haystack: string) => {
  const t = normalizeSearch(title)
  const h = normalizeSearch(haystack)
  const tokens = q.split(/\s+/).filter((token) => token && !SEARCH_STOPWORDS.has(token))
  if (!tokens.length) return 0
  // Todas las palabras útiles deben aparecer en el texto indexado
  if (!tokens.every((token) => h.includes(token))) return 0
  if (tokens.every((token) => t.includes(token))) {
    if (t.startsWith(tokens[0])) return 3
    return 2
  }
  return 1
}

const buildSearchHits = (rawQuery: string): SearchHit[] => {
  const q = normalizeSearch(rawQuery.trim())
  if (!q) return []
  const hits: SearchHit[] = []

  for (const lot of COFFEE_LOTS) {
    const score = scoreMatch(
      q,
      lot.name,
      `${lot.name} ${lot.subtitle} ${lot.origin} ${lot.country} ${lot.region} ${lot.producer} ${lot.notes.join(" ")} ${lot.variety} ${lot.process} ${lot.roast} ${lot.category} cafe grano`
    )
    if (score)
      hits.push({
        kind: "lot",
        key: `lot-${lot.id}`,
        title: lot.name,
        meta: `Café · ${lot.origin} · ${lot.process}`,
        score,
        lot,
      })
  }

  for (const obj of OBJECTS) {
    const score = scoreMatch(
      q,
      obj.name,
      `${obj.id} ${obj.name} ${obj.collab ?? ""} ${obj.material} ${obj.origin} ${obj.dimensions} ${obj.text} objeto accesorio`
    )
    if (score)
      hits.push({
        kind: "object",
        key: `obj-${obj.id}`,
        title: obj.name,
        meta: `Objeto · ${formatEur(obj.price)} · ${obj.material}`,
        score,
        obj,
      })
  }

  for (const producer of PRODUCERS) {
    const score = scoreMatch(
      q,
      producer.name,
      `${producer.id} ${producer.name} ${producer.country} ${producer.region} origen finca productor`
    )
    if (score)
      hits.push({
        kind: "producer",
        key: `prod-${producer.id}`,
        title: producer.name,
        meta: `Origen · ${producer.region}, ${producer.country}`,
        score,
        producer,
      })
  }

  for (const page of SITE_PAGES) {
    const score = scoreMatch(q, page.title, `${page.title} ${page.keywords} ${page.meta}`)
    if (score)
      hits.push({
        kind: "page",
        key: `page-${page.id}`,
        title: page.title,
        meta: page.meta,
        score,
        view: page.view,
        gift: page.gift,
      })
  }

  for (const gift of GIFT_ITEMS) {
    const score = scoreMatch(q, gift.title, `${gift.title} ${gift.keywords} ${gift.meta} regalos`)
    if (score)
      hits.push({
        kind: "page",
        key: `gift-${gift.id}`,
        title: gift.title,
        meta: gift.meta,
        score,
        view: "subscriptions",
        gift: true,
        giftKind: gift.giftKind,
      })
  }

  return hits.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title, "es")).slice(0, 12)
}

/* Test de la home: preparación y gusto → un café disponible de la carta */
type MatchBrew = "filtro" | "espresso" | "prensa"
type MatchFlavor = "floral" | "fruta" | "cacao"
const MATCH_BREWS: [MatchBrew, string][] = [
  ["filtro", "Filtro"],
  ["espresso", "Espresso"],
  ["prensa", "Prensa"],
]
const MATCH_FLAVORS: [MatchFlavor, string][] = [
  ["floral", "Floral"],
  ["fruta", "Frutal"],
  ["cacao", "Cacao"],
]
const CACAO_RE = /cacao|chocolate|caramelo|avellana|almendra|toffee|nuez|melaza|praliné/i
const FRUIT_RE = /fresa|frambuesa|grosella|cereza|mango|maracuy|albaric|melocot|nectarina|ciruela|mora|arándano|piña|uva|naranja|mandarina|pomelo|limón|lima|manzana|pera|granada|frutos/i
const FLORAL_RE = /flor|jazmín|azahar|rosa|lavanda|bergamota|hibisco|té/i
const PROCESS_NOUN: Record<CoffeeLot["process"], string> = {
  Lavado: "lavado",
  Natural: "natural",
  "Honey / Semilavado": "honey",
  "Maceración carbónica": "proceso carbónico",
  Ensamblaje: "ensamblaje",
}
const BREW_NOUN: Record<MatchBrew, string> = {
  filtro: "el filtro",
  espresso: "el espresso",
  prensa: "la prensa",
}

function matchCoffee(brew: MatchBrew, flavor: MatchFlavor) {
  const roastFit = (lot: CoffeeLot) =>
    brew === "filtro"
      ? { Filtro: 3, Omnitueste: 2, Espresso: 0 }[lot.roast]
      : brew === "espresso"
        ? { Espresso: 3, Omnitueste: 2, Filtro: 0 }[lot.roast]
        : { Omnitueste: 3, Espresso: 2, Filtro: 1 }[lot.roast]
  const tasteFit = (lot: CoffeeLot) => {
    const { floral, acidity, sweetness, body } = lot.sensory
    if (flavor === "floral") return floral
    if (flavor === "cacao") return lot.notes.filter((n) => CACAO_RE.test(n)).length * 3 + body * 0.6 - acidity * 0.4
    return (lot.notes.some((n) => FRUIT_RE.test(n)) ? 5 : 0) + acidity * 0.5 + sweetness * 0.3 - floral * 0.2
  }
  const score = (lot: CoffeeLot) => roastFit(lot) * 3 + tasteFit(lot)
  const pool = COFFEE_LOTS.filter((l) => l.category !== "Formatos" && stockOf(l) !== "soldout")
  const ranked = [...pool].sort((a, b) => score(b) - score(a))
  const lot = ranked[0]
  const alts = ranked.slice(1, 3)
  const process = PROCESS_NOUN[lot.process]
  // La frase cita primero las notas que responden a lo elegido
  const re = flavor === "floral" ? FLORAL_RE : flavor === "cacao" ? CACAO_RE : FRUIT_RE
  const notes = [...lot.notes.filter((n) => re.test(n)), ...lot.notes.filter((n) => !re.test(n))]
  const tasting = `${notes[0].toLowerCase()} y ${notes[1].toLowerCase()} en taza`
  const why =
    flavor === "cacao"
      ? `Te proponemos este ${process} para ${BREW_NOUN[brew]}: ${tasting}.`
      : `Te proponemos este ${process} ${flavor === "floral" ? "floral" : "frutal"} para ${BREW_NOUN[brew]}: ${tasting}.`
  return { lot, why, alts }
}

export default function KilnApp() {
  const [view, setView] = useState<ViewName>("home")
  const [shopCategory, setShopCategory] = useState<string>("Todos")
  const [selectedLot, setSelectedLot] = useState<CoffeeLot>(COFFEE_LOTS[0])
  // Vista desde la que se abrió la ficha, para que «Volver» regrese allí
  const [lotOrigin, setLotOrigin] = useState<"shop" | "news">("shop")
  const [selectedObject, setSelectedObject] = useState<KilnObject>(OBJECTS[0])
  const [newsletterEmail, setNewsletterEmail] = useState<string>("")
  const [newsletterState, setNewsletterState] = useState<"idle" | "error" | "done">("idle")
  // Café filtrado por los lotes de un productor (desde Origen)
  const [shopProducer, setShopProducer] = useState<Producer | null>(null)
  const [subTab, setSubTab] = useState<SubTab>("personal")
  const [giftKind, setGiftKind] = useState<GiftKindId>("card")
  const [subsReturnTo, setSubsReturnTo] = useState<ViewName>("account")
  // «Cafés para ti» desde el perfil de sabor
  const [shopPicks, setShopPicks] = useState<string[] | null>(null)
  // Último café visto: receta por defecto en Preparar
  const [lastLotId, setLastLotId] = useState<string | null>(null)

  const [cart, setCart] = useState<CartItem[]>([])
  const [cartOpen, setCartOpen] = useState<boolean>(false)
  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>("shipping")

  // Cuentas en localStorage; sesión de pestaña en sessionStorage (aguanta F5, cae al cerrar).
  const [accounts, setAccounts] = useState<Account[]>(() => loadAccounts())
  const [sessionEmail, setSessionEmail] = useState<string | null>(() => loadSessionEmail())
  const session = accounts.find((a) => a.email === sessionEmail) ?? null
  useEffect(() => persistAccounts(accounts), [accounts])
  useEffect(() => persistSessionEmail(sessionEmail), [sessionEmail])

  // Pedidos y valoraciones por cuenta (simulados en el navegador)
  const [orders, setOrders] = useState<Record<string, Order[]>>(() => loadOrders())
  const [ratings, setRatings] = useState<Record<string, Record<string, Rating>>>(() => loadRatings())
  useEffect(() => persistOrders(orders), [orders])
  useEffect(() => persistRatings(ratings), [ratings])

  // Mis cafés por cuenta; guardar sin sesión espera a que se entre
  const [myCoffees, setMyCoffees] = useState<Record<string, MyCoffees>>(() => loadMyCoffees())
  useEffect(() => persistMyCoffees(myCoffees), [myCoffees])
  const [pendingSave, setPendingSave] = useState<string | null>(null)
  const [accountEntryTab, setAccountEntryTab] = useState<AccountTab>("subscription")
  const mine = (sessionEmail && myCoffees[sessionEmail]) || EMPTY_MY_COFFEES
  const updateMine = (email: string, change: (current: MyCoffees) => MyCoffees) =>
    setMyCoffees((prev) => ({ ...prev, [email]: change(prev[email] ?? EMPTY_MY_COFFEES) }))
  const addSaved = (email: string, lotId: string) =>
    updateMine(email, (m) => (m.saved.includes(lotId) ? m : { ...m, saved: [lotId, ...m.saved] }))

  // Historial de suscripciones por cuenta (activas y canceladas)
  const [subsByEmail, setSubsByEmail] = useState<Record<string, ActiveSubscription[]>>(() => loadSubs())
  useEffect(() => persistSubs(subsByEmail), [subsByEmail])
  const mySubscriptions = sessionEmail ? (subsByEmail[sessionEmail] ?? []) : []
  const activeSub = mySubscriptions.find((s) => subStillCovers(s)) ?? null
  const patchSub = (subId: string, patch: Partial<ActiveSubscription> | ((s: ActiveSubscription) => ActiveSubscription)) => {
    if (!sessionEmail) return
    setSubsByEmail((prev) => ({
      ...prev,
      [sessionEmail]: (prev[sessionEmail] ?? []).map((s) => {
        if (s.id !== subId) return s
        return typeof patch === "function" ? patch(s) : { ...s, ...patch }
      }),
    }))
  }
  const addSubscription = (sub: ActiveSubscription, email = sessionEmail) => {
    const target = email?.trim().toLowerCase()
    if (!target) return false
    setSubsByEmail((prev) => {
      const list = prev[target] ?? []
      return { ...prev, [target]: [{ ...sub, status: "Activa" as const, endsOn: undefined }, ...list] }
    })
    return true
  }
  useEffect(() => {
    if (sessionEmail !== DEMO_ACCOUNT.email) return
    setSubsByEmail((prev) => (prev[DEMO_ACCOUNT.email]?.length ? prev : { ...prev, [DEMO_ACCOUNT.email]: [demoSubscription()] }))
  }, [sessionEmail])
  // Alguna suscripción que aún cubre el periodo → 12 % en tienda
  const isMember = mySubscriptions.some((s) => subStillCovers(s))

  // Buscador del menú (Cmd+K enfoca el campo) y Asistente Sensorial
  const [quickQuery, setQuickQuery] = useState<string>("")
  const [searchIndex, setSearchIndex] = useState<number>(0)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const focusSearchOnOpen = useRef(false)
  const [matcherOpen, setMatcherOpen] = useState<boolean>(false)
  const [matcherBrew, setMatcherBrew] = useState<MatchBrew | null>(null)
  const [matcherFlavor, setMatcherFlavor] = useState<MatchFlavor | null>(null)

  // Toast con opción Deshacer (Heurística de Nielsen #3)
  const [toast, setToast] = useState<{ message: string; undo?: () => void; leaving?: boolean } | null>(null)
  const toastTimers = useRef<number[]>([])
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false)
  const overlayOpen = cartOpen || matcherOpen || mobileMenuOpen

  useEffect(() => {
    if (!overlayOpen) return
    const previous = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => {
      document.body.style.overflow = previous
    }
  }, [overlayOpen])

  useEffect(() => {
    if (!mobileMenuOpen) {
      setQuickQuery("")
      setSearchIndex(0)
      return
    }
    if (!focusSearchOnOpen.current) return
    focusSearchOnOpen.current = false
    setSearchIndex(0)
    window.requestAnimationFrame(() => searchInputRef.current?.focus())
  }, [mobileMenuOpen])

  // Coloca cada ficha en su cabecera antes de que el navegador llegue a
  // mostrarla, incluso si el café se abrió desde el final del catálogo.
  useLayoutEffect(() => {
    if (view === "product") window.scrollTo({ top: 0, behavior: "instant" })
  }, [view, selectedLot.id])

  // Atajo de teclado Cmd+K / Ctrl+K y Escape (Heurística de Nielsen #7)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        focusSearchOnOpen.current = true
        setMobileMenuOpen(true)
        window.requestAnimationFrame(() => searchInputRef.current?.focus())
      } else if (e.key === "Escape") {
        setMatcherOpen(false)
        setCartOpen(false)
        setMobileMenuOpen(false)
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [])

  const showToast = (message: string, undo?: () => void) => {
    toastTimers.current.forEach((id) => window.clearTimeout(id))
    setToast({ message, undo, leaving: false })
    const reduce = prefersReducedMotion()
    const hold = reduce ? 1600 : 2800
    const fade = reduce ? 0 : 750
    const leave = window.setTimeout(() => {
      setToast((prev) => (prev?.message === message ? { ...prev, leaving: true } : prev))
    }, hold)
    const done = window.setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev))
    }, hold + fade)
    toastTimers.current = [leave, done]
  }

  /* Cambio de vista: velo negro (cover → swap → reveal). Morfismo solo en foto de lote. */
  const viewNavLock = useRef(false)

  useEffect(() => {
    void playFirstEnter()
  }, [])

  const runViewChange = (update: () => void, shared?: HTMLElement | null, suppress?: HTMLElement | null, anchor?: string) => {
    const land = () => {
      const target = anchor ? document.getElementById(anchor) : null
      if (target) target.scrollIntoView({ behavior: "auto", block: "start" })
      else window.scrollTo({ top: 0, left: 0, behavior: "auto" })
    }
    const doc = document as ViewTransitionDocument
    const reduce = prefersReducedMotion()
    // View Transitions solo con morfismo compartido (foto de lote → ficha).
    const useSharedVt =
      !!shared && !!doc.startViewTransition && !reduce && !anchor && document.visibilityState === "visible"

    if (useSharedVt) {
      if (suppress) suppress.style.viewTransitionName = "none"
      shared!.style.viewTransitionName = "k-lot-media"
      const transition = doc.startViewTransition(() => {
        flushSync(update)
        land()
      })
      transition.ready.catch(() => {})
      transition.finished.finally(() => {
        if (shared) shared.style.viewTransitionName = ""
      })
      return
    }

    if (reduce) {
      flushSync(update)
      land()
      return
    }

    if (viewNavLock.current) return
    viewNavLock.current = true
    void (async () => {
      try {
        await coverWithVeil()
        flushSync(update)
        land()
        await waitForMainReady()
        // Un frame para que el layout asiente bajo el negro
        await new Promise<void>((r) => window.requestAnimationFrame(() => r()))
        await revealFromVeil()
      } finally {
        viewNavLock.current = false
      }
    })()
  }

  const navigateTo = (
    target: ViewName,
    category = "Todos",
    options: { producer?: Producer | null; picks?: string[] | null; anchor?: string } = {}
  ) => {
    runViewChange(
      () => {
        setShopCategory(category)
        setShopProducer(options.producer ?? null)
        setShopPicks(options.picks ?? null)
        setView(target)
        setMobileMenuOpen(false)
        setCartOpen(false)
      },
      null,
      null,
      options.anchor
    )
  }

  const navigateWithTransition = (target: ViewName, category = "Todos") => {
    if (target === view && category === shopCategory && !shopProducer && !shopPicks) {
      setMobileMenuOpen(false)
      return
    }
    navigateTo(target, category)
  }

  // Tarjeta visible pulsada: su imagen crece hasta el recuadro de la ficha
  const visibleStage = (selector: string) =>
    Array.from(document.querySelectorAll<HTMLElement>(selector)).find((el) => {
      const r = el.getBoundingClientRect()
      return r.bottom > 0 && r.top < window.innerHeight
    })

  const openLotDetail = (lot: CoffeeLot) => {
    runViewChange(
      () => {
        if (view === "news" || view === "shop") setLotOrigin(view)
        setSelectedLot(lot)
        setLastLotId(lot.id)
        setView("product")
        setMobileMenuOpen(false)
        setCartOpen(false)
      },
      visibleStage(`[data-lot-id="${lot.id}"] .k-lot-stage`),
      document.querySelector<HTMLElement>(".k-pdp2-frame")
    )
  }

  const openObject = (obj: KilnObject) => {
    runViewChange(
      () => {
        setSelectedObject(obj)
        setView("object")
        setMobileMenuOpen(false)
        setCartOpen(false)
      },
      visibleStage(`[data-object-id="${obj.id}"] .k-lot-stage`),
      document.querySelector<HTMLElement>(".k-pdp2-frame")
    )
  }

  // Los objetos van a la misma cesta; `origin` guarda el material para la cesta y el checkout
  const handleAddObject = (obj: KilnObject) => {
    const key = `obj-${obj.id}`
    setCart((prev) =>
      prev.some((i) => i.key === key)
        ? prev.map((i) => (i.key === key ? { ...i, qty: i.qty + 1 } : i))
        : [
            ...prev,
            {
              key,
              lotId: obj.id,
              kind: "object",
              name: obj.name,
              origin: obj.material,
              tone: "ivory",
              no: "OBJ",
              size: "250g",
              grind: "En grano",
              purchaseMode: "puntual",
              unitPrice: obj.price,
              qty: 1,
              image: obj.photos[0],
            },
          ]
    )
  }

  const meetProducer = (producer: Producer) => navigateTo("origin", "Todos", { anchor: `productor-${producer.id}` })

  const priceFor = (lot: CoffeeLot, size: BagSizeOption, purchaseMode: CartItem["purchaseMode"]) => {
    const sizeObj = BAG_SIZES.find((s) => s.id === size) ?? BAG_SIZES[0]
    const raw = Math.round(lot.price250 * sizeObj.multiplier * 100) / 100
    // Suscripción o miembro con suscripción activa: 12% de descuento
    return purchaseMode === "suscripcion" || isMember ? Math.round(raw * 0.88 * 100) / 100 : raw
  }

  const changeQty = (key: string, delta: number) =>
    setCart((prev) => prev.map((i) => (i.key === key ? { ...i, qty: Math.max(1, i.qty + delta) } : i)))

  const removeItem = (key: string) => setCart((prev) => prev.filter((i) => i.key !== key))

  // Cambiar tamaño o molienda desde la cesta: recalcula precio y fusiona líneas iguales
  const updateCartItem = (key: string, patch: { size?: BagSizeOption; grind?: GrindOption }) =>
    setCart((prev) => {
      const item = prev.find((i) => i.key === key)
      const lot = item && COFFEE_LOTS.find((l) => l.id === item.lotId)
      if (!item || !lot) return prev
      const size = patch.size ?? item.size
      const grind = patch.grind ?? item.grind
      const nextKey = `${lot.id}-${size}-${grind}-${item.purchaseMode}`
      if (nextKey !== key && prev.some((i) => i.key === nextKey)) {
        return prev.filter((i) => i.key !== key).map((i) => (i.key === nextKey ? { ...i, qty: i.qty + item.qty } : i))
      }
      return prev.map((i) => (i.key === key ? { ...i, key: nextKey, size, grind, unitPrice: priceFor(lot, size, item.purchaseMode) } : i))
    })

  const openSubscriptions = (from?: ViewName, focusGuide = false) => {
    if (view !== "subscriptions") setSubsReturnTo(from ?? view)
    setSubTab("personal")
    // Desde Cuenta → FAQ: aterrizar en #k-sub-guide (sin View Transition, para que el scroll funcione)
    if (view === "subscriptions") {
      setMobileMenuOpen(false)
      if (focusGuide) {
        window.requestAnimationFrame(() => {
          document.getElementById("k-sub-guide")?.scrollIntoView({ behavior: "smooth", block: "start" })
        })
      } else {
        window.scrollTo({ top: 0, behavior: "smooth" })
      }
      return
    }
    runViewChange(
      () => {
        setSubTab("personal")
        setView("subscriptions")
        setMobileMenuOpen(false)
        setCartOpen(false)
      },
      null,
      null,
      focusGuide ? "k-sub-guide" : undefined,
    )
  }

  const backFromSubscriptions = () => {
    const target = subsReturnTo === "subscriptions" ? "account" : subsReturnTo
    if (target === "account") setAccountEntryTab("subscription")
    navigateWithTransition(target)
  }

  const handleAddToCart = (
    lot: CoffeeLot,
    size: BagSizeOption,
    grind: GrindOption,
    qty = 1,
    purchaseMode: "puntual" | "suscripcion" = "puntual",
    cadenceWeeks?: number,
    options?: { silent?: boolean }
  ) => {
    if (stockOf(lot) === "soldout") return
    const unitPrice = priceFor(lot, size, purchaseMode)
    const key = `${lot.id}-${size}-${grind}-${purchaseMode}`

    const prevSnapshot = [...cart]
    setCart((prev) => {
      const existing = prev.find((i) => i.key === key)
      if (existing) {
        return prev.map((i) => (i.key === key ? { ...i, qty: i.qty + qty } : i))
      }
      return [
        ...prev,
        {
          key,
          lotId: lot.id,
          name: lot.name,
          origin: lot.origin,
          tone: lot.tone,
          no: lot.no,
          size,
          grind,
          purchaseMode,
          cadenceWeeks,
          unitPrice,
          qty,
        },
      ]
    })

    // La ficha confirma en el propio botón; el resto de vistas usan el aviso con deshacer
    if (options?.silent) return
    showToast(`Añadido: ${qty} × ${lot.name} (${size}, ${grind})`, () => {
      setCart(prevSnapshot)
    })
  }

  // Si el usuario se suscribe (o pausa) con productos en la cesta, los precios se recalculan
  useEffect(() => {
    setCart((prev) =>
      prev.map((item) => {
        const lot = COFFEE_LOTS.find((l) => l.id === item.lotId)
        const sizeObj = BAG_SIZES.find((s) => s.id === item.size)
        if (!lot || !sizeObj || item.purchaseMode === "suscripcion") return item
        const raw = Math.round(lot.price250 * sizeObj.multiplier * 100) / 100
        const unitPrice = isMember ? Math.round(raw * 0.88 * 100) / 100 : raw
        return unitPrice === item.unitPrice ? item : { ...item, unitPrice }
      })
    )
  }, [isMember])

  const cartCount = useMemo(() => cart.reduce((acc, item) => acc + item.qty, 0), [cart])
  const cartSubtotal = useMemo(
    () => cart.reduce((acc, item) => acc + item.unitPrice * item.qty, 0),
    [cart]
  )
  const freeShippingThreshold = 38
  const shippingCost =
    deliveryMethod === "pickup" || cartSubtotal >= freeShippingThreshold || cartSubtotal === 0
      ? 0
      : 3.9
  const cartTotal = cartSubtotal + shippingCost

  // Test de la home: lote principal + alternativas cuando hay dos respuestas
  const matcherPick = useMemo(
    () => (matcherBrew && matcherFlavor ? matchCoffee(matcherBrew, matcherFlavor) : null),
    [matcherBrew, matcherFlavor]
  )
  const openMatcher = () => {
    setMatcherBrew(null)
    setMatcherFlavor(null)
    setMatcherOpen(true)
  }

  // Guardar en mis cafés: con sesión al momento; sin sesión, tras entrar
  const saveCoffee = (lotId: string) => {
    if (sessionEmail) {
      addSaved(sessionEmail, lotId)
      return
    }
    setPendingSave(lotId)
    setAccountEntryTab("mycoffees")
    setMatcherOpen(false)
    navigateWithTransition("account")
  }
  useEffect(() => {
    if (!sessionEmail || !pendingSave) return
    addSaved(sessionEmail, pendingSave)
    setPendingSave(null)
    const lot = COFFEE_LOTS.find((l) => l.id === pendingSave)
    showToast(`${lot?.name ?? "Café"} guardado en mis cafés.`)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionEmail, pendingSave])

  // Receta terminada con sesión: pasa a Usados y se convierte en el ritual
  const recordRecipe = (lotId: string, method: MethodId) => {
    if (!sessionEmail) return
    updateMine(sessionEmail, (m) => ({
      ...m,
      ritual: { lotId, method },
      used: [{ lotId, method, date: new Date().toISOString() }, ...m.used],
    }))
  }

  const quickSearchResults = useMemo(() => buildSearchHits(quickQuery), [quickQuery])

  const openSearchHit = (hit: SearchHit) => {
    setMobileMenuOpen(false)
    if (hit.kind === "lot") {
      openLotDetail(hit.lot)
      return
    }
    if (hit.kind === "object") {
      openObject(hit.obj)
      return
    }
    if (hit.kind === "producer") {
      navigateTo("origin", "Todos", { anchor: `productor-${hit.producer.id}` })
      return
    }
    if (hit.gift) {
      if (view !== "subscriptions") setSubsReturnTo(view)
      setGiftKind(hit.giftKind ?? "card")
      setSubTab("gift")
      navigateWithTransition("subscriptions")
      return
    }
    if (hit.view === "account") setAccountEntryTab("orders")
    if (hit.view === "subscriptions") openSubscriptions()
    else navigateWithTransition(hit.view)
  }

  return (
    <div
      className={`kiln-shell is-dark ${mobileMenuOpen ? "is-menu-open" : ""}`}
    >
      {/* Velo de cambio de vista: cubre → swap → revela */}
      <div className="k-view-veil" aria-hidden="true" />

      {/* 1. NAVBAR: Menú — Marca — Cesta */}
      <header className={`k-topnav ${view === "home" ? "is-overlay" : ""}`}>
        <button
          type="button"
          className="k-topnav-link"
          onClick={() => setMobileMenuOpen(true)}
          onPointerEnter={prefetchAccount}
          onFocus={prefetchAccount}
          aria-expanded={mobileMenuOpen}
          aria-controls="k-side-menu"
        >
          Menú
        </button>

        <button
          type="button"
          className="k-topnav-brand"
          onClick={() => navigateWithTransition("home")}
          aria-label="Ir a inicio de Kiln"
        >
          <KilnWordmark />
        </button>

        <button
          type="button"
          className="k-topnav-link k-topnav-cart"
          onClick={() => setCartOpen(true)}
          aria-label={`Cesta, ${cartCount} ${cartCount === 1 ? "artículo" : "artículos"}`}
        >
          Cesta{cartCount > 0 && <span className="k-topnav-count"> {cartCount}</span>}
        </button>
      </header>

      <div
        className={`k-side-backdrop ${mobileMenuOpen ? "open" : ""}`}
        onClick={() => {
          setMobileMenuOpen(false)
        }}
      />
      <aside
        id="k-side-menu"
        className={`k-side-menu ${mobileMenuOpen ? "open" : ""} ${quickQuery.trim() ? "is-searching" : ""}`}
        aria-label="Menú principal"
        aria-hidden={!mobileMenuOpen}
      >
        <div className="k-side-menu-head">
          <button
            type="button"
            className="k-side-close"
            onClick={() => setMobileMenuOpen(false)}
            tabIndex={mobileMenuOpen ? 0 : -1}
          >
            Cerrar
          </button>
        </div>

        <div className="k-side-body">
          <div className="k-side-search">
            <div className="k-side-search-field">
              <input
                id="kiln-menu-search"
                ref={searchInputRef}
                type="search"
                placeholder="Buscar café…"
                aria-label="Buscar"
                value={quickQuery}
                tabIndex={mobileMenuOpen ? 0 : -1}
                onChange={(e) => {
                  setQuickQuery(e.target.value)
                  setSearchIndex(0)
                }}
                onKeyDown={(e) => {
                  if (!quickSearchResults.length) return
                  if (e.key === "ArrowDown") {
                    e.preventDefault()
                    setSearchIndex((i) => (i + 1) % quickSearchResults.length)
                  } else if (e.key === "ArrowUp") {
                    e.preventDefault()
                    setSearchIndex((i) => (i - 1 + quickSearchResults.length) % quickSearchResults.length)
                  } else if (e.key === "Enter") {
                    e.preventDefault()
                    openSearchHit(quickSearchResults[searchIndex])
                  }
                }}
              />
              {quickQuery && (
                <button type="button" tabIndex={mobileMenuOpen ? 0 : -1} onClick={() => setQuickQuery("")}>
                  Limpiar
                </button>
              )}
            </div>
            {quickQuery.trim() && (quickSearchResults.length ? (
              <div className="k-side-search-results" role="listbox" aria-label={`${quickSearchResults.length} resultados`}>
                {quickSearchResults.map((hit, index) => (
                  <button
                    key={hit.key}
                    type="button"
                    role="option"
                    aria-selected={index === searchIndex}
                    tabIndex={mobileMenuOpen ? 0 : -1}
                    onMouseEnter={() => setSearchIndex(index)}
                    onClick={() => openSearchHit(hit)}
                  >
                    <strong>{hit.title}</strong>
                    <small>{hit.meta}</small>
                  </button>
                ))}
              </div>
            ) : (
              <p>No encontramos “{quickQuery}”. Prueba un café, objeto, sección o ayuda.</p>
            ))}
          </div>

          <nav className="k-side-nav" aria-label="Secciones">
            {(
              [
                ["news", "Novedades", view === "news" || (view === "product" && lotOrigin === "news"), () => navigateWithTransition("news")],
                ["shop", "Café", view === "shop" || (view === "product" && lotOrigin === "shop"), () => navigateWithTransition("shop")],
                ["objects", "Objetos", view === "objects" || view === "object", () => navigateWithTransition("objects")],
                [
                  "subscriptions",
                  "Suscripciones",
                  view === "subscriptions" && subTab !== "gift",
                  () => openSubscriptions(),
                ],
                ["origin", "Origen", view === "origin", () => navigateWithTransition("origin")],
                ["studio", "Historia", view === "studio", () => navigateWithTransition("studio")],
              ] as [string, string, boolean, () => void][]
            ).map(([id, label, active, go], index) => (
              <button
                key={id}
                type="button"
                className={active ? "active" : ""}
                aria-current={active ? "page" : undefined}
                style={{ transitionDelay: mobileMenuOpen ? `${120 + index * 45}ms` : "0ms" }}
                tabIndex={mobileMenuOpen ? 0 : -1}
                onClick={() => {
                  setMobileMenuOpen(false)
                  go()
                }}
              >
                {label}
              </button>
            ))}
          </nav>

          <nav className="k-side-minor" aria-label="Más secciones">
            {(
              [
                [
                  "gifts",
                  "Regalos",
                  view === "subscriptions" && subTab === "gift",
                  () => {
                    if (view !== "subscriptions") setSubsReturnTo(view)
                    setSubTab("gift")
                    navigateWithTransition("subscriptions")
                  },
                ],
                ["brew", "Preparar", view === "brew", () => navigateWithTransition("brew")],
                ["visit", "Visítanos", view === "visit", () => navigateWithTransition("visit")],
                ["wholesale", "Profesionales", view === "wholesale", () => navigateWithTransition("wholesale")],
              ] as [string, string, boolean, () => void][]
            ).map(([id, label, active, go]) => (
              <button
                key={id}
                type="button"
                className={active ? "active" : ""}
                aria-current={active ? "page" : undefined}
                tabIndex={mobileMenuOpen ? 0 : -1}
                onClick={() => {
                  setMobileMenuOpen(false)
                  go()
                }}
              >
                {label}
              </button>
            ))}
          </nav>
        </div>

        <button
          type="button"
          className={`k-side-account ${view === "account" ? "active" : ""}`}
          aria-current={view === "account" ? "page" : undefined}
          tabIndex={mobileMenuOpen ? 0 : -1}
          onClick={() => {
            setMobileMenuOpen(false)
            setAccountEntryTab("orders")
            navigateWithTransition("account")
          }}
        >
          <span className="k-side-account-row">
            <span className="k-side-account-title">{session ? `Hola, ${session.name.split(" ")[0]}` : "Mi cuenta"}</span>
            <span className="k-side-account-action">— {session ? "Ver cuenta" : "Entrar"}</span>
          </span>
          <span className="k-side-account-sub">
            {session
              ? [
                  (() => {
                    const n = orders[session.email]?.length ?? 0
                    return n ? `${n} ${n === 1 ? "pedido" : "pedidos"}` : "Sin pedidos todavía"
                  })(),
                  activeSub ? "suscripción activa" : null,
                ]
                  .filter(Boolean)
                  .join(" · ")
              : "Pedidos, suscripciones y datos"}
          </span>
        </button>
      </aside>

      {/* 3. CONTENIDO PRINCIPAL DE CADA VISTA */}
      <main key={view} className="k-main">
        <Suspense fallback={<div className="k-view-fallback" aria-hidden="true" />}>
        {view === "home" && (
          <HomeView
            onNavigate={(target) => navigateWithTransition(target)}
            onOpenSeason={() => navigateWithTransition("news")}
            onOpenSubTab={(t) => setSubTab(t)}
            onOpenMatcher={openMatcher}
          />
        )}

        {view === "shop" && (
          <ShopView
            key={`${shopCategory}-${shopProducer?.id ?? "todos"}-${shopPicks ? "picks" : ""}`}
            initialCategory={shopCategory}
            producer={shopProducer}
            onClearProducer={() => setShopProducer(null)}
            picks={shopPicks}
            onClearPicks={() => setShopPicks(null)}
            onSelectLot={openLotDetail}
          />
        )}

        {view === "news" && (
          <NewArrivalsView onSelectLot={openLotDetail} onShop={() => navigateWithTransition("shop")} />
        )}

        {view === "product" && (
          <ProductDetailView
            key={selectedLot.id}
            lot={selectedLot}
            onBack={() => navigateTo(lotOrigin)}
            backLabel={lotOrigin === "news" ? "Novedades" : "Café"}
            onAddToCart={(l, s, g) => handleAddToCart(l, s, g, 1, "puntual", undefined, { silent: true })}
            onSelectLot={openLotDetail}
            isMember={isMember}
            onMeetProducer={meetProducer}
          />
        )}

        {view === "origin" && (
          <OriginView
            onViewCoffees={(producer) => navigateTo("shop", "Todos", { producer })}
            onNavigate={navigateWithTransition}
          />
        )}

        {view === "objects" && <ObjectsView onSelect={openObject} />}

        {view === "object" && (
          <ObjectDetailView
            key={selectedObject.id}
            obj={selectedObject}
            onBack={() => navigateTo("objects")}
            onAdd={handleAddObject}
            onSelect={openObject}
          />
        )}

        {view === "subscriptions" && (
          <SubscriptionsView
            activeTab={subTab}
            initialGiftKind={giftKind}
            onBack={backFromSubscriptions}
            session={session}
            findAccount={(email) => accounts.find((a) => a.email === email)}
            onSignIn={(account) => setSessionEmail(account.email)}
            onSignOut={() => setSessionEmail(null)}
            onCreateAccount={(account) => {
              if (accounts.some((a) => a.email === account.email)) {
                showToast("Ya hay una cuenta con este email.")
                return false
              }
              setAccounts((prev) => [...prev, account])
              setSessionEmail(account.email)
              showToast("Cuenta creada con éxito.")
              return true
            }}
            onUpdateAccount={(account) => {
              setAccounts((prev) => prev.map((a) => (a.email === account.email ? account : a)))
            }}
            onSaveCard={(card) => {
              if (!sessionEmail) return
              setAccounts((prev) =>
                prev.map((a) => (a.email === sessionEmail ? upsertAccountCard(a, card) : a)),
              )
              showToast("Tarjeta guardada en tu cuenta.")
            }}
            onSaveSub={(sub, email) => {
              const saved = addSubscription(sub, email ?? sessionEmail)
              if (!saved) {
                showToast("Necesitas una cuenta para guardar la suscripción.")
                setAccountEntryTab("subscription")
                navigateWithTransition("account")
                return
              }
              if (email && email !== sessionEmail) setSessionEmail(email)
              showToast(`Suscripción ${sub.planName} activada correctamente.`)
              setAccountEntryTab("subscription")
              navigateWithTransition("account")
            }}
            onAddGift={(gift) => {
              const giftKey = `gift-${Date.now()}`
              setCart((prev) => [
                ...prev,
                {
                  key: giftKey,
                  lotId: giftKey,
                  kind: "gift",
                  name: gift.name,
                  origin: gift.detail,
                  image: gift.image,
                  tone: "noir",
                  no: "GIFT",
                  size: "250g",
                  grind: "En grano",
                  purchaseMode: "puntual",
                  unitPrice: gift.price,
                  qty: 1,
                },
              ])
              setCartOpen(true)
            }}
          />
        )}

        {view === "brew" && (
          <PrepareView
            defaultLotId={lastLotId ?? cart.find((i) => !i.kind && COFFEE_LOTS.some((l) => l.id === i.lotId))?.lotId ?? COFFEE_LOTS[0].id}
            onOpenLot={openLotDetail}
            isSaved={(lotId) => mine.saved.includes(lotId)}
            onSave={saveCoffee}
            onRecipeDone={recordRecipe}
          />
        )}

        {view === "account" && (
          <AccountView
            session={session}
            findAccount={(email) => accounts.find((a) => a.email === email)}
            onSignIn={(account) => setSessionEmail(account.email)}
            onSignOut={() => {
              setSessionEmail(null)
              window.scrollTo({ top: 0 })
            }}
            onCreateAccount={(account) => {
              if (accounts.some((a) => a.email === account.email)) {
                showToast("Ya hay una cuenta con este email.")
                return false
              }
              setAccounts((prev) => [...prev, account])
              setSessionEmail(account.email)
              showToast("Cuenta creada con éxito.")
              return true
            }}
            onUpdateAccount={(previousEmail, account) => {
              if (accounts.some((a) => a.email !== previousEmail && a.email === account.email)) {
                showToast("Ya hay otra cuenta con este email.")
                return false
              }
              setAccounts((prev) => prev.map((a) => (a.email === previousEmail ? account : a)))
              if (account.email !== previousEmail) {
                // Pedidos y valoraciones siguen a la cuenta si cambia el email
                const move = <T,>(map: Record<string, T>) => {
                  if (!(previousEmail in map)) return map
                  const { [previousEmail]: value, ...rest } = map
                  return { ...rest, [account.email]: value }
                }
                setOrders(move)
                setRatings(move)
                setMyCoffees(move)
                setSessionEmail(account.email)
              }
              return true
            }}
            orders={(sessionEmail && orders[sessionEmail]) || []}
            onRepeatOrder={(order) => {
              setCart((prev) => {
                const next = [...prev]
                order.items.forEach((item) => {
                  const found = next.findIndex((i) => i.key === item.key)
                  if (found >= 0) next[found] = { ...next[found], qty: next[found].qty + item.qty }
                  else next.push({ ...item })
                })
                return next
              })
              setCartOpen(true)
            }}
            onOpenLot={openLotDetail}
            onShop={() => navigateWithTransition("shop")}
            subscriptions={mySubscriptions}
            activeSub={activeSub}
            onSkipDate={(subId, dateStr) => {
              const sub = mySubscriptions.find((s) => s.id === subId)
              if (!sub || sub.status === "Cancelada") return
              const exists = sub.skippedDates.includes(dateStr)
              patchSub(subId, {
                skippedDates: exists ? sub.skippedDates.filter((d) => d !== dateStr) : [...sub.skippedDates, dateStr],
              })
              showToast(exists ? `Envío del ${dateStr} restaurado.` : `Envío del ${dateStr} saltado, sin cargo.`)
            }}
            onUpdateSubStatus={(subId, status) => {
              const sub = mySubscriptions.find((s) => s.id === subId)
              if (!sub || sub.status === "Cancelada") return
              patchSub(subId, { status })
              showToast(status === "Pausada" ? "Suscripción en pausa." : "Suscripción reactivada.")
            }}
            onCancelSub={(subId) => {
              const sub = mySubscriptions.find((s) => s.id === subId)
              if (!sub || sub.status === "Cancelada") return
              const end = new Date()
              const paidShipments = Math.max(1, sub.billingShipments ?? 1)
              end.setDate(end.getDate() + paidShipments * (sub.cadenceWeeks || 4) * 7)
              patchSub(subId, { status: "Cancelada", endsOn: end.toISOString().slice(0, 10) })
              showToast(
                paidShipments > 1
                  ? "Suscripción cancelada. Sigues recibiendo los envíos ya pagados."
                  : "Suscripción cancelada. Sigues hasta el final del periodo ya pagado.",
              )
            }}
            onResumeSub={(subId) => {
              const sub = mySubscriptions.find((s) => s.id === subId)
              if (!sub || sub.status !== "Cancelada") return
              patchSub(subId, { status: "Activa", endsOn: undefined })
              showToast("Suscripción reanudada.")
            }}
            onChangeCoffee={() => openSubscriptions("account")}
            onLearnSubscription={() => openSubscriptions("account", true)}
            ratings={(sessionEmail && ratings[sessionEmail]) || {}}
            onRate={(lotId, rating) => {
              if (!sessionEmail) return
              setRatings((prev) => {
                const mine = { ...(prev[sessionEmail] ?? {}) }
                if (rating) mine[lotId] = rating
                else delete mine[lotId]
                return { ...prev, [sessionEmail]: mine }
              })
            }}
            onShowPicks={(lotIds) => {
              const picks = lotIds.filter(Boolean)
              setShopProducer(null)
              navigateTo("shop", "Todos", { picks: picks.length ? picks : null })
            }}
            onNotify={showToast}
            initialTab={accountEntryTab}
            myCoffees={mine}
            onSaveCoffee={(lotId) => sessionEmail && addSaved(sessionEmail, lotId)}
            onRemoveSaved={(lotId) => sessionEmail && updateMine(sessionEmail, (m) => ({ ...m, saved: m.saved.filter((id) => id !== lotId) }))}
            onSetRitual={(lotId, method) => sessionEmail && updateMine(sessionEmail, (m) => ({ ...m, ritual: { lotId, method } }))}
            onRecipeDone={recordRecipe}
          />
        )}

        {view === "studio" && <HistoryView onNavigate={navigateWithTransition} />}

        {view === "visit" && <VisitView />}

        {view === "wholesale" && <WholesaleView />}

        {view === "shipping" && <ShippingView onNavigate={navigateWithTransition} />}

        {view === "returns" && <ReturnsView onNavigate={navigateWithTransition} />}

        {view === "faq" && (
          <FaqView
            onNavigate={navigateWithTransition}
            onOpenGifts={() => {
              setSubsReturnTo("faq")
              setSubTab("gift")
              navigateWithTransition("subscriptions")
            }}
          />
        )}

        {view === "contact" && <ContactView onNavigate={navigateWithTransition} />}

        {view === "checkout" && (
          <CheckoutView
            items={cart}
            subtotal={cartSubtotal}
            threshold={freeShippingThreshold}
            delivery={deliveryMethod}
            onDeliveryChange={setDeliveryMethod}
            session={session}
            findAccount={(email) => accounts.find((a) => a.email === email)}
            onSignIn={(account) => setSessionEmail(account.email)}
            onSignOut={() => setSessionEmail(null)}
            onSaveAccount={(account) => {
              if (accounts.some((a) => a.email === account.email)) {
                showToast("Ya hay una cuenta con este email.")
                return
              }
              setAccounts((prev) => [...prev, account])
            }}
            onSaveCard={(card) => {
              if (!sessionEmail) return
              setAccounts((prev) =>
                prev.map((a) => (a.email === sessionEmail ? upsertAccountCard(a, card) : a)),
              )
              showToast("Tarjeta guardada en tu cuenta.")
            }}
            onUpdateAccount={(account) => {
              setAccounts((prev) => prev.map((a) => (a.email === account.email ? { ...a, ...account } : a)))
            }}
            onPlaceOrder={(order) => {
              setCart([])
              const email = order.email.trim().toLowerCase()
              setOrders((prev) => ({
                ...prev,
                [email]: [{ number: order.number, date: order.placedAt.toISOString(), items: order.items, total: order.total }, ...(prev[email] ?? [])],
              }))
            }}
            onEditCart={() => setCartOpen(true)}
            onShop={() => navigateWithTransition("shop")}
            onBrew={() => navigateWithTransition("brew")}
            onSubscribe={openSubscriptions}
            isMember={isMember}
          />
        )}
        </Suspense>
      </main>

      {/* 4. TEST DE LA HOME: dos preguntas, un café */}
      <div className={`k-backdrop ${matcherOpen ? "open" : ""}`} onClick={() => setMatcherOpen(false)} />
      <div
        className={`k-modal-center k-matcher ${matcherOpen ? "open" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="k-matcher-title"
        aria-hidden={!matcherOpen}
      >
        <header className="k-matcher-head">
          <h2 id="k-matcher-title">Encuentra tu café</h2>
          <button type="button" className="k-matcher-close" tabIndex={matcherOpen ? 0 : -1} onClick={() => setMatcherOpen(false)}>
            Cerrar ✕
          </button>
        </header>

        {!matcherPick && (
          <>
            <div className="k-matcher-q">
              <p className="k-matcher-question" id="k-matcher-brew">
                ¿Cómo lo preparas?
              </p>
              <div className="k-matcher-options" role="radiogroup" aria-labelledby="k-matcher-brew">
                {MATCH_BREWS.map(([id, label], i) => (
                  <React.Fragment key={id}>
                    {i > 0 && <span aria-hidden="true">·</span>}
                    <button
                      type="button"
                      role="radio"
                      aria-checked={matcherBrew === id}
                      tabIndex={matcherOpen ? 0 : -1}
                      onClick={() => {
                        setMatcherBrew(id)
                        setMatcherFlavor(null)
                      }}
                    >
                      {label}
                    </button>
                  </React.Fragment>
                ))}
              </div>
            </div>
            {matcherBrew && (
              <div className="k-matcher-q">
                <p className="k-matcher-question" id="k-matcher-flavor">
                  ¿Qué te apetece?
                </p>
                <div className="k-matcher-options" role="radiogroup" aria-labelledby="k-matcher-flavor">
                  {MATCH_FLAVORS.map(([id, label], i) => (
                    <React.Fragment key={id}>
                      {i > 0 && <span aria-hidden="true">·</span>}
                      <button
                        type="button"
                        role="radio"
                        aria-checked={matcherFlavor === id}
                        tabIndex={matcherOpen ? 0 : -1}
                        onClick={() => setMatcherFlavor(id)}
                      >
                        {label}
                      </button>
                    </React.Fragment>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {matcherPick && (
          <div className="k-matcher-result" key={matcherPick.lot.id} aria-live="polite">
            <p className="k-co-label">Te proponemos</p>
            <h3>{matcherPick.lot.name}</h3>
            <p className="k-matcher-why">{matcherPick.why}</p>
            <button
              type="button"
              className="k-btn-solid"
              tabIndex={matcherOpen ? 0 : -1}
              onClick={() => {
                setMatcherOpen(false)
                openLotDetail(matcherPick.lot)
              }}
            >
              Ver ficha
            </button>
            <button
              type="button"
              className="k-text-link k-matcher-escape"
              tabIndex={matcherOpen ? 0 : -1}
              onClick={() => setMatcherFlavor(null)}
            >
              — Elegir otro sabor
            </button>
          </div>
        )}
      </div>

      {/* 9. CESTA: panel lateral solo con los productos */}
      <CartDrawer
        open={cartOpen}
        items={cart}
        count={cartCount}
        subtotal={cartSubtotal}
        shippingCost={shippingCost}
        total={cartTotal}
        threshold={freeShippingThreshold}
        isMember={isMember}
        onClose={() => setCartOpen(false)}
        onQty={changeQty}
        onRemove={removeItem}
        onUpdate={updateCartItem}
        onCheckout={() => navigateTo("checkout")}
        onShop={() => navigateWithTransition("news")}
        onSubscribe={openSubscriptions}
        onOpenItem={(item) => {
          if (item.kind === "object") {
            const obj = OBJECTS.find((o) => o.id === item.lotId)
            if (obj) openObject(obj)
            return
          }
          const lot = COFFEE_LOTS.find((l) => l.id === item.lotId)
          if (lot) openLotDetail(lot)
        }}
      />

      {/* 10. FOOTER */}
      <footer className="k-footer k-footer-v2" onPointerEnter={prefetchAccount}>
        <div className="k-footer-v2-top">
          <div className="k-footer-v2-word">
            <KilnWordmark />
          </div>
          {(
            [
              [
                "Comprar",
                [
                  ["Novedades", () => navigateWithTransition("news")],
                  ["Café", () => navigateWithTransition("shop")],
                  ["Objetos", () => navigateWithTransition("objects")],
                  ["Suscripciones", () => openSubscriptions()],
                  ["Regalos", () => {
                    if (view !== "subscriptions") setSubsReturnTo(view)
                    setSubTab("gift")
                    navigateWithTransition("subscriptions")
                  }],
                ],
              ],
              [
                "Kiln",
                [
                  ["Origen", () => navigateWithTransition("origin")],
                  ["Historia", () => navigateWithTransition("studio")],
                  ["Preparar", () => navigateWithTransition("brew")],
                  ["Visítanos", () => navigateWithTransition("visit")],
                  ["Profesionales", () => navigateWithTransition("wholesale")],
                ],
              ],
              [
                "Ayuda",
                [
                  ["Envíos", () => navigateWithTransition("shipping")],
                  ["Devoluciones", () => navigateWithTransition("returns")],
                  ["Preguntas frecuentes", () => navigateWithTransition("faq")],
                  ["Contacto", () => navigateWithTransition("contact")],
                ],
              ],
            ] as [string, [string, () => void][]][]
          ).map(([title, links]) => (
            <nav key={title} className="k-footer-v2-col" aria-label={title}>
              <span>{title}</span>
              {links.map(([label, onClick]) => (
                <button key={label} type="button" onClick={onClick}>
                  {label}
                </button>
              ))}
            </nav>
          ))}

          {/* Carta de temporada: una sola línea, sin caja */}
          <form
            className="k-newsletter"
            noValidate
            onSubmit={(e) => {
              e.preventDefault()
              setNewsletterState(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newsletterEmail.trim()) ? "done" : "error")
            }}
          >
            <label htmlFor="k-newsletter-email">Carta de temporada</label>
            {newsletterState === "done" ? (
              <p className="k-newsletter-done">Gracias. Te escribiremos cuando cambie la temporada.</p>
            ) : (
              <>
                <div className="k-newsletter-row">
                  <input
                    id="k-newsletter-email"
                    type="email"
                    autoComplete="email"
                    placeholder="Tu email"
                    value={newsletterEmail}
                    aria-invalid={newsletterState === "error"}
                    aria-describedby={newsletterState === "error" ? "k-newsletter-error" : undefined}
                    onChange={(e) => {
                      setNewsletterEmail(e.target.value)
                      if (newsletterState === "error") setNewsletterState("idle")
                    }}
                  />
                  <button type="submit" className="k-text-link">
                    — Suscribirse
                  </button>
                </div>
                {newsletterState === "error" && (
                  <p id="k-newsletter-error" className="k-field-error">
                    Introduce un email válido.
                  </p>
                )}
              </>
            )}
          </form>
        </div>

        <div className="k-footer-v2-bottom">
          <span>© 2026 Kiln</span>
          <a href="https://www.instagram.com/" target="_blank" rel="noreferrer">
            Instagram
          </a>
        </div>
      </footer>

      {/* 11. TOAST FLOTANTE CON BOTÓN DESHACER */}
      {toast && (
        <div className={`k-toast${toast.leaving ? " is-out" : ""}`} role="status">
          <span>{toast.message}</span>
          {toast.undo && (
            <button
              type="button"
              className="k-toast-undo"
              onClick={() => {
                toastTimers.current.forEach((id) => window.clearTimeout(id))
                toast.undo?.()
                setToast(null)
              }}
            >
              Deshacer
            </button>
          )}
        </div>
      )}
    </div>
  )
}
