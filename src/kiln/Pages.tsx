"use client"

import React, { useId, useState } from "react"
import { KilnPattern } from "./Brand"
import { Field } from "./Checkout"
import { PHOTOS } from "./data"
import type { ViewName } from "./Components"

/* ==========================================================================
   Marca y ayuda: el mismo molde que la tienda (título, frase, filas)
   ========================================================================== */
type Nav = { onNavigate: (view: ViewName) => void }
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
export const CONTACT_EMAIL = "hola@kilncoffee.es"

function PageIntro({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <header className="k-subs-intro">
      <h1 className="k-view-title">{title}</h1>
      <p className="k-prose k-lede">{children}</p>
    </header>
  )
}

function Rows({ rows }: { rows: [string, React.ReactNode][] }) {
  return (
    <dl className="k-page-rows">
      {rows.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  )
}

function Done({ children }: { children: React.ReactNode }) {
  return (
    <p className="k-page-done" role="status">
      {children}
    </p>
  )
}

/* ---------- Historia ---------- */
const CHAPTERS = [
  { no: "01", title: "Elegir", text: "Compramos el lote por temporada y volvemos cada año al mismo productor." },
  { no: "02", title: "Tostar", text: "Poco, para que el grano diga de dónde viene." },
  { no: "03", title: "Reposar", text: "El café se espera unos días antes de salir. Se tuesta la semana del envío." },
]

export function HistoryView({ onNavigate }: Nav) {
  return (
    <section className="k-page k-history">
      <PageIntro title="Historia">Tostamos para revelar lo que el caficultor ya construyó en el árbol.</PageIntro>
      <figure className="k-history-photo">
        <img src={PHOTOS.roasterDrum} alt="La tostadora en la nave de Kiln" />
      </figure>
      <ol className="k-history-steps">
        {CHAPTERS.map((c) => (
          <li key={c.no}>
            <span className="k-history-no">{c.no}</span>
            <h2>{c.title}</h2>
            {/* El patrón de la marca, una sola vez, como curva de tueste */}
            {c.no === "02" && <KilnPattern className="k-history-curve" color="#ffffff" opacity={0.9} />}
            <p>{c.text}</p>
          </li>
        ))}
      </ol>
      <div className="k-page-links">
        <button type="button" className="k-text-link" onClick={() => onNavigate("shop")}>
          — Ver los cafés
        </button>
        <button type="button" className="k-text-link" onClick={() => onNavigate("visit")}>
          — Visítanos
        </button>
      </div>
    </section>
  )
}

/* ---------- Visítanos ---------- */
export function VisitView() {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState("")
  const [day, setDay] = useState("")
  const [people, setPeople] = useState("2")
  const [tried, setTried] = useState(false)
  const [booked, setBooked] = useState(false)
  const today = new Date().toISOString().slice(0, 10)
  const peopleNumber = Number(people)
  const errors = {
    name: name.trim().length < 2 ? "Indica tu nombre." : "",
    day: !day || day < today ? "Elige un día a partir de hoy." : "",
    people: !Number.isInteger(peopleNumber) || peopleNumber < 1 || peopleNumber > 8 ? "De 1 a 8 personas." : "",
  }
  const show = (key: keyof typeof errors) => (tried && errors[key]) || undefined

  return (
    <section className="k-page k-visit">
      <PageIntro title="Visítanos">
        La barra comparte espacio con la nave de tueste, separada solo por vidrio y acero. Ven a tomar un V60 o a recoger tu pedido
        sin envío.
      </PageIntro>
      <div className="k-visit-layout">
        <figure className="k-visit-photo">
          <img src={PHOTOS.studioCafe} alt="La barra de Kiln junto a la nave de tueste" />
        </figure>
        <div className="k-visit-info">
          <Rows
            rows={[
              ["Dirección", "Nave de 1924, número 118 · 08005 Barcelona"],
              ["Entre semana", "De lunes a viernes, de 08:00 a 18:30 h"],
              ["Fin de semana", "Sábados y domingos, de 09:00 a 19:00 h"],
              ["Cómo llegar", "Metro L4 Llacuna, a 3 minutos · Bicing, estación 142 · Aparcamiento de bicis dentro"],
            ]}
          />
          <p className="k-page-note">Espacio tranquilo: sin portátiles en las mesas el fin de semana.</p>

          {booked ? (
            <Done>Mesa reservada. Te escribimos para confirmarla.</Done>
          ) : !open ? (
            <button type="button" className="k-text-link k-visit-toggle" aria-expanded={false} onClick={() => setOpen(true)}>
              — Reservar mesa
            </button>
          ) : (
            <form
              className="k-page-form"
              noValidate
              onSubmit={(e) => {
                e.preventDefault()
                setTried(true)
                if (!Object.values(errors).some(Boolean)) setBooked(true)
              }}
            >
              <div className="k-co-fields">
                <Field label="Nombre" autoComplete="name" autoFocus value={name} onChange={(e) => setName(e.target.value)} error={show("name")} />
                <div className="k-co-row">
                  <Field label="Día" type="date" min={today} value={day} onChange={(e) => setDay(e.target.value)} error={show("day")} />
                  <Field
                    label="Personas"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={8}
                    value={people}
                    onChange={(e) => setPeople(e.target.value)}
                    error={show("people")}
                  />
                </div>
              </div>
              <button type="submit" className="k-btn-solid">
                Reservar
              </button>
            </form>
          )}
        </div>
      </div>
    </section>
  )
}

/* ---------- Formulario de mensaje: Profesionales y Contacto ---------- */
function MessageForm({ fields }: { fields: ("name" | "venue" | "email" | "city" | "message")[] }) {
  const [values, setValues] = useState<Record<string, string>>({})
  const [tried, setTried] = useState(false)
  const [sent, setSent] = useState(false)
  const messageId = useId()
  const value = (key: string) => values[key] ?? ""
  const set = (key: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setValues((v) => ({ ...v, [key]: e.target.value }))
  const errors: Record<string, string> = {
    name: value("name").trim().length < 2 ? "Indica tu nombre." : "",
    venue: fields.includes("venue") && value("venue").trim().length < 2 ? "Indica el nombre del local." : "",
    email: !EMAIL_RE.test(value("email").trim()) ? "Introduce un email válido." : "",
    city: fields.includes("city") && value("city").trim().length < 2 ? "Indica la ciudad." : "",
    message: fields.includes("message") && value("message").trim().length < 10 ? "Cuéntanos un poco más (10 caracteres como mínimo)." : "",
  }
  const show = (key: string) => (tried && errors[key]) || undefined

  if (sent) return <Done>Mensaje enviado. Te escribimos en un día.</Done>
  return (
    <form
      className="k-page-form"
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        setTried(true)
        if (!Object.values(errors).some(Boolean)) setSent(true)
      }}
    >
      <div className="k-co-fields">
        {fields.includes("name") && <Field label="Nombre" autoComplete="name" value={value("name")} onChange={set("name")} error={show("name")} />}
        {fields.includes("venue") && <Field label="Local" autoComplete="organization" value={value("venue")} onChange={set("venue")} error={show("venue")} />}
        {fields.includes("email") && <Field label="Email" type="email" autoComplete="email" value={value("email")} onChange={set("email")} error={show("email")} />}
        {fields.includes("city") && <Field label="Ciudad" autoComplete="address-level2" value={value("city")} onChange={set("city")} error={show("city")} />}
        {fields.includes("message") && (
          <div className={`k-field ${show("message") ? "is-error" : ""}`}>
            <label htmlFor={messageId}>Mensaje</label>
            <textarea
              id={messageId}
              rows={4}
              value={value("message")}
              onChange={set("message")}
              aria-invalid={!!show("message")}
              aria-describedby={show("message") ? `${messageId}-error` : undefined}
            />
            {show("message") && (
              <p id={`${messageId}-error`} className="k-field-error">
                {show("message")}
              </p>
            )}
          </div>
        )}
      </div>
      <button type="submit" className="k-btn-solid">
        Enviar
      </button>
    </form>
  )
}

