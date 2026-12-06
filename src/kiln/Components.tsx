"use client"

import React from "react"
import { lotPhoto, roastLabel, stockOf, type BagSizeOption, type CoffeeLot, type GrindOption } from "./data"

export type ViewName =
  | "home"
  | "shop"
  | "product"
  | "subscriptions"
  | "studio"
  | "visit"
  | "wholesale"
  | "brew"
  | "checkout"
  | "news"
  | "origin"
  | "objects"
  | "object"
  | "account"
  | "shipping"
  | "returns"
  | "faq"
  | "contact"

export type SubTab = "personal" | "gift"

export type CartItem = {
  key: string
  lotId: string
  name: string
  origin: string
  tone: CoffeeLot["tone"]
  no: string
  size: BagSizeOption
  grind: GrindOption
  purchaseMode: "puntual" | "suscripcion"
  cadenceWeeks?: number
  unitPrice: number
  qty: number
  kind?: "object" | "gift"
  image?: string
}

export type ActiveSubscription = {
  id: string
  planName: string
  size: BagSizeOption
  grind: GrindOption
  bagsPerShipment: number
  cadenceWeeks: number
  billingShipments: number
  roastPreference: string
  status: "Activa" | "Pausada" | "Cancelada"
  nextDeliveryDate: string
  skippedDates: string[]
  pricePerShipment: number
  chargeToday: number
  endsOn?: string
}

export const formatEur = (val: number) =>
  val.toLocaleString("es-ES", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })

/** Migas en ficha: vuelta explícita a la sección + dónde estás. */
export function Crumbs({
  section,
  current,
  onSection,
}: {
  section: string
  current: string
  onSection: () => void
}) {
  return (
    <nav className="k-crumbs" aria-label="Ubicación">
      <button type="button" className="k-crumbs-back" onClick={onSection}>
        <span aria-hidden="true">←</span> {section}
      </button>
      <span className="k-crumbs-sep" aria-hidden="true">
        /
      </span>
      <span className="k-crumbs-here" aria-current="page">
        {current}
      </span>
    </nav>
  )
}

export function LotCard({
  lot,
  onSelectLot,
  photoContext = "shop",
}: {
  lot: CoffeeLot
  onSelectLot: (lot: CoffeeLot) => void
  photoContext?: "shop" | "news"
}) {
  const stock = stockOf(lot)
  const price = stock === "soldout" ? "Agotado" : formatEur(lot.price250)
  return (
    <article className={`k-lot-card ${stock === "soldout" ? "is-soldout" : ""}`} data-lot-id={lot.id}>
      <button type="button" className="k-lot-stage" onClick={() => onSelectLot(lot)} aria-label={`${lot.name}, ${price}. Tostado el ${roastLabel(lot)}. ${lot.origin}`}>
        <span className="k-lot-chips">
          <span className="k-lot-chip">{lot.roast}</span>
        </span>
        <img className="k-lot-photo" src={lotPhoto(lot, photoContext)} alt="" loading="lazy" decoding="async" />
        <span className="k-lot-view" aria-hidden="true">
          Ver producto
        </span>
      </button>

      <div className="k-lot-body">
        <div className="k-lot-headline">
          <button type="button" className="k-lot-title" onClick={() => onSelectLot(lot)}>
            {lot.name}
          </button>
          <span className={`k-lot-price ${stock === "soldout" ? "is-soldout" : ""}`}>{price}</span>
        </div>
        <span className="k-lot-roast">Tostado el {roastLabel(lot)}</span>
        {stock === "last" && <span className="k-lot-roast">Últimas bolsas</span>}
        <span className="k-lot-meta-line">{lot.origin}</span>
      </div>
    </article>
  )
}
