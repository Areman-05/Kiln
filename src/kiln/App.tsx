"use client"

import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { flushSync } from "react-dom"
import { KilnWordmark } from "./Brand"
import {
  BAG_SIZES,
  COFFEE_LOTS,
  OBJECTS,
  stockOf,
  type KilnObject,
  type Producer,
  type BagSizeOption,
  type CoffeeLot,
  type GrindOption,
} from "./data"
import {
  SensoryRadar,
  formatEur,
  type ActiveSubscription,
  type CartItem,
  type SubTab,
  type ViewName,
} from "./Components"
import { HomeView, NewArrivalsView, ProductDetailView, ShopView } from "./Views"
import { OriginView } from "./Origin"
import { ObjectDetailView, ObjectsView } from "./Objects"
import { ContactView, FaqView, HistoryView, ReturnsView, ShippingView, VisitView, WholesaleView } from "./Pages"
import { SubscriptionsView } from "./Subscriptions"
import { PrepareView, type MethodId } from "./Brew"
import {
  AccountView,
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
} from "./Account"
import {
  CartDrawer,
  CheckoutView,
  DEMO_ACCOUNT,
  SESSION_KEY,
  loadAccounts,
  persistAccounts,
  upsertAccountCard,
  type Account,
  type DeliveryMethod,
} from "./Checkout"

type ViewTransitionDocument = Document & {
  startViewTransition?: (update: () => void) => { finished: Promise<void>; ready: Promise<void> }
}

