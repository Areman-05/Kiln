"use client"

import React, { useEffect, useId, useState } from "react"
import { asset } from "./asset"
import { Bag } from "./Bag"
import { KilnPattern, KilnWordmark } from "./Brand"
import {
  EMPTY_ADDRESS,
  Field,
  accountCards,
  buildSavedCard,
  cardFieldErrors,
  cardLabel,
  formatCardNumber,
  formatExp,
  newPasswordError,
  personNameError,
  type Account,
  type SavedAddress,
  type SavedCard,
} from "./Checkout"
import { BAG_SIZES, COFFEE_LOTS, GRIND_OPTIONS, type BagSizeOption, type GrindOption } from "./data"
import { formatEur, type ActiveSubscription, type SubTab } from "./Components"
import { billingLabel, cadenceLabel, shipmentDates, sizeLabel } from "./subLabels"

/* ==========================================================================
   Suscripciones y Regalos (estilo editorial, sin cajas)
   ========================================================================== */
const SUB_DISCOUNT = 0.88 // 12 % menos que en tienda (suscriptor)
const HOUSE_PRICE = 19.5 // Selección del tostador: precio de referencia por 250 g
const CADENCES = [
  { weeks: 2, label: "Cada 2 semanas", note: "Consumo alto" },
  { weeks: 4, label: "Cada mes", note: "El ritmo habitual" },
  { weeks: 8, label: "Cada 2 meses", note: "Consumo suave" },
]
const BILLING_PLANS = [
  { shipments: 1, label: "Por envío", note: "Se cobra en cada envío", extraOff: 0 },
  { shipments: 3, label: "3 envíos", note: "Pagas ahora · −5 % extra", extraOff: 0.05 },
  { shipments: 6, label: "6 envíos", note: "Pagas ahora · −8 % extra", extraOff: 0.08 },
  { shipments: 12, label: "12 envíos", note: "Pagas ahora · −12 % extra", extraOff: 0.12 },
]

const GROUND_OPTIONS = GRIND_OPTIONS.filter((g) => g.id !== "En grano")
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const round2 = (n: number) => Math.round(n * 100) / 100
const subUnitPrice = (shopPrice: number, billingShipments: number) => {
  const plan = BILLING_PLANS.find((b) => b.shipments === billingShipments) ?? BILLING_PLANS[0]
  return round2(shopPrice * SUB_DISCOUNT * (1 - plan.extraOff))
}
const subChargeToday = (shopPrice: number, billingShipments: number) => {
  const unit = subUnitPrice(shopPrice, billingShipments)
  return round2(unit * Math.max(1, billingShipments))
}
const formatPrice = (n: number) => (Number.isInteger(n) ? `${n} €` : formatEur(n))

/* Opciones en línea: la elegida en blanco subrayada, el resto en gris */
function InlineOptions<T extends string | number>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: { value: T; label: string }[]
  onChange: (value: T) => void
}) {
  return (
    <div className="k-inline" role="radiogroup" aria-label={label}>
      <span className="k-inline-label" aria-hidden="true">
        {label}
      </span>
      <div>
        {options.map((o) => (
          <button key={String(o.value)} type="button" role="radio" aria-checked={value === o.value} onClick={() => onChange(o.value)}>
            {o.label}
          </button>
        ))}
      </div>
    </div>
  )
}

export type GiftLine = { name: string; detail: string; price: number; image?: string }

export function SubscriptionsView({
  activeTab,
  initialGiftKind = "card",
  onBack,
  onSaveSub,
  onAddGift,
  session,
  findAccount,
  onSignIn,
  onSignOut,
  onCreateAccount,
  onUpdateAccount,
  onSaveCard,
}: {
  activeTab: SubTab
  initialGiftKind?: GiftKind
  onBack?: () => void
  onSaveSub: (sub: ActiveSubscription, email?: string) => void
  onAddGift: (gift: GiftLine) => void
  session?: Account | null
  findAccount?: (email: string) => Account | undefined
  onSignIn?: (account: Account) => void
  onSignOut?: () => void
  onCreateAccount?: (account: Account) => boolean | void
  onUpdateAccount?: (account: Account) => void
  onSaveCard?: (card: SavedCard) => void
}) {
  if (activeTab === "gift") return <GiftsView onAddGift={onAddGift} onBack={onBack} initialKind={initialGiftKind} />
  // Planes: solo la carta de suscripción, sin la que ya tienes
  return (
    <SubscriptionConfigurator
      onBack={onBack}
      onSaveSub={onSaveSub}
      session={session}
      findAccount={findAccount}
      onSignIn={onSignIn}
      onSignOut={onSignOut}
      onCreateAccount={onCreateAccount}
      onUpdateAccount={onUpdateAccount}
      onSaveCard={onSaveCard}
    />
  )
}

const SUB_HOW = [
  {
    title: "Eliges café, formato y ritmo",
    text: "Un origen fijo o la selección del tostador, el tamaño, en grano o molido, y cada cuánto llega.",
  },
  {
    title: "Eliges cómo pagar",
    text: "Por envío, o adelantas 3, 6 o 12 envíos con descuento. El café sigue llegando según tu ritmo.",
  },
  {
    title: "Tostamos la semana del envío",
    text: "Preparamos el pedido fresco, lo enviamos gratis y puedes pausar, saltar o cancelar cuando quieras.",
  },
]

const SUB_PERKS = [
  { title: "12 % menos que en tienda", text: "Precio de suscriptor desde el primer envío." },
  { title: "Envío gratis", text: "En todos los envíos de la suscripción." },
  { title: "Flexible", text: "Pausa, salta una fecha o cancela; respetamos lo ya pagado." },
  { title: "Café de temporada", text: "Lotes pequeños y selección del tostador, tostados bajo pedido." },
]