/* ---------- Profesionales ---------- */
export function WholesaleView() {
  return (
    <section className="k-page">
      <PageIntro title="Profesionales">Café para barras, oficinas y restaurantes, tostado la semana del envío.</PageIntro>
      <ul className="k-page-lines">
        <li>Pedido mínimo de 3 kg a la semana.</li>
        <li>Factura mensual a nombre del local.</li>
        <li>El mismo café de la carta, sin mezclas aparte.</li>
        <li>Pausa los envíos cuando cierre el local.</li>
      </ul>
      <MessageForm fields={["name", "venue", "email", "city"]} />
    </section>
  )
}

/* ---------- Ayuda ---------- */
export function ShippingView({ onNavigate }: Nav) {
  return (
    <section className="k-page">
      <PageIntro title="Envíos">Tostamos y salimos al día siguiente.</PageIntro>
      <Rows
        rows={[
          ["Península", "24 a 48 h. Gratis desde 38 €; por debajo, 3,90 €."],
          [
            "Recogida en la barra",
            <>
              Gratis.{" "}
              <button type="button" className="k-text-link" onClick={() => onNavigate("visit")}>
                — Visítanos
              </button>
            </>,
          ],
          [
            "Islas y resto de Europa",
            <>
              Bajo consulta.{" "}
              <button type="button" className="k-text-link" onClick={() => onNavigate("contact")}>
                — Escribirnos
              </button>
            </>,
          ],
        ]}
      />
    </section>
  )
}

export function ReturnsView({ onNavigate }: Nav) {
  return (
    <section className="k-page">
      <PageIntro title="Devoluciones">Si la bolsa no se ha abierto, tienes 14 días para devolverla.</PageIntro>
      <Rows
        rows={[
          ["Café abierto", "No se devuelve."],
          ["Objetos", "14 días desde la entrega."],
          [
            "Cómo",
            <button key="contact" type="button" className="k-text-link" onClick={() => onNavigate("contact")}>
              — Escribirnos
            </button>,
          ],
        ]}
      />
    </section>
  )
}

const FAQ: [string, string][] = [
  ["¿Cuándo se tuesta?", "La semana del pedido, o la semana del envío si es suscripción."],
  ["¿Puedo pausar la suscripción?", "Sí, desde Cuenta. También puedes saltar un envío o cambiar el café."],
  ["¿El envío es gratis?", "Desde 38 €. Si no, 3,90 €."],
  ["¿Muele el café?", "Sí. En la ficha se elige en grano o molido, y el método."],
  ["¿De dónde es el café?", "Cada ficha enlaza con su productor en Origen."],
  ["¿Tenéis barra?", "Sí. Está en Visítanos, junto a la nave."],
]

export function FaqView() {
  const [open, setOpen] = useState<number | null>(null)
  const id = useId()
  return (
    <section className="k-page">
      <PageIntro title="Preguntas frecuentes">Lo que más nos preguntan, en dos líneas.</PageIntro>
      <ul className="k-faq">
        {FAQ.map(([question, answer], i) => {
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
  )
}

export function ContactView() {
  return (
    <section className="k-page">
      <PageIntro title="Contacto">Escríbenos por lo que sea: un pedido, una suscripción o un café que no encuentras.</PageIntro>
      <Rows rows={[["Email", <a key="mail" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>]]} />
      <MessageForm fields={["name", "email", "message"]} />
    </section>
  )
}