const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches
const supportsViewTransitions = () => typeof (document as ViewTransitionDocument).startViewTransition === "function"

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
  ["fruta", "Fruta"],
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
const BREW_NOUN: Record<MatchBrew, string> = { filtro: "el filtro", espresso: "el espresso", prensa: "la prensa" }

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
  const pool = COFFEE_LOTS.filter((l) => l.category !== "Formatos" && stockOf(l) !== "soldout")
  const lot = pool.reduce((best, l) => (roastFit(l) * 3 + tasteFit(l) > roastFit(best) * 3 + tasteFit(best) ? l : best), pool[0])
  const process = PROCESS_NOUN[lot.process]
  // La frase cita primero las notas que responden a lo elegido
  const re = flavor === "floral" ? FLORAL_RE : flavor === "cacao" ? CACAO_RE : FRUIT_RE
  const notes = [...lot.notes.filter((n) => re.test(n)), ...lot.notes.filter((n) => !re.test(n))]
  const tasting = `${notes[0].toLowerCase()} y ${notes[1].toLowerCase()} en taza`
  const why =
    flavor === "cacao"
      ? `Te encaja por el cuerpo de este ${process} y ${BREW_NOUN[brew]}: ${tasting}.`
      : `Te encaja por el ${process} ${flavor === "floral" ? "floral" : "frutal"} y ${BREW_NOUN[brew]}: ${tasting}.`
  return { lot, why }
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
  const [subsReturnTo, setSubsReturnTo] = useState<ViewName>("account")
  // «Cafés para ti» desde el perfil de sabor
  const [shopPicks, setShopPicks] = useState<string[] | null>(null)
  // Último café visto: receta por defecto en Preparar
  const [lastLotId, setLastLotId] = useState<string | null>(null)

  const [cart, setCart] = useState<CartItem[]>([])
  const [cartOpen, setCartOpen] = useState<boolean>(false)
  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>("shipping")

  // Cuentas en el navegador. La sesión no se recuerda: cada visita empieza en Entrar.
  const [accounts, setAccounts] = useState<Account[]>(() => loadAccounts())
  const [sessionEmail, setSessionEmail] = useState<string | null>(null)
  const session = accounts.find((a) => a.email === sessionEmail) ?? null
  useEffect(() => persistAccounts(accounts), [accounts])
  useEffect(() => {
    try {
      window.localStorage.removeItem(SESSION_KEY)
    } catch {
      /* almacenamiento no disponible */
    }
  }, [])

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
  const addSubscription = (sub: ActiveSubscription) => {
    if (!sessionEmail) return
    setSubsByEmail((prev) => {
      const list = prev[sessionEmail] ?? []
      return { ...prev, [sessionEmail]: [{ ...sub, status: "Activa" as const, endsOn: undefined }, ...list] }
    })
  }
  useEffect(() => {
    if (sessionEmail !== DEMO_ACCOUNT.email) return
    setSubsByEmail((prev) => (prev[DEMO_ACCOUNT.email]?.length ? prev : { ...prev, [DEMO_ACCOUNT.email]: [demoSubscription()] }))
  }, [sessionEmail])
  // Alguna suscripción que aún cubre el periodo → 12 % en tienda
  const isMember = mySubscriptions.some((s) => subStillCovers(s))

  // Comparador de Lotes (máx 3)
  const [comparedIds, setComparedIds] = useState<string[]>([])
  const [compareModalOpen, setCompareModalOpen] = useState<boolean>(false)

  // Buscador rápido (Cmd+K) y Asistente Sensorial
  const [searchModalOpen, setSearchModalOpen] = useState<boolean>(false)
  const [quickQuery, setQuickQuery] = useState<string>("")
  const [searchIndex, setSearchIndex] = useState<number>(0)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const [matcherOpen, setMatcherOpen] = useState<boolean>(false)
  const [matcherBrew, setMatcherBrew] = useState<MatchBrew | null>(null)
  const [matcherFlavor, setMatcherFlavor] = useState<MatchFlavor | null>(null)

  // Toast con opción Deshacer (Heurística de Nielsen #3)
  const [toast, setToast] = useState<{ message: string; undo?: () => void; leaving?: boolean } | null>(null)
  const toastTimers = useRef<number[]>([])
  const [scrolled, setScrolled] = useState<boolean>(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false)
  const shellRef = useRef<HTMLDivElement>(null)
  const overlayOpen = cartOpen || searchModalOpen || matcherOpen || compareModalOpen || mobileMenuOpen

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 18)
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [])

  useEffect(() => {
    if (!overlayOpen) return
    const previous = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => {
      document.body.style.overflow = previous
    }
  }, [cartOpen, searchModalOpen, matcherOpen, compareModalOpen, mobileMenuOpen])

  useEffect(() => {
    if (!searchModalOpen) return
    setSearchIndex(0)
    window.requestAnimationFrame(() => searchInputRef.current?.focus())
  }, [searchModalOpen])

  // Coloca cada ficha en su cabecera antes de que el navegador llegue a
  // mostrarla, incluso si el café se abrió desde el final del catálogo.
  useLayoutEffect(() => {
    if (view === "product") window.scrollTo({ top: 0, behavior: "instant" })
  }, [view, selectedLot.id])

  // Las imágenes que aún cargan aparecen con un fundido sobre su fondo gris
  // (su espacio ya está reservado por el contenedor, sin saltos).
  useEffect(() => {
    const root = shellRef.current
    if (!root || prefersReducedMotion()) return
    const prepare = (img: HTMLImageElement) => {
      // Ya cargada (o con dimensiones desde la caché): se muestra tal cual
      if (img.dataset.kFade || img.complete || img.naturalWidth > 0) return
      img.dataset.kFade = "1"
      img.style.opacity = "0"
      const reveal = () => {
        img.style.opacity = ""
        img.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500, easing: "cubic-bezier(.16,1,.3,1)" })
      }
      img.addEventListener("load", reveal, { once: true })
      img.addEventListener("error", () => (img.style.opacity = ""), { once: true })
    }
    root.querySelectorAll("img").forEach(prepare)
    const observer = new MutationObserver((records) => {
      for (const record of records) {
        record.addedNodes.forEach((node) => {
          if (node instanceof HTMLImageElement) prepare(node)
          else if (node instanceof HTMLElement) node.querySelectorAll("img").forEach(prepare)
        })
      }
    })
    observer.observe(root, { childList: true, subtree: true })
    return () => observer.disconnect()
  }, [])

  // Atajo de teclado Cmd+K / Ctrl+K y Escape (Heurística de Nielsen #7)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        setMobileMenuOpen(true)
        setSearchModalOpen(true)
      } else if (e.key === "Escape") {
        setSearchModalOpen(false)
        setMatcherOpen(false)
        setCompareModalOpen(false)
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

  /* Cambio de vista: fundido corto con View Transitions (o CSS si no hay soporte).
     `shared` crece hasta el recuadro de la ficha; `suppress` evita nombres duplicados. */
  const runViewChange = (update: () => void, shared?: HTMLElement | null, suppress?: HTMLElement | null, anchor?: string) => {
    // Tras el cambio: arriba del todo o, si se indica, al ancla (p. ej. un productor en Origen)
    const land = (behavior: ScrollBehavior) => {
      const target = anchor ? document.getElementById(anchor) : null
      if (target) target.scrollIntoView({ behavior, block: "start" })
      else window.scrollTo({ top: 0, behavior })
    }
    const doc = document as ViewTransitionDocument
    // Con ancla no se usa View Transitions: durante la transición el navegador no
    // aplica el scroll del documento. Se salta al bloque y el contenido entra con
    // el mismo fundido corto.
    if (anchor) {
      flushSync(update)
      land("instant")
      if (!prefersReducedMotion()) {
        document.querySelector(".k-main")?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: "cubic-bezier(.16,1,.3,1)" })
      }
      return
    }
    if (!doc.startViewTransition || prefersReducedMotion() || document.visibilityState !== "visible") {
      flushSync(update)
      land(prefersReducedMotion() ? "instant" : "smooth")
      return
    }
    if (shared) {
      if (suppress) suppress.style.viewTransitionName = "none"
      shared.style.viewTransitionName = "k-lot-media"
    }
    const transition = doc.startViewTransition(() => {
      flushSync(update)
      // El fundido oculta el salto: la vista nueva entra ya en su sitio
      land("instant")
    })
    // Si el navegador aborta la animación, el cambio de vista ya se aplicó igualmente
    transition.ready.catch(() => {})
    transition.finished.finally(() => {
      if (shared) shared.style.viewTransitionName = ""
    })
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
        setSearchModalOpen(false)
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
        setSearchModalOpen(false)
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
        setSearchModalOpen(false)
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
              purchaseMode: " puntual",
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
        setSearchModalOpen(false)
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
    purchaseMode: " puntual" | "suscripcion" = " puntual",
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

  const handleToggleCompare = (lotId: string) => {
    setComparedIds((prev) => {
      if (prev.includes(lotId)) return prev.filter((id) => id !== lotId)
      if (prev.length >= 3) {
        showToast("Puedes comparar hasta 3 lotes simultáneamente.")
        return prev
      }
      return [...prev, lotId]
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

  // Test de la home: un solo café de la carta cuando las dos respuestas están elegidas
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

  const comparedLots = useMemo(
    () => COFFEE_LOTS.filter((l) => comparedIds.includes(l.id)),
    [comparedIds]
  )

  const quickSearchResults = useMemo(() => {
    const normalize = (value: string) =>
      value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    const q = normalize(quickQuery.trim())
    if (!q) return []
    return COFFEE_LOTS.filter((lot) =>
      normalize(
        `${lot.name} ${lot.origin} ${lot.country} ${lot.region} ${lot.notes.join(" ")} ${lot.variety} ${lot.process} ${lot.roast}`
      ).includes(q)
    )
      .sort((a, b) => Number(normalize(b.name).startsWith(q)) - Number(normalize(a.name).startsWith(q)))
      .slice(0, 10)
  }, [quickQuery])

  const viewLabels: Record<ViewName, string> = {
    home: "Inicio",
    shop: "Tienda de Café",
    product: selectedLot.name,
    subscriptions: "Suscripciones (Personal, Regalo y Oficinas)",
    studio: "Historia",
    visit: "Visítanos",
    wholesale: "Profesionales",
    shipping: "Envíos",
    returns: "Devoluciones",
    faq: "Preguntas frecuentes",
    contact: "Contacto",
    brew: "Preparar",
    account: "Cuenta",
    checkout: "Pedido",
    news: "Novedades",
    origin: "Origen",
    objects: "Objetos",
    object: selectedObject.name,
  }

  return (
    <div
      ref={shellRef}
      className={`kiln-shell ${mobileMenuOpen ? "is-menu-open" : ""} ${["shop", "news", "product", "checkout", "origin", "objects", "object", "subscriptions", "brew", "account", "studio", "visit", "wholesale", "shipping", "returns", "faq", "contact"].includes(view) ? "is-dark" : ""} ${supportsViewTransitions() ? "" : "no-vt"}`}
    >
      {/* 1. BARRA SUPERIOR DE ESTADO DE TUESTE EN VIVO (Heurística #1) */}
      <div className="k-roast-bar">
        <div className="k-roast-bar-left">
          <span>
            <span className="k-pulse-dot" />
            Tueste en curso: Loring S15 Falcon · lote 26-042 (Gedeb, Etiopía)
          </span>
        </div>
        <div className="k-roast-bar-right">
          <span>Envío 24–48 h gratis desde {formatEur(freeShippingThreshold)}</span>
          <span>·</span>
          <span>EUR (€) · ES</span>
        </div>
      </div>

      {/* 2. NAVBAR: Menú — Marca — Cesta */}
      <header className={`k-topnav ${view === "home" ? "is-overlay" : ""}`}>
        <button
          type="button"
          className="k-topnav-link"
          onClick={() => setMobileMenuOpen(true)}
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
          setSearchModalOpen(false)
        }}
      />
      <aside id="k-side-menu" className={`k-side-menu ${mobileMenuOpen ? "open" : ""}`} aria-label="Menú principal" aria-hidden={!mobileMenuOpen}>
        <div className="k-side-menu-head">
          <button
            type="button"
            className="k-side-close"
            onClick={() => {
              setMobileMenuOpen(false)
              setSearchModalOpen(false)
            }}
            tabIndex={mobileMenuOpen ? 0 : -1}
          >
            Cerrar
          </button>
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
                setSearchModalOpen(false)
                go()
              }}
            >
              {label}
            </button>
          ))}
        </nav>
        <div className="k-side-minor">
          <button
            type="button"
            className={view === "subscriptions" && subTab === "gift" ? "active" : ""}
            aria-current={view === "subscriptions" && subTab === "gift" ? "page" : undefined}
            tabIndex={mobileMenuOpen ? 0 : -1}
            onClick={() => {
              setSearchModalOpen(false)
              if (view !== "subscriptions") setSubsReturnTo(view)
              setSubTab("gift")
              navigateWithTransition("subscriptions")
            }}
          >
            Regalos
          </button>
          <button
            type="button"
            className={view === "brew" ? "active" : ""}
            aria-current={view === "brew" ? "page" : undefined}
            tabIndex={mobileMenuOpen ? 0 : -1}
            onClick={() => {
              setSearchModalOpen(false)
              navigateWithTransition("brew")
            }}
          >
            Preparar
          </button>
          <button
            type="button"
            className={view === "visit" ? "active" : ""}
            aria-current={view === "visit" ? "page" : undefined}
            tabIndex={mobileMenuOpen ? 0 : -1}
            onClick={() => {
              setSearchModalOpen(false)
              navigateWithTransition("visit")
            }}
          >
            Visítanos
          </button>
          <button
            type="button"
            className={view === "wholesale" ? "active" : ""}
            aria-current={view === "wholesale" ? "page" : undefined}
            tabIndex={mobileMenuOpen ? 0 : -1}
            onClick={() => {
              setSearchModalOpen(false)
              navigateWithTransition("wholesale")
            }}
          >
            Profesionales
          </button>
        </div>
        <div className="k-side-secondary">
          <button
            type="button"
            tabIndex={mobileMenuOpen ? 0 : -1}
            aria-expanded={searchModalOpen}
            onClick={() => setSearchModalOpen((open) => !open)}
          >
            Buscar
          </button>
          <button
            type="button"
            tabIndex={mobileMenuOpen ? 0 : -1}
            aria-current={view === "account" ? "page" : undefined}
            onClick={() => {
              setSearchModalOpen(false)
              setAccountEntryTab("orders")
              navigateWithTransition("account")
            }}
          >
            Cuenta
          </button>
        </div>
        {searchModalOpen && (
          <div className="k-side-search">
            <div className="k-side-search-field">
              <input
                id="kiln-menu-search"
                ref={searchInputRef}
                type="search"
                placeholder="Buscar café…"
                value={quickQuery}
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
                    setSearchModalOpen(false)
                    openLotDetail(quickSearchResults[searchIndex])
                  }
                }}
              />
              {quickQuery && <button type="button" onClick={() => setQuickQuery("")}>Limpiar</button>}
            </div>
            {quickQuery.trim() && (quickSearchResults.length ? (
              <div className="k-side-search-results" role="listbox" aria-label={`${quickSearchResults.length} resultados`}>
                {quickSearchResults.map((lot, index) => (
                  <button
                    key={lot.id}
                    type="button"
                    role="option"
                    aria-selected={index === searchIndex}
                    onMouseEnter={() => setSearchIndex(index)}
                    onClick={() => {
                      setSearchModalOpen(false)
                      openLotDetail(lot)
                    }}
                  >
                    <strong>{lot.name}</strong>
                    <small>{lot.origin} · {lot.process} · {lot.notes.slice(0, 2).join(" · ")}</small>
                  </button>
                ))}
              </div>
            ) : (
              <p>No encontramos “{quickQuery}”. Prueba con otro origen o sabor.</p>
            ))}
          </div>
        )}
      </aside>

      {/* 3. BARRA DE RASTRO (BREADCRUMBS) EN VISTAS INTERNAS */}
      {!["home", "shop", "news", "product", "checkout", "origin", "objects", "object", "subscriptions", "brew", "account", "studio", "visit", "wholesale", "shipping", "returns", "faq", "contact"].includes(view) && (
        <div className="k-breadcrumb-bar">
          <div className="k-container">
            <div className="k-breadcrumbs">
              <button type="button" onClick={() => navigateTo("home")}>
                Kiln
              </button>
              <span>/</span>
              <span className="current">{viewLabels[view]}</span>
            </div>
          </div>
        </div>
      )}

      {/* 4. CONTENIDO PRINCIPAL DE CADA VISTA */}
      <main key={view} className="k-main">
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
            onQuickAdd={(l, s, g) => handleAddToCart(l, s, g, 1, " puntual")}
            comparedIds={comparedIds}
            onToggleCompare={handleToggleCompare}
            onOpenMatcher={() => setMatcherOpen(true)}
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
            onAddToCart={(l, s, g) => handleAddToCart(l, s, g, 1, " puntual", undefined, { silent: true })}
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
            onSaveSub={(sub) => {
              addSubscription(sub)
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
                  purchaseMode: " puntual",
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
              if (view !== "subscriptions") setSubsReturnTo(view)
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
      </main>

      {/* 5. DOCK FLOTANTE DE COMPARACIÓN DE LOTES */}
      {comparedLots.length > 0 && (
        <div className="k-compare-dock">
          <span className="font-mono" style={{ fontSize: "0.74rem" }}>
            Comparador sensorial ({comparedLots.length}/3):{" "}
            {comparedLots.map((c) => c.name).join(" vs. ")}
          </span>
          <div style={{ display: "flex", gap: "0.6rem" }}>
            <button
              type="button"
              className="k-btn-light"
              style={{ padding: "0.45rem 0.9rem", fontSize: "0.72rem" }}
              onClick={() => setCompareModalOpen(true)}
            >
              Ver Tabla Comparativa
            </button>
            <button
              type="button"
              className="k-btn-outline-light"
              style={{ padding: "0.45rem 0.75rem", fontSize: "0.72rem" }}
              onClick={() => setComparedIds([])}
            >
              Limpiar
            </button>
          </div>
        </div>
      )}

      {/* 6. MODAL COMPARADOR DE LOTES LADO A LADO */}
      <div
        className={`k-backdrop ${compareModalOpen ? "open" : ""}`}
        onClick={() => setCompareModalOpen(false)}
      />
      <div className={`k-modal-center ${compareModalOpen ? "open" : ""}`} role="dialog" aria-label="Comparador de lotes">
        <div style={{ padding: "2rem" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem" }}>
            <div>
              <span className="k-eyebrow">Análisis comparativo</span>
              <h3 className="k-title-md">Comparativa Técnica de Lotes</h3>
            </div>
            <button type="button" className="k-btn-secondary" style={{ padding: "0.45rem 0.9rem" }} onClick={() => setCompareModalOpen(false)}>
              Cerrar
            </button>
          </div>

          {comparedLots.length >= 2 && (
            <div style={{ marginBottom: "1.5rem", background: "var(--bg-primary)", padding: "1rem", border: "1px solid var(--line-subtle)" }}>
              <span className="k-eyebrow">Radar sensorial superpuesto ({comparedLots[0].name} vs {comparedLots[1].name})</span>
              <SensoryRadar sensory={comparedLots[0].sensory} compareSensory={comparedLots[1].sensory} />
            </div>
          )}

          <div style={{ display: "grid", gridTemplateColumns: `repeat(${Math.max(1, comparedLots.length)}, 1fr)`, gap: "1rem" }}>
            {comparedLots.map((c) => (
              <div key={c.id} style={{ border: "1px solid var(--line-subtle)", padding: "1.25rem", background: "var(--bg-primary)" }}>
                <span className="k-eyebrow">Lote {c.no} · SCA {c.score}</span>
                <h4 className="font-serif" style={{ fontSize: "1.35rem", margin: "0.25rem 0" }}>{c.name}</h4>
                <p style={{ fontSize: "0.78rem", color: "var(--ink-secondary)", marginBottom: "0.85rem" }}>{c.origin}</p>
                <div style={{ fontSize: "0.78rem", display: "flex", flexDirection: "column", gap: "0.4rem", marginBottom: "1rem" }}>
                  <div><strong>Variedad:</strong> {c.variety}</div>
                  <div><strong>Proceso:</strong> {c.process}</div>
                  <div><strong>Altitud:</strong> {c.altitude}</div>
                  <div><strong>Notas:</strong> {c.notes.join(", ")}</div>
                  <div><strong>Precio 250g:</strong> {formatEur(c.price250)}</div>
                </div>
                <button
                  type="button"
                  className="k-btn-primary"
                  style={{ width: "100%", padding: "0.6rem" }}
                  onClick={() => {
                    setCompareModalOpen(false)
                    openLotDetail(c)
                  }}
                >
                  Abrir ficha
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 8. TEST DE LA HOME: dos preguntas, un café */}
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

        {(
          [
            ["¿Cómo lo preparas?", MATCH_BREWS, matcherBrew, setMatcherBrew],
            ["¿Qué te apetece?", MATCH_FLAVORS, matcherFlavor, setMatcherFlavor],
          ] as [string, [string, string][], string | null, (v: never) => void][]
        ).map(([question, options, value, set]) => (
          <div key={question} className="k-matcher-q">
            <p className="k-matcher-question" id={`k-matcher-${question.length}`}>
              {question}
            </p>
            <div className="k-matcher-options" role="radiogroup" aria-labelledby={`k-matcher-${question.length}`}>
              {options.map(([id, label], i) => (
                <React.Fragment key={id}>
                  {i > 0 && <span aria-hidden="true">·</span>}
                  <button type="button" role="radio" aria-checked={value === id} tabIndex={matcherOpen ? 0 : -1} onClick={() => set(id as never)}>
                    {label}
                  </button>
                </React.Fragment>
              ))}
            </div>
          </div>
        ))}

        {matcherPick && (
          <div className="k-matcher-result" key={matcherPick.lot.id} aria-live="polite">
            <p className="k-co-label">Tu café</p>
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
              Ver {matcherPick.lot.name}
            </button>
            {mine.saved.includes(matcherPick.lot.id) ? (
              <span className="k-saved-label">Guardado</span>
            ) : (
              <button type="button" className="k-text-link" tabIndex={matcherOpen ? 0 : -1} onClick={() => saveCoffee(matcherPick.lot.id)}>
                — Guardar en mis cafés
              </button>
            )}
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
      <footer className="k-footer k-footer-v2">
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