const SUB_FAQ: [string, string][] = [
  [
    "¿Qué diferencia hay entre envío y cobro?",
    "El envío es el ritmo al que llega el café a casa: cada dos semanas, cada mes o cada dos meses, según cómo lo bebas. El cobro es independiente: puedes pagar un envío cada vez, o adelantar un bloque de 3, 6 o 12 envíos con descuento extra y seguir recibiendo el café al ritmo que elegiste.",
  ],
  [
    "¿Si pago 12 envíos, me llega una vez al año?",
    "No: el prepaid no cambia la frecuencia de entrega. Pagas doce envíos de una vez y el café sigue saliendo según tu plan (por ejemplo, cada mes). Es la forma habitual en specialty de adelantar varios envíos y ahorrar, no de recibir una sola bolsa al año.",
  ],
  [
    "¿Cuándo me cobráis y qué incluye el precio?",
    "Si eliges «por envío», el cargo se hace en cada ciclo, justo antes de tostar y mandar. Si eliges 3, 6 o 12 envíos, pagas ese bloque al activar (o al renovar) y el precio ya incluye el descuento de suscriptor, el extra del prepaid y el envío gratis en todos los paquetes del plan.",
  ],
  [
    "¿Puedo pausar, saltar un envío o cancelar?",
    "Sí. Desde Cuenta puedes pausar el plan, saltar una fecha concreta sin cargo de ese ciclo, o cancelar cuando quieras. Si habías pagado un bloque por adelantado, sigues recibiendo los envíos pendientes de ese periodo; no se corta el café el mismo día del cancel.",
  ],
  [
    "¿Puedo cambiar de café, tamaño o molienda?",
    "Puedes abrir un plan nuevo con otro café o formato, y mantener varios a la vez (por ejemplo filtro y espresso). También puedes ir a planes desde Cuenta para ajustar lo que necesites. El molido se elige al configurar; si quieres cambiarlo en un plan activo, lo gestionas desde tu cuenta o activando el plan que prefieras.",
  ],
  [
    "¿Cuándo se tuesta y cómo llega?",
    "Tostamos la semana del envío, no semanas antes, para que abra lo más fresco posible. El paquete sale con envío gratis en suscripción; en España suele llegar en pocos días laborables tras el despacho, con el café en reposo listo para moler o preparar.",
  ],
  [
    "¿Puedo tener más de una suscripción?",
    "Sí, y es habitual: mucha gente combina un café de día a día con otro más especial, o un plan en grano y otro molido. Cada suscripción se gestiona por separado en Cuenta (pausar, saltar o cancelar una no afecta a las demás).",
  ],
]

