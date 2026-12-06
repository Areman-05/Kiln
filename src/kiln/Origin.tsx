"use client"

import React from "react"
import { PRODUCERS, type Producer } from "./data"
import type { ViewName } from "./Components"

const PRINCIPLES = [
  {
    title: "Relación directa",
    text: "Viajamos, catamos en origen y hablamos con quien cultiva y procesa. Preferimos socios de años a lotes anónimos de escaparate.",
  },
  {
    title: "Precio justo y público",
    text: "Pagamos por encima del mercado de commodity y acordamos el precio antes de cerrar el lote. Sin subasta opaca ni prima de marketing vacía.",
  },
  {
    title: "Solo temporada",
    text: "Compramos fresco de cosecha y volvemos cuando hay calidad. Si el lote se acaba, se acaba: la carta sigue al calendario, no al stock eterno.",
  },
]

/* ==========================================================================
   ORIGEN: las personas detrás de cada café (estilo Workshop / Wendelboe)
   ========================================================================== */
export function OriginView({
  onViewCoffees,
  onNavigate,
}: {
  onViewCoffees: (producer: Producer) => void
  onNavigate: (view: ViewName) => void
}) {
  return (
    <section className="k-origin">
      <header className="k-origin-intro">
        <h1 className="k-view-title">Origen</h1>
        <p className="k-prose k-lede">
          Conocemos a cada persona detrás de cada café. Elegimos poco, pagamos bien y volvemos cada año a las mismas fincas y estaciones: el
          café bueno nace de relaciones, no de un catálogo anónimo.
        </p>
        <p className="k-origin-lead">
          En Kiln el sourcing no es un apartado de marketing. Es la base del tueste: si el grano no llega limpio, dulce y trazable, no hay curva
          que lo salve. Por eso esta página habla de ellos — y de cómo compramos juntos.
        </p>
      </header>

      <section className="k-origin-block" aria-labelledby="k-origin-how">
        <p className="k-co-label">Cómo compramos</p>
        <h2 id="k-origin-how" className="k-origin-heading">
          Tres reglas que no negociamos
        </h2>
        <ol className="k-origin-principles">
          {PRINCIPLES.map((principle, i) => (
            <li key={principle.title}>
              <span>{String(i + 1).padStart(2, "0")}</span>
              <div>
                <strong>{principle.title}</strong>
                <p>{principle.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="k-origin-block" aria-labelledby="k-origin-people">
        <p className="k-co-label">Productores</p>
        <h2 id="k-origin-people" className="k-origin-heading">
          Con quién trabajamos
        </h2>
        <p className="k-origin-lead">
          Cada ficha es una relación en curso: cuándo empezamos, cómo trabajan y por qué seguimos comprando. Desde aquí puedes ver los cafés
          que tenemos de cada uno en carta.
        </p>

        <div className="k-origin-list">
          {PRODUCERS.map((producer, i) => (
            <article
              key={producer.id}
              id={`productor-${producer.id}`}
              className={`k-producer ${i % 2 === 1 ? "is-reverse" : ""}`}
              aria-labelledby={`productor-${producer.id}-nombre`}
            >
              <figure className="k-producer-photo">
                <img src={producer.photo} alt={`Paisaje de ${producer.region}, ${producer.country}`} loading="lazy" decoding="async" />
              </figure>
              <div className="k-producer-body">
                <h3 id={`productor-${producer.id}-nombre`}>{producer.name}</h3>
                <dl className="k-pairs">
                  <div>
                    <dt>País</dt>
                    <dd>{producer.country}</dd>
                  </div>
                  <div>
                    <dt>Región</dt>
                    <dd>{producer.region}</dd>
                  </div>
                  <div>
                    <dt>Altitud</dt>
                    <dd>{producer.altitude}</dd>
                  </div>
                  <div>
                    <dt>Con Kiln desde</dt>
                    <dd>{producer.since}</dd>
                  </div>
                </dl>
                <p className="k-prose">{producer.text}</p>
                <button type="button" className="k-text-link" onClick={() => onViewCoffees(producer)}>
                  — Ver sus cafés
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="k-origin-close" aria-labelledby="k-origin-sigue">
        <h2 id="k-origin-sigue" className="k-origin-heading">
          Seguir el hilo
        </h2>
        <p className="k-origin-lead">
          El origen es la mitad de la historia. La otra es cómo tostamos en Barcelona — y lo que hay ahora en carta.
        </p>
        <div className="k-page-links">
          <button type="button" className="k-text-link" onClick={() => onNavigate("studio")}>
            — Historia de Kiln
          </button>
          <button type="button" className="k-text-link" onClick={() => onNavigate("shop")}>
            — Ver los cafés
          </button>
        </div>
      </section>
    </section>
  )
}