function SubscriptionGuide() {
  const [open, setOpen] = useState<number | null>(null)
  const id = useId()

  return (
    <div id="k-sub-guide" className="k-sub-guide">
      <section className="k-sub-guide-block" aria-labelledby="k-sub-how">
        <h2 id="k-sub-how">Cómo funciona</h2>
        <ol className="k-sub-how">
          {SUB_HOW.map((step, i) => (
            <li key={step.title}>
              <span>{String(i + 1).padStart(2, "0")}</span>
              <div>
                <strong>{step.title}</strong>
                <p>{step.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="k-sub-guide-block" aria-labelledby="k-sub-perks">
        <h2 id="k-sub-perks">Ventajas</h2>
        <ul className="k-sub-perks">
          {SUB_PERKS.map((p) => (
            <li key={p.title}>
              <strong>{p.title}</strong>
              <p>{p.text}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="k-sub-guide-block" aria-labelledby="k-sub-faq">
        <h2 id="k-sub-faq">Preguntas frecuentes</h2>
        <ul className="k-faq">
          {SUB_FAQ.map(([question, answer], i) => {
            const isOpen = open === i
            return (
              <li key={question} className={isOpen ? "is-open" : ""}>
                <button type="button" aria-expanded={isOpen} aria-controls={`${id}-${i}`} onClick={() => setOpen(isOpen ? null : i)}>
                  <span>{question}</span>
                  <i aria-hidden="true">{isOpen ? "−" : "+"}</i>
                </button>
                <div id={`${id}-${i}`} className="k-faq-answer" role="region" aria-label={question} hidden={!isOpen}>
                  <p>{answer}</p>
                </div>
              </li>
            )
          })}
        </ul>
      </section>
    </div>
  )
}

/* ==========================================================================
   SUSCRIPCIONES: configurador en tres pasos
   ========================================================================== */
const SUB_COFFEES = COFFEE_LOTS.filter((lot) => lot.category !== "Formatos")

type SubCheckoutStep = "id" | "address" | "payment" | "confirm"
const SUB_CHECKOUT_STEPS: { id: SubCheckoutStep; label: string }[] = [
  { id: "id", label: "Identificación" },
  { id: "address", label: "Dirección" },
  { id: "payment", label: "Pago" },
  { id: "confirm", label: "Confirmar" },
]
const subStepIndex = (s: SubCheckoutStep) => SUB_CHECKOUT_STEPS.findIndex((x) => x.id === s)

function SubscriptionConfigurator({
  onBack,
  onSaveSub,
  session,
  findAccount,
  onSignIn,
  onSignOut,
  onCreateAccount,
  onUpdateAccount,
  onSaveCard,
}: {
  onBack?: () => void
  onSaveSub: (sub: ActiveSubscription, email?: string) => void
  session?: Account | null
  findAccount?: (email: string) => Account | undefined
  onSignIn?: (account: Account) => void
  onSignOut?: () => void
  onCreateAccount?: (account: Account) => boolean | void
  onUpdateAccount?: (account: Account) => void
  onSaveCard?: (card: SavedCard) => void
}) {
  const [coffee, setCoffee] = useState<string>("seleccion")
  const [showAll, setShowAll] = useState<boolean>(false)
  const [size, setSize] = useState<BagSizeOption>("250g")
  const [ground, setGround] = useState<boolean>(false)
  const [grind, setGrind] = useState<GrindOption>("Filtro / V60")
  const [cadence, setCadence] = useState<number>(4)
  const [billing, setBilling] = useState<number>(1)
  const [phase, setPhase] = useState<"config" | "checkout">("config")
  const [checkoutStep, setCheckoutStep] = useState<SubCheckoutStep>("id")
  const [reached, setReached] = useState(0)
  const [payMethod, setPayMethod] = useState<"card" | "paypal" | "bizum">("card")
  const [paying, setPaying] = useState(false)
  const [accountGateOpen, setAccountGateOpen] = useState(false)
  const saved = accountCards(session)
  const [cardChoice, setCardChoice] = useState<"new" | string>(() => saved[0]?.id ?? "new")
  const [card, setCard] = useState({ holder: "", number: "", exp: "", cvc: "" })
  const [saveCard, setSaveCard] = useState(true)
  const [payTried, setPayTried] = useState(false)
  const [address, setAddress] = useState<SavedAddress>(session?.address ?? { ...EMPTY_ADDRESS })
  const [addrTried, setAddrTried] = useState(false)
  const [email, setEmail] = useState(session?.email ?? "")
  const [password, setPassword] = useState("")
  const [idName, setIdName] = useState("")
  const [idTried, setIdTried] = useState(false)

  const lot = SUB_COFFEES.find((l) => l.id === coffee)
  const sizeObj = BAG_SIZES.find((s) => s.id === size) ?? BAG_SIZES[0]
  const shopPrice = round2((lot?.price250 ?? HOUSE_PRICE) * sizeObj.multiplier)
  const pricePerShipment = subUnitPrice(shopPrice, billing)
  const chargeToday = subChargeToday(shopPrice, billing)
  const prepaid = billing > 1
  const finalGrind: GrindOption = ground ? grind : "En grano"
  const planName = lot ? lot.name : "Selección del tostador"
  const firstShip = shipmentDates(cadence, 1)[0]
  const coveredShips = shipmentDates(cadence, Math.max(1, billing))
  const selectedSaved = saved.find((c) => c.id === cardChoice)
  const usingNewCard = payMethod === "card" && (cardChoice === "new" || !selectedSaved)
  const cardErrors = cardFieldErrors(card.number, card.exp, card.cvc, card.holder)
  const cardValid = !usingNewCard || Object.values(cardErrors).every((e) => !e)
  const payLabel =
    payMethod === "paypal"
      ? "PayPal"
      : payMethod === "bizum"
        ? "Bizum"
        : selectedSaved && !usingNewCard
          ? cardLabel(selectedSaved)
          : "tarjeta"
  const current = subStepIndex(checkoutStep)
  const trimmedEmail = email.trim().toLowerCase()
  const emailValid = EMAIL_RE.test(trimmedEmail)
  const existing = findAccount?.(trimmedEmail)
  const addressErrors = {
    name: personNameError(address.name, "Indica nombre y apellidos."),
    address: address.address.trim().length < 5 ? "Indica calle y número." : "",
    postal: !/^\d{5}$/.test(address.postal.trim()) ? "El código postal tiene 5 cifras." : "",
    city: address.city.trim().length < 2 ? "Indica la ciudad." : "",
    phone: address.phone.replace(/\D/g, "").length < 9 ? "Indica un teléfono de 9 cifras." : "",
  }
  const addressValid = Object.values(addressErrors).every((e) => !e)

  // Ocho cafés a la vista; el elegido siempre visible aunque esté más abajo
  const shortList = SUB_COFFEES.slice(0, 8)
  const visible = showAll ? SUB_COFFEES : lot && !shortList.includes(lot) ? [...shortList, lot] : shortList

  const goCheckoutStep = (next: SubCheckoutStep) => {
    setCheckoutStep(next)
    setReached((r) => Math.max(r, subStepIndex(next)))
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  const enterCheckout = () => {
    const cards = accountCards(session)
    setCardChoice(cards[0]?.id ?? "new")
    setCard({ holder: "", number: "", exp: "", cvc: "" })
    setSaveCard(true)
    setPayTried(false)
    setAddrTried(false)
    setIdTried(false)
    setAddress(session?.address ?? { ...EMPTY_ADDRESS, name: session?.name ?? "" })
    setEmail(session?.email ?? "")
    setPassword("")
    setIdName("")
    const start: SubCheckoutStep = session ? "address" : "id"
    setCheckoutStep(start)
    setReached(subStepIndex(start))
    setPhase("checkout")
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  const goPay = () => {
    // Sin sesión: primero explicamos que hace falta cuenta (crear o entrar en el siguiente paso)
    if (!session) {
      setAccountGateOpen(true)
      return
    }
    enterCheckout()
  }

  const goConfig = () => {
    if (paying) return
    setPhase("config")
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  const submitId = (e: React.FormEvent) => {
    e.preventDefault()
    setIdTried(true)
    if (session) return goCheckoutStep("address")
    if (!emailValid || !onSignIn || !findAccount) return
    if (existing) {
      const passwordOk = existing.password ? password === existing.password : password.length >= 4
      if (!passwordOk) return
      onSignIn(existing)
      setAddress(existing.address ?? { ...EMPTY_ADDRESS, name: existing.name })
      setCardChoice(accountCards(existing)[0]?.id ?? "new")
      return goCheckoutStep("address")
    }
    const nameErr = personNameError(idName)
    const passErr = newPasswordError(password)
    if (nameErr || passErr || !onCreateAccount) return
    const account: Account = { email: trimmedEmail, name: idName.trim(), password }
    if (onCreateAccount(account) === false) return
    onSignIn(account)
    setAddress({ ...EMPTY_ADDRESS, name: idName.trim() })
    goCheckoutStep("address")
  }

  const submitAddress = (e: React.FormEvent) => {
    e.preventDefault()
    setAddrTried(true)
    if (!addressValid) return
    if (session && onUpdateAccount) onUpdateAccount({ ...session, name: address.name.trim(), address })
    goCheckoutStep("payment")
  }

  const submitPayment = (e: React.FormEvent) => {
    e.preventDefault()
    if (payMethod === "card" && !cardValid) {
      setPayTried(true)
      return
    }
    goCheckoutStep("confirm")
  }

  const subscribe = () => {
    if (paying) return
    const accountEmail = (session?.email ?? trimmedEmail).trim().toLowerCase()
    if (!session || !accountEmail) {
      goCheckoutStep("id")
      return
    }
    if (!addressValid) {
      setAddrTried(true)
      goCheckoutStep("address")
      return
    }
    if (payMethod === "card" && !cardValid) {
      setPayTried(true)
      goCheckoutStep("payment")
      return
    }
    setPaying(true)
    window.setTimeout(() => {
      if (usingNewCard && saveCard && onSaveCard) {
        onSaveCard(buildSavedCard(card.holder, card.number, card.exp))
      }
      if (onUpdateAccount) onUpdateAccount({ ...session, name: address.name.trim(), address })
      onSaveSub(
        {
          id: `SUB-${Math.floor(1000 + Math.random() * 9000)}`,
          planName,
          size,
          grind: finalGrind,
          bagsPerShipment: 1,
          cadenceWeeks: cadence,
          billingShipments: billing,
          roastPreference: lot ? lot.notes.join(", ") : "Rotativo",
          status: "Activa",
          nextDeliveryDate: firstShip,
          skippedDates: [],
          pricePerShipment,
          chargeToday,
        },
        accountEmail,
      )
      setPaying(false)
      setPhase("config")
    }, 900)
  }

  if (phase === "checkout") {
    const idPasswordError = existing
      ? password.length < 1
        ? "Introduce tu contraseña."
        : existing.password && password !== existing.password
          ? "Contraseña incorrecta."
          : ""
      : newPasswordError(password)

    return (
      <section className="k-subs k-subs-pay">
        <header className="k-subs-intro">
          <button type="button" className="k-text-link k-subs-back" onClick={goConfig} disabled={paying}>
            — Volver al plan
          </button>
          <h1 className="k-view-title">Activar suscripción</h1>
          <p className="k-prose k-lede">Mismos pasos que en la cesta: quién recibe, dónde enviamos y cómo pagas el primer mes.</p>
        </header>

        <nav className="k-steps" aria-label="Pasos de la suscripción">
          <ol>
            {SUB_CHECKOUT_STEPS.map((s, i) => {
              const done = i < current || (i < reached && i !== current)
              const state = i === current ? "is-current" : done ? "is-done" : "is-todo"
              const label = (
                <>
                  <span className="k-step-no">{String(i + 1).padStart(2, "0")}</span> <span className="k-step-label">{s.label}</span>
                </>
              )
              return (
                <li key={s.id} className={state} aria-current={i === current ? "step" : undefined}>
                  {done ? (
                    <button type="button" onClick={() => goCheckoutStep(s.id)} disabled={paying}>
                      {label}
                    </button>
                  ) : (
                    <span>{label}</span>
                  )}
                </li>
              )
            })}
          </ol>
        </nav>

        <div className="k-subs-pay-layout">
          <div className="k-subs-pay-main">
            {checkoutStep === "id" && (
              <form className="k-subs-step k-co-step" onSubmit={submitId} noValidate>
                <h2 className="k-co-title">Identificación</h2>
                {session ? (
                  <>
                    <p className="k-co-text">Sesión iniciada como {session.email}.</p>
                    <button type="submit" className="k-btn-solid">
                      Continuar
                    </button>
                    {onSignOut && (
                      <button
                        type="button"
                        className="k-text-link"
                        onClick={() => {
                          onSignOut()
                          setEmail("")
                          setPassword("")
                          setAddress({ ...EMPTY_ADDRESS })
                          setCardChoice("new")
                        }}
                      >
                        — Cerrar sesión
                      </button>
                    )}
                  </>
                ) : (
                  <>
                    <div className="k-co-fields">
                      <Field
                        label="Email"
                        type="email"
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        error={idTried && !emailValid ? "Introduce un email válido." : undefined}
                      />
                      {!existing && (
                        <Field
                          label="Nombre"
                          autoComplete="name"
                          value={idName}
                          onChange={(e) => setIdName(e.target.value)}
                          error={idTried ? personNameError(idName) || undefined : undefined}
                        />
                      )}
                      <Field
                        label="Contraseña"
                        type="password"
                        autoComplete={existing ? "current-password" : "new-password"}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        error={idTried ? idPasswordError || undefined : undefined}
                      />
                    </div>
                    <button type="submit" className="k-btn-solid">
                      {existing ? "Entrar y continuar" : "Crear cuenta y continuar"}
                    </button>
                  </>
                )}
              </form>
            )}

            {checkoutStep === "address" && (
              <form className="k-subs-step k-co-step" onSubmit={submitAddress} noValidate>
                <h2 className="k-co-title">Dirección</h2>
                <p className="k-co-hint">Ahí enviamos cada mes el café tostado.</p>
                <div className="k-co-fields">
                  <Field
                    label="Nombre"
                    autoComplete="name"
                    value={address.name}
                    onChange={(e) => setAddress((a) => ({ ...a, name: e.target.value }))}
                    error={addrTried ? addressErrors.name || undefined : undefined}
                  />
                  <Field
                    label="Dirección"
                    autoComplete="street-address"
                    value={address.address}
                    onChange={(e) => setAddress((a) => ({ ...a, address: e.target.value }))}
                    error={addrTried ? addressErrors.address || undefined : undefined}
                  />
                  <div className="k-co-row">
                    <Field
                      label="Código postal"
                      inputMode="numeric"
                      autoComplete="postal-code"
                      value={address.postal}
                      onChange={(e) => setAddress((a) => ({ ...a, postal: e.target.value }))}
                      error={addrTried ? addressErrors.postal || undefined : undefined}
                    />
                    <Field
                      label="Ciudad"
                      autoComplete="address-level2"
                      value={address.city}
                      onChange={(e) => setAddress((a) => ({ ...a, city: e.target.value }))}
                      error={addrTried ? addressErrors.city || undefined : undefined}
                    />
                  </div>
                  <Field
                    label="Teléfono"
                    type="tel"
                    autoComplete="tel"
                    value={address.phone}
                    onChange={(e) => setAddress((a) => ({ ...a, phone: e.target.value }))}
                    error={addrTried ? addressErrors.phone || undefined : undefined}
                  />
                </div>
                <button type="submit" className="k-btn-solid">
                  Continuar
                </button>
              </form>
            )}

            {checkoutStep === "payment" && (
              <form className="k-subs-step k-co-step" onSubmit={submitPayment} noValidate>
                <h2 className="k-co-title">Pago</h2>
                <div className="k-rows" role="radiogroup" aria-label="Método de pago">
                  {(
                    [
                      ["card", "Tarjeta", "Visa, Mastercard o Amex"],
                      ["paypal", "PayPal", "Paga con tu cuenta PayPal"],
                      ["bizum", "Bizum", "Cargo al número vinculado"],
                    ] as const
                  ).map(([id, label, note]) => (
                    <button key={id} type="button" role="radio" aria-checked={payMethod === id} onClick={() => setPayMethod(id)}>
                      <i aria-hidden="true">{payMethod === id ? "●" : ""}</i>
                      <span>{label}</span>
                      <small>{note}</small>
                    </button>
                  ))}
                </div>

                {payMethod === "card" && (
                  <div className="k-subs-card-block">
                    {saved.length > 0 && (
                      <div className="k-rows k-subs-card-rows" role="radiogroup" aria-label="Tarjeta">
                        {saved.map((c) => (
                          <button key={c.id} type="button" role="radio" aria-checked={cardChoice === c.id} onClick={() => setCardChoice(c.id)}>
                            <i aria-hidden="true">{cardChoice === c.id ? "●" : ""}</i>
                            <span>{cardLabel(c)}</span>
                            <small>
                              {c.holder} · {c.exp}
                            </small>
                          </button>
                        ))}
                        <button type="button" role="radio" aria-checked={cardChoice === "new"} onClick={() => setCardChoice("new")}>
                          <i aria-hidden="true">{cardChoice === "new" ? "●" : ""}</i>
                          <span>Nueva tarjeta</span>
                          <small>Introducir datos</small>
                        </button>
                      </div>
                    )}
                    {usingNewCard && (
                      <div className="k-co-fields k-subs-card-fields">
                        <Field
                          label="Titular"
                          autoComplete="cc-name"
                          value={card.holder}
                          onChange={(e) => setCard((c) => ({ ...c, holder: e.target.value }))}
                          error={payTried ? cardErrors.holder || undefined : undefined}
                        />
                        <Field
                          label="Número de tarjeta"
                          autoComplete="cc-number"
                          inputMode="numeric"
                          placeholder="0000 0000 0000 0000"
                          value={card.number}
                          onChange={(e) => setCard((c) => ({ ...c, number: formatCardNumber(e.target.value) }))}
                          error={payTried ? cardErrors.number || undefined : undefined}
                        />
                        <div className="k-co-row">
                          <Field
                            label="Caducidad"
                            autoComplete="cc-exp"
                            inputMode="numeric"
                            placeholder="MM/AA"
                            value={card.exp}
                            onChange={(e) => setCard((c) => ({ ...c, exp: formatExp(e.target.value) }))}
                            error={payTried ? cardErrors.exp || undefined : undefined}
                          />
                          <Field
                            label="CVC"
                            autoComplete="cc-csc"
                            inputMode="numeric"
                            maxLength={4}
                            value={card.cvc}
                            onChange={(e) => setCard((c) => ({ ...c, cvc: e.target.value.replace(/\D/g, "") }))}
                            error={payTried ? cardErrors.cvc || undefined : undefined}
                          />
                        </div>
                        {session && onSaveCard && (
                          <label className="k-check">
                            <input type="checkbox" checked={saveCard} onChange={(e) => setSaveCard(e.target.checked)} />
                            <span>Guardar esta tarjeta en mi cuenta</span>
                          </label>
                        )}
                      </div>
                    )}
                  </div>
                )}
                {payMethod === "paypal" && <p className="k-co-hint">Al pagar se abrirá PayPal para autorizar el cargo.</p>}
                {payMethod === "bizum" && <p className="k-co-hint">Te pediremos el móvil vinculado a Bizum al confirmar.</p>}
                <button type="submit" className="k-btn-solid">
                  Continuar
                </button>
              </form>
            )}

            {checkoutStep === "confirm" && (
              <div className="k-subs-step k-co-step">
                <h2 className="k-co-title">Confirmar</h2>
                <dl className="k-pairs">
                  <div>
                    <dt>Cuenta</dt>
                    <dd>{session?.email ?? trimmedEmail}</dd>
                  </div>
                  <div>
                    <dt>Envío</dt>
                    <dd>
                      {address.name}
                      <br />
                      {address.address}, {address.postal} {address.city}
                      <br />
                      {address.phone}
                    </dd>
                  </div>
                  <div>
                    <dt>Pago</dt>
                    <dd>{payLabel}</dd>
                  </div>
                  <div>
                    <dt>Café</dt>
                    <dd>{planName}</dd>
                  </div>
                  <div>
                    <dt>Formato</dt>
                    <dd>
                      {sizeObj.label} · {ground ? `Molido · ${grind}` : "En grano"}
                    </dd>
                  </div>
                  <div>
                    <dt>Envío</dt>
                    <dd>{cadenceLabel(cadence)}</dd>
                  </div>
                  <div>
                    <dt>Cobro</dt>
                    <dd>{billingLabel(billing)}</dd>
                  </div>
                  <div>
                    <dt>Primer envío</dt>
                    <dd>{firstShip}</dd>
                  </div>
                  {prepaid && (
                    <div>
                      <dt>Periodo cubierto</dt>
                      <dd>
                        {billing} envíos · hasta {coveredShips[coveredShips.length - 1]}
                      </dd>
                    </div>
                  )}
                </dl>
              </div>
            )}
          </div>

          <aside className="k-subs-summary" aria-label="Total a pagar">
            <p className="k-co-label">{prepaid ? "Hoy pagas" : "Primer envío"}</p>
            <p className="k-subs-price" aria-live="polite">
              {formatEur(chargeToday)}
              <small>
                {prepaid
                  ? `${formatEur(pricePerShipment)} / envío · ${billing} envíos · envío gratis`
                  : `${formatEur(pricePerShipment)} / envío · 12 % menos que en tienda`}
              </small>
            </p>
            <p className="k-subs-pay-note">
              {checkoutStep === "confirm"
                ? `Se cobrará con ${payLabel} y se enviará a ${address.city || "la dirección indicada"}.`
                : "Completa los pasos para activar el plan."}
            </p>
            {checkoutStep === "confirm" ? (
              <button type="button" className="k-btn-solid" onClick={subscribe} disabled={paying} aria-busy={paying}>
                {paying ? "Procesando…" : `Pagar — ${formatEur(chargeToday)}`}
              </button>
            ) : (
              <p className="k-subs-pay-note">El cobro se hace en el último paso.</p>
            )}
            <button type="button" className="k-text-link" onClick={goConfig} disabled={paying}>
              — Volver a la configuración
            </button>
            <ul className="k-subs-guarantees">
              <li>Pausa o cancela cuando quieras</li>
              <li>Envío gratis</li>
              <li>Tostado la semana del envío</li>
            </ul>
          </aside>
        </div>
      </section>
    )
  }

  return (
    <section className="k-subs">
      <header className="k-subs-intro">
        {onBack && (
          <button type="button" className="k-text-link k-subs-back" onClick={onBack}>
            — Volver
          </button>
        )}
        <h1 className="k-view-title">Suscripciones</h1>
        <p className="k-prose k-lede">Café recién tostado a tu ritmo. Eliges el café, el formato y cada cuánto; nosotros tostamos la semana del envío.</p>
      </header>

      <div className="k-subs-layout">
        <div className="k-subs-steps">
          <section className="k-subs-step" aria-labelledby="k-sub-step-1">
            <h2 id="k-sub-step-1">
              <span>01</span> Café
            </h2>
            <div className="k-rows" role="radiogroup" aria-label="Café">
              <button type="button" role="radio" aria-checked={coffee === "seleccion"} onClick={() => setCoffee("seleccion")}>
                <i aria-hidden="true">{coffee === "seleccion" ? "●" : ""}</i>
                <span>Selección del tostador</span>
                <small>Rotativo · un café distinto en cada envío</small>
              </button>
              {visible.map((l) => (
                <button key={l.id} type="button" role="radio" aria-checked={coffee === l.id} onClick={() => setCoffee(l.id)}>
                  <i aria-hidden="true">{coffee === l.id ? "●" : ""}</i>
                  <span>{l.name}</span>
                  <small>{l.notes.join(" · ")}</small>
                </button>
              ))}
            </div>
            {!showAll && (
              <button type="button" className="k-text-link" onClick={() => setShowAll(true)}>
                — Ver toda la carta ({SUB_COFFEES.length})
              </button>
            )}
          </section>

          <section className="k-subs-step" aria-labelledby="k-sub-step-2">
            <h2 id="k-sub-step-2">
              <span>02</span> Formato
            </h2>
            <InlineOptions<BagSizeOption> label="Tamaño" value={size} onChange={setSize} options={BAG_SIZES.map((s) => ({ value: s.id, label: s.label }))} />
            <InlineOptions<"grano" | "molido">
              label="Café"
              value={ground ? "molido" : "grano"}
              onChange={(v) => setGround(v === "molido")}
              options={[
                { value: "grano", label: "En grano" },
                { value: "molido", label: "Molido" },
              ]}
            />
            {ground && (
              <InlineOptions<GrindOption> label="Molienda" value={grind} onChange={setGrind} options={GROUND_OPTIONS.map((g) => ({ value: g.id, label: g.id }))} />
            )}
          </section>

          <section className="k-subs-step" aria-labelledby="k-sub-step-3">
            <h2 id="k-sub-step-3">
              <span>03</span> Envío y cobro
            </h2>
            <p className="k-co-hint">Como en specialty: eliges cada cuánto llega el café y si pagas envío a envío o adelantas un bloque.</p>

            <h3 className="k-subs-subhead">Envío</h3>
            <div className="k-rows" role="radiogroup" aria-label="Frecuencia de envío">
              {CADENCES.map((c) => (
                <button key={c.weeks} type="button" role="radio" aria-checked={cadence === c.weeks} onClick={() => setCadence(c.weeks)}>
                  <i aria-hidden="true">{cadence === c.weeks ? "●" : ""}</i>
                  <span>{c.label}</span>
                  <small>
                    {c.note} · primer envío {shipmentDates(c.weeks, 1)[0]}
                  </small>
                </button>
              ))}
            </div>

            <h3 className="k-subs-subhead">Cobro</h3>
            <div className="k-rows" role="radiogroup" aria-label="Forma de cobro">
              {BILLING_PLANS.map((b) => {
                const unit = subUnitPrice(shopPrice, b.shipments)
                const total = subChargeToday(shopPrice, b.shipments)
                return (
                  <button
                    key={b.shipments}
                    type="button"
                    role="radio"
                    aria-checked={billing === b.shipments}
                    onClick={() => setBilling(b.shipments)}
                  >
                    <i aria-hidden="true">{billing === b.shipments ? "●" : ""}</i>
                    <span>{b.label}</span>
                    <small>
                      {b.shipments === 1
                        ? `${formatEur(unit)} / envío · ${b.note}`
                        : `${formatEur(total)} ahora · ${formatEur(unit)} / envío · ${b.note}`}
                    </small>
                  </button>
                )
              })}
            </div>
          </section>
        </div>

        <aside className="k-subs-summary" aria-label="Resumen de la suscripción">
          <p className="k-co-label">Tu suscripción</p>
          <dl className="k-pairs">
            <div>
              <dt>Café</dt>
              <dd>{planName}</dd>
            </div>
            <div>
              <dt>Formato</dt>
              <dd>
                {sizeObj.label} · {ground ? "Molido" : "En grano"}
              </dd>
            </div>
            {ground && (
              <div>
                <dt>Molienda</dt>
                <dd>{grind}</dd>
              </div>
            )}
            <div>
              <dt>Envío</dt>
              <dd>{cadenceLabel(cadence)}</dd>
            </div>
            <div>
              <dt>Cobro</dt>
              <dd>{billingLabel(billing)}</dd>
            </div>
            <div>
              <dt>En tienda</dt>
              <dd className="is-struck">{formatEur(shopPrice)}</dd>
            </div>
          </dl>
          <p className="k-subs-price" aria-live="polite">
            {formatEur(chargeToday)}
            <small>
              {prepaid
                ? `${formatEur(pricePerShipment)} / envío · ${billing} envíos adelantados`
                : `${formatEur(pricePerShipment)} / envío · 12 % menos que en tienda`}
            </small>
          </p>
          <button type="button" className="k-btn-solid" onClick={goPay}>
            Continuar al pago
          </button>
          <ul className="k-subs-guarantees">
            <li>Pausa o cancela cuando quieras</li>
            <li>Envío gratis</li>
            <li>Tostado la semana del envío</li>
          </ul>
        </aside>
      </div>

      <SubscriptionGuide />

      <div
        className={`k-backdrop ${accountGateOpen ? "open" : ""}`}
        onClick={() => setAccountGateOpen(false)}
      />
      <div
        className={`k-modal-center k-account-gate ${accountGateOpen ? "open" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="k-account-gate-title"
        aria-hidden={!accountGateOpen}
      >
        <div className="k-account-gate-head">
          <h2 id="k-account-gate-title">Necesitas una cuenta</h2>
          <button type="button" className="k-text-link" onClick={() => setAccountGateOpen(false)}>
            Cerrar
          </button>
        </div>
        <p className="k-prose">
          La suscripción se guarda en tu cuenta Kiln para pausarla, cambiar el café o ver el próximo envío.
          En el siguiente paso puedes <strong>crear una cuenta</strong> o <strong>entrar</strong> si ya tienes una.
        </p>
        <button
          type="button"
          className="k-btn-solid"
          onClick={() => {
            setAccountGateOpen(false)
            enterCheckout()
          }}
        >
          Continuar
        </button>
      </div>
    </section>
  )
}

/* ==========================================================================
   REGALOS
   ========================================================================== */
export type GiftKind = "card" | "subscription" | "box"
const GIFT_OPTIONS: { id: GiftKind; title: string; line: string }[] = [
  { id: "card", title: "Tarjeta regalo", line: "De 25 a 100 €. Llega por email el día que elijas." },
  { id: "subscription", title: "Suscripción regalo", line: "Tres, seis o doce meses de café recién tostado." },
  { id: "box", title: "Caja de temporada", line: "Tres cafés de temporada de 250 g en caja." },
]
const CARD_AMOUNTS = [25, 50, 75, 100]
const GIFT_MONTHLY = round2(HOUSE_PRICE * SUB_DISCOUNT)
const BOX_PRICE = 54
const BOX_PHOTO = asset("kiln/gifts/caja-temporada.jpg")

/* Tarjeta en negro con el wordmark y el patrón de marca */
function GiftCardPreview({ title, amount, to, message }: { title: string; amount: string; to: string; message: string }) {
  return (
    <figure className="k-giftcard" aria-label={`Vista previa: ${title}${to ? ` para ${to}` : ""}`}>
      <KilnPattern className="k-giftcard-pattern" color="#ffffff" opacity={0.16} />
      <div className="k-giftcard-top">
        <KilnWordmark />
        <span>{amount}</span>
      </div>
      <figcaption className="k-giftcard-bottom">
        <span>{title}</span>
        <span>{to ? `Para ${to}` : "Para —"}</span>
        {message && <span className="k-giftcard-msg">{message}</span>}
      </figcaption>
    </figure>
  )
}

function GiftVisual({ kind }: { kind: GiftKind }) {
  if (kind === "card") return <GiftCardPreview title="Tarjeta regalo" amount="50 €" to="" message="" />
  if (kind === "box") return <img src={BOX_PHOTO} alt="Caja de temporada con tres bolsas de café" loading="lazy" decoding="async" />
  const lot = COFFEE_LOTS[0]
  return (
    <span className="k-gift-stage">
      <Bag lot={{ name: lot.name, no: lot.no, origin: lot.origin, tone: lot.tone, weight: "250 g" }} size="lg" />
    </span>
  )
}

function GiftsView({
  onAddGift,
  onBack,
  initialKind = "card",
}: {
  onAddGift: (gift: GiftLine) => void
  onBack?: () => void
  initialKind?: GiftKind
}) {
  const [kind, setKind] = useState<GiftKind>(initialKind)
  useEffect(() => {
    setKind(initialKind)
  }, [initialKind])
  const [amount, setAmount] = useState<number>(50)
  const [months, setMonths] = useState<3 | 6 | 12>(6)
  const [to, setTo] = useState<string>("")
  const [email, setEmail] = useState<string>("")
  const [message, setMessage] = useState<string>("")
  const [date, setDate] = useState<string>("")
  const [tried, setTried] = useState<boolean>(false)
  const messageId = useId()

  const option = GIFT_OPTIONS.find((o) => o.id === kind) ?? GIFT_OPTIONS[0]
  const price = kind === "card" ? amount : kind === "subscription" ? round2(months * GIFT_MONTHLY) : BOX_PRICE
  const needsEmail = kind !== "box"
  const errors = {
    to: to.trim().length < 2 ? "Indica el nombre de quien lo recibe." : "",
    email: needsEmail && !EMAIL_RE.test(email.trim()) ? "Introduce un email válido." : "",
  }
  const today = new Date().toISOString().slice(0, 10)
  const when = date ? new Date(`${date}T12:00:00`).toLocaleDateString("es-ES", { day: "numeric", month: "long" }) : "hoy"

  const add = () => {
    setTried(true)
    if (errors.to || errors.email) return
    const detail =
      kind === "card"
        ? `Para ${to.trim()} · se envía ${when}`
        : kind === "subscription"
          ? `${months} meses · para ${to.trim()} · desde ${when}`
          : `Para ${to.trim()} · se envía ${when}`
    onAddGift({
      name: kind === "card" ? `Tarjeta regalo ${amount} €` : kind === "subscription" ? `Suscripción regalo · ${months} meses` : "Caja de temporada",
      detail,
      price,
      image: kind === "box" ? BOX_PHOTO : undefined,
    })
    setTried(false)
  }

  return (
    <section className="k-gifts">
      <header className="k-subs-intro">
        {onBack && (
          <button type="button" className="k-text-link k-subs-back" onClick={onBack}>
            — Volver
          </button>
        )}
        <h1 className="k-view-title">Regalos</h1>
        <p className="k-prose k-lede">Café recién tostado para quien lo disfruta. Tú eliges el día; nosotros lo tostamos esa semana.</p>
      </header>

      <div className="k-gift-options" role="radiogroup" aria-label="Tipo de regalo">
        {GIFT_OPTIONS.map((o) => (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={kind === o.id}
            className={`k-gift-option ${kind === o.id ? "is-selected" : ""}`}
            onClick={() => setKind(o.id)}
          >
            <span className="k-gift-visual">
              <GiftVisual kind={o.id} />
            </span>
            <span className="k-gift-title">{o.title}</span>
            <span className="k-gift-line">{o.line}</span>
          </button>
        ))}
      </div>

      <div className="k-gift-config">
        <form
          className="k-gift-form"
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            add()
          }}
        >
          <h2 className="k-gift-config-title">{option.title}</h2>
          {kind === "card" && (
            <InlineOptions<number> label="Importe" value={amount} onChange={setAmount} options={CARD_AMOUNTS.map((a) => ({ value: a, label: `${a} €` }))} />
          )}
          {kind === "subscription" && (
            <InlineOptions<3 | 6 | 12>
              label="Duración"
              value={months}
              onChange={setMonths}
              options={[
                { value: 3, label: "3 meses" },
                { value: 6, label: "6 meses" },
                { value: 12, label: "12 meses" },
              ]}
            />
          )}
          {kind === "box" && <p className="k-co-hint k-gift-hint">La dirección de entrega se indica al tramitar el pedido.</p>}
          <div className="k-co-fields">
            <Field label="Para" autoComplete="off" value={to} onChange={(e) => setTo(e.target.value)} error={tried ? errors.to || undefined : undefined} />
            {needsEmail && (
              <Field
                label="Email"
                type="email"
                autoComplete="off"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                error={tried ? errors.email || undefined : undefined}
              />
            )}
            <div className="k-field">
              <label htmlFor={messageId}>Mensaje</label>
              <textarea id={messageId} rows={2} maxLength={160} value={message} onChange={(e) => setMessage(e.target.value)} />
            </div>
            <Field label="Fecha de envío" type="date" min={today} value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <button type="submit" className="k-btn-solid">
            Añadir — {formatPrice(price)}
          </button>
        </form>

        <div className="k-gift-preview">
          <p className="k-co-label">{kind === "card" ? "Vista previa" : "Tarjeta que acompaña al regalo"}</p>
          <GiftCardPreview title={option.title} amount={formatPrice(price)} to={to.trim()} message={message.trim()} />
        </div>
      </div>
    </section>
  )
}
