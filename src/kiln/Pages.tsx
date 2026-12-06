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

/* ---------- Historia: la nave en BCN (Origen = fincas; aquí = tueste y barra) ---------- */
const CHAPTERS = [
  {
    no: "01",
    title: "Recibir",
    text: "El verde llega a Gràcia con traza clara. Lo catamos en crudo, lo apartamos por lote y solo entra en curva lo que ya sabíamos dulce en la mesa.",
  },
  {
    no: "02",
    title: "Tostar",
    text: "Una curva por lote, no una receta genérica. Buscamos claridad y dulzor: si la taza no está a la altura, esa tanda no sale.",
  },
  {
    no: "03",
    title: "Reposar y servir",
    text: "Unos días de reposo, luego barra o envío. Tostamos la semana del pedido: lo que bebes no lleva meses en un silo.",
  },
]

const CRAFT = [
  {
    title: "Pequeños a propósito",
    text: "Volumen bajo para catar cada tanda, corregir al día siguiente y no diluir el criterio con un catálogo infinito.",
  },
  {
    title: "La curva no tapa el origen",
    text: "El trabajo duro ya está en la finca. Aquí solo revelamos: sin tueste oscuro que unifique, sin “firma” que tape el lugar.",
  },
  {
    title: "Misma exigencia en barra y bolsa",
    text: "Lo que sale en V60 en Gràcia es el mismo lote que enviamos a casa. Sin segunda calidad para retail.",
  },
]

const PLACE_FACTS = [
  { title: "Dónde", text: "Carrer de Verdi 48 · Gràcia, Barcelona" },
  { title: "Qué ver", text: "Tostadora, cata y la carta de la semana en la misma sala" },
  { title: "Cuándo", text: "Entre semana 08:00–18:30 · Fin de semana 09:00–19:00" },
]

export function HistoryView({ onNavigate }: Nav) {
  return (
    <section className="k-page k-history">
      <PageIntro title="Historia">
        Origen cuenta con quién compramos. Aquí, lo que pasa en la nave de Gràcia: tueste, reposo y la barra donde se decide qué sale.
      </PageIntro>
      <p className="k-page-note k-history-bridge">
        ¿Las fincas y el precio?{" "}
        <button type="button" className="k-text-link" onClick={() => onNavigate("origin")}>
          — Ir a Origen
        </button>
      </p>

      <figure className="k-history-photo">
        <img src={PHOTOS.roasterDrum} alt="La tostadora en la nave de Kiln" loading="lazy" decoding="async" />
      </figure>

      <section className="k-history-block" aria-labelledby="k-history-oficio">
        <p className="k-co-label">En la nave</p>
        <h2 id="k-history-oficio" className="k-history-heading">
          Del saco a la taza
        </h2>
        <p className="k-history-lead">
          Tres pasos que no saltamos. Kiln es pequeño a propósito: así podemos catar, corregir y enviar sin diluir el criterio.
        </p>
        <ol className="k-history-steps">
          {CHAPTERS.map((c) => (
            <li key={c.no}>
              <span className="k-history-no">{c.no}</span>
              <h3>{c.title}</h3>
              {c.no === "02" && <KilnPattern className="k-history-curve" color="#ffffff" opacity={0.9} />}
              <p>{c.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="k-history-block" aria-labelledby="k-history-creemos">
        <p className="k-co-label">Oficio</p>
        <h2 id="k-history-creemos" className="k-history-heading">
          Cómo tostamos
        </h2>
        <ul className="k-history-beliefs">
          {CRAFT.map((b) => (
            <li key={b.title}>
              <h3>{b.title}</h3>
              <p>{b.text}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="k-history-split" aria-labelledby="k-history-lugar">
        <figure className="k-history-photo is-side">
          <img src={PHOTOS.visitCafe} alt="La barra de Kiln en Gràcia" loading="lazy" decoding="async" />
        </figure>
        <div>
          <p className="k-co-label">El lugar</p>
          <h2 id="k-history-lugar" className="k-history-heading">
            Tostadero y barra, misma sala
          </h2>
          <p className="k-prose">
            En Gràcia la máquina y la barra comparten aire. No es un showroom: es el taller donde se decide qué sale y qué no.
          </p>
          <ul className="k-history-values" aria-label="Datos del local">
            {PLACE_FACTS.map((v) => (
              <li key={v.title}>
                <strong>{v.title}</strong>
                <span>{v.text}</span>
              </li>
            ))}
          </ul>
          <button type="button" className="k-text-link" onClick={() => onNavigate("visit")}>
            — Visítanos
          </button>
        </div>
      </section>

      <section className="k-history-block k-history-close" aria-labelledby="k-history-sigue">
        <h2 id="k-history-sigue" className="k-history-heading">
          Seguir el hilo
        </h2>
        <p className="k-history-lead">Café de la semana, las personas detrás, o la mesa en Gràcia.</p>
        <div className="k-page-links">
          <button type="button" className="k-text-link" onClick={() => onNavigate("shop")}>
            — Ver los cafés
          </button>
          <button type="button" className="k-text-link" onClick={() => onNavigate("origin")}>
            — Conocer el origen
          </button>
          <button type="button" className="k-text-link" onClick={() => onNavigate("visit")}>
            — Visítanos
          </button>
        </div>
      </section>
    </section>
  )
}

/* ---------- Visítanos (barra + tostadero, estilo Sey / Wendelboe) ---------- */
const VISIT_MAPS =
  "https://www.google.com/maps/search/?api=1&query=Carrer+de+Verdi+48+08012+Barcelona"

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
        Barra y tostadero en Gràcia. Ven a catar lo de la semana, a recoger un pedido o a tomarte un V60 mientras se tuesta el siguiente lote.
      </PageIntro>

      <div className="k-visit-layout">
        <figure className="k-visit-photo">
          <img src={PHOTOS.visitCafe} alt="La barra de Kiln en Gràcia, Barcelona" loading="lazy" decoding="async" />
        </figure>

        <div className="k-visit-info">
          <p className="k-co-label">Kiln Gràcia</p>
          <h2 className="k-visit-place">Carrer de Verdi 48</h2>
          <p className="k-visit-city">08012 Barcelona</p>

          <ul className="k-visit-offers">
            <li>Espresso y filtro de la carta del día</li>
            <li>Recogida de pedidos sin coste de envío</li>
            <li>Café en grano tostado esa misma semana</li>
          </ul>

          <Rows
            rows={[
              [
                "Dirección",
                <>
                  Carrer de Verdi 48 · 08012 Barcelona{" "}
                  <a href={VISIT_MAPS} target="_blank" rel="noreferrer">
                    Ver en el mapa
                  </a>
                </>,
              ],
              ["Entre semana", "Lunes a viernes · 08:00 – 18:30"],
              ["Fin de semana", "Sábado y domingo · 09:00 – 19:00"],
              ["Cómo llegar", "Metro L3 Fontana · L4 Joanic · FGC Gràcia"],
            ]}
          />
          <p className="k-page-note">Espacio tranquilo: sin portátiles en mesa el fin de semana. Mesas limitadas; reserva si vienes en grupo.</p>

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
const CONTACT_TOPICS = ["Pedido o envío", "Suscripción", "Devolución", "Otro"] as const

function MessageForm({ fields }: { fields: ("name" | "venue" | "email" | "city" | "topic" | "message")[] }) {
  const [values, setValues] = useState<Record<string, string>>({})
  const [tried, setTried] = useState(false)
  const [sent, setSent] = useState(false)
  const messageId = useId()
  const topicId = useId()
  const value = (key: string) => values[key] ?? ""
  const set = (key: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setValues((v) => ({ ...v, [key]: e.target.value }))
  const errors: Record<string, string> = {
    name: value("name").trim().length < 2 ? "Indica tu nombre." : "",
    venue: fields.includes("venue") && value("venue").trim().length < 2 ? "Indica el nombre del local." : "",
    email: !EMAIL_RE.test(value("email").trim()) ? "Introduce un email válido." : "",
    city: fields.includes("city") && value("city").trim().length < 2 ? "Indica la ciudad." : "",
    topic: fields.includes("topic") && !value("topic") ? "Elige un motivo." : "",
    message: fields.includes("message") && value("message").trim().length < 10 ? "Cuéntanos un poco más (10 caracteres como mínimo)." : "",
  }
  const show = (key: string) => (tried && errors[key]) || undefined

  if (sent) return <Done>Mensaje enviado. Te respondemos en un día hábil.</Done>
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
        {fields.includes("topic") && (
          <div className={`k-field ${show("topic") ? "is-error" : ""}`}>
            <label htmlFor={topicId}>Motivo</label>
            <select
              id={topicId}
              value={value("topic")}
              onChange={set("topic")}
              aria-invalid={!!show("topic")}
              aria-describedby={show("topic") ? `${topicId}-error` : undefined}
            >
              <option value="">Elige un motivo</option>
              {CONTACT_TOPICS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            {show("topic") && (
              <p id={`${topicId}-error`} className="k-field-error">
                {show("topic")}
              </p>
            )}
          </div>
        )}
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

/* ---------- Profesionales (wholesale / trade, estilo Sey · Workshop) ---------- */
const TRADE_PILLARS = [
  {
    title: "Café",
    text: "Los mismos lotes de temporada que en la carta. Espresso de casa, filtro rotativo y decaf cuando hace falta — sin mezclas aparte para trade.",
  },
  {
    title: "Equipo",
    text: "Te orientamos en máquina, molino y filtración según tu volumen y estilo de servicio. No vendemos catálogo: ayudamos a acertar el setup.",
  },
  {
    title: "Formación",
    text: "Calibración, espresso, leche y filtro con tu equipo. Seguimiento cuando cambie el lote o abras un segundo punto de venta.",
  },
]

const TRADE_PARTNERS = [
  { name: "Bar Verdi", city: "Gràcia" },
  { name: "Casa Llotja", city: "Born" },
  { name: "Oficina 22", city: "Eixample" },
  { name: "Hotel Mira", city: "Gótico" },
  { name: "Cuina Nova", city: "Poblenou" },
  { name: "Atelier Pau", city: "Sant Antoni" },
]

export function WholesaleView() {
  const scrollToForm = () => {
    document.getElementById("k-trade-form")?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  return (
    <section className="k-page k-trade">
      <PageIntro title="Profesionales">
        Café para bares, restaurantes y oficinas. Buscamos partners que cuiden la taza tanto como nosotros: calidad, transparencia de precio y relación a largo plazo con el origen.
      </PageIntro>
      <div className="k-trade-hero-cta">
        <button type="button" className="k-btn-solid" onClick={scrollToForm}>
          Solicitar cuenta trade
        </button>
        <a className="k-text-link" href="mailto:profesionales@kilncoffee.es">
          — profesionales@kilncoffee.es
        </a>
      </div>

      <section className="k-history-block" aria-labelledby="k-trade-partners" aria-label="Partners">
        <p className="k-co-label">En Barcelona</p>
        <h2 id="k-trade-partners" className="k-history-heading">
          Con quién trabajamos
        </h2>
        <p className="k-history-lead">Barras, cocinas y oficinas que sirven el mismo café de temporada que ves en carta.</p>
        <ul className="k-trade-partners">
          {TRADE_PARTNERS.map((p) => (
            <li key={p.name}>
              <strong>{p.name}</strong>
              <span>{p.city}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="k-history-block" aria-labelledby="k-trade-programa">
        <p className="k-co-label">El programa</p>
        <h2 id="k-trade-programa" className="k-history-heading">
          Qué incluye
        </h2>
        <p className="k-history-lead">
          Wholesale a medida: desde el menú de café hasta el día a día en barra. Tostamos la semana del envío y adaptamos ritmos a tu servicio.
        </p>
        <ul className="k-history-steps k-trade-pillars">
          {TRADE_PILLARS.map((p) => (
            <li key={p.title}>
              <h3>{p.title}</h3>
              <p>{p.text}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="k-history-block" aria-labelledby="k-trade-condiciones">
        <p className="k-co-label">Condiciones</p>
        <h2 id="k-trade-condiciones" className="k-history-heading">
          Cómo funciona
        </h2>
        <Rows
          rows={[
            ["Pedido mínimo", "3 kg a la semana, en el ritmo que marque tu barra."],
            ["Facturación", "Factura mensual a nombre del local o empresa."],
            ["Carta", "El mismo café de temporada; sin lotes “solo wholesale”."],
            ["Pausas", "Puedes pausar envíos cuando el local cierre o baje el ritmo."],
            ["Contacto", <a href="mailto:profesionales@kilncoffee.es">profesionales@kilncoffee.es</a>],
          ]}
        />
      </section>

      <section className="k-trade-enquire" aria-labelledby="k-trade-form">
        <p className="k-co-label">Solicitud</p>
        <h2 id="k-trade-form" className="k-history-heading">
          Cuéntanos de tu local
        </h2>
        <p className="k-history-lead">
          Nombre, ciudad y un poco de contexto bastan. Te respondemos en un día hábil para ver si encajamos.
        </p>
        <MessageForm fields={["name", "venue", "email", "city", "message"]} />
      </section>
    </section>
  )
}

/* ---------- Envíos (tueste → salida → plazos, estilo Workshop / Square Mile) ---------- */
const SHIP_STEPS = [
  {
    no: "01",
    title: "Pedido",
    text: "Entras el pedido cualquier día. Si cae en fin de semana o festivo, entra en el siguiente lote laborable.",
  },
  {
    no: "02",
    title: "Tueste",
    text: "Tostamos la semana del envío, no de un stock frío. El café reposa lo justo y sale fresco.",
  },
  {
    no: "03",
    title: "Salida",
    text: "Sale al día laborable siguiente del tueste, con seguimiento. En península suele llegar en 24–48 h.",
  },
]

export function ShippingView({ onNavigate }: Nav) {
  return (
    <section className="k-page k-shipping">
      <PageIntro title="Envíos">
        Tostamos y salimos al día laborable siguiente. Gratis en península desde 38 € — o recoges en Gràcia sin coste.
      </PageIntro>

      <section className="k-history-block" aria-labelledby="k-ship-ritmo">
        <p className="k-co-label">Ritmo</p>
        <h2 id="k-ship-ritmo" className="k-history-heading">
          Del pedido a tu puerta
        </h2>
        <p className="k-history-lead">Tres pasos fijos. Así el café llega dulce y limpio, no con meses en almacén.</p>
        <ol className="k-history-steps">
          {SHIP_STEPS.map((s) => (
            <li key={s.no}>
              <span className="k-history-no">{s.no}</span>
              <h3>{s.title}</h3>
              <p>{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="k-history-block" aria-labelledby="k-ship-zonas">
        <p className="k-co-label">Tarifas y plazos</p>
        <h2 id="k-ship-zonas" className="k-history-heading">
          Dónde enviamos
        </h2>
        <Rows
          rows={[
            ["Península", "24–48 h laborables. Gratis desde 38 €; por debajo, 3,90 €. Con seguimiento."],
            [
              "Recogida en Gràcia",
              <>
                Gratis · Verdi 48. Lista el día del tueste desde las 16:00.{" "}
                <button type="button" className="k-text-link" onClick={() => onNavigate("visit")}>
                  — Visítanos
                </button>
              </>,
            ],
            [
              "Baleares y Canarias",
              <>
                3–5 días laborables. Coste según peso — te lo confirmamos al pedir.{" "}
                <button type="button" className="k-text-link" onClick={() => onNavigate("contact")}>
                  — Escribirnos
                </button>
              </>,
            ],
            [
              "Resto de Europa",
              <>
                3–6 días laborables aprox. Aduanas a cargo del destinatario si aplican.{" "}
                <button type="button" className="k-text-link" onClick={() => onNavigate("contact")}>
                  — Consultar
                </button>
              </>,
            ],
          ]}
        />
        <p className="k-page-note">
          Comprueba la dirección en el checkout: no podemos responder de retrasos por datos incorrectos. Suscripciones: el envío de café va incluido.
        </p>
      </section>

      <section className="k-history-block k-history-close" aria-labelledby="k-ship-sigue">
        <h2 id="k-ship-sigue" className="k-history-heading">
          Si algo no encaja
        </h2>
        <p className="k-history-lead">Bolsa sin abrir, objeto dañado o un retraso raro — aquí el siguiente paso.</p>
        <div className="k-page-links">
          <button type="button" className="k-text-link" onClick={() => onNavigate("returns")}>
            — Devoluciones
          </button>
          <button type="button" className="k-text-link" onClick={() => onNavigate("faq")}>
            — Preguntas frecuentes
          </button>
          <button type="button" className="k-text-link" onClick={() => onNavigate("contact")}>
            — Contacto
          </button>
        </div>
      </section>
    </section>
  )
}

/* ---------- Devoluciones (café vs objetos vs incidencias, estilo Workshop / Square Mile) ---------- */
const RETURN_STEPS = [
  {
    no: "01",
    title: "Escríbenos",
    text: "Antes de enviar nada, cuéntanos el pedido y el motivo. Así te decimos si procede cambio, reembolso o recogida.",
  },
  {
    no: "02",
    title: "Confirmamos",
    text: "Te respondemos en un día hábil con la dirección de retorno o la solución (reposición, abono, investigación de envío).",
  },
  {
    no: "03",
    title: "Resolvemos",
    text: "Café cerrado o objetos en buen estado: reembolso o cambio. Incidencias de calidad o daño: lo arreglamos sin que pagues el retorno.",
  },
]

export function ReturnsView({ onNavigate }: Nav) {
  return (
    <section className="k-page k-returns">
      <PageIntro title="Devoluciones">
        Café y objetos no van igual. Aquí va qué se puede devolver, qué no, y cómo empezar — siempre escribiéndonos primero.
      </PageIntro>

      <section className="k-history-block" aria-labelledby="k-ret-cafe">
        <p className="k-co-label">Café</p>
        <h2 id="k-ret-cafe" className="k-history-heading">
          Bolsas
        </h2>
        <Rows
          rows={[
            ["Sin abrir", "14 días desde la entrega. Sello intacto y en su bolsa original."],
            ["Abierta o molida", "No se devuelve: es un producto fresco de consumo."],
            [
              "Calidad",
              <>
                Si la taza no está a la altura, escríbenos enseguida — lo miramos aunque la bolsa esté abierta.{" "}
                <button type="button" className="k-text-link" onClick={() => onNavigate("contact")}>
                  — Contacto
                </button>
              </>,
            ],
          ]}
        />
        <p className="k-page-note">No reponemos café si el pedido se hizo mal (tueste, molienda o tamaño elegidos por error).</p>
      </section>

      <section className="k-history-block" aria-labelledby="k-ret-objetos">
        <p className="k-co-label">Objetos</p>
        <h2 id="k-ret-objetos" className="k-history-heading">
          Equipo y piezas
        </h2>
        <Rows
          rows={[
            ["Cambio de opinión", "14 días desde la entrega. Sin usar, con embalaje original."],
            ["Coste del retorno", "A tu cargo si es arrepentimiento; nosotros lo cubrimos si llegó defectuoso o equivocado."],
            ["Desgaste o mal uso", "No entra como defecto de fabricación."],
          ]}
        />
      </section>

      <section className="k-history-block" aria-labelledby="k-ret-incidencias">
        <p className="k-co-label">Incidencias</p>
        <h2 id="k-ret-incidencias" className="k-history-heading">
          Si algo falla
        </h2>
        <Rows
          rows={[
            ["Pedido incorrecto o dañado", "Escríbenos en 14 días con fotos si puedes. Reponemos o reembolsamos."],
            [
              "No llega",
              <>
                Si en península pasan más de 7 días laborables desde la salida, lo investigamos.{" "}
                <button type="button" className="k-text-link" onClick={() => onNavigate("shipping")}>
                  — Envíos
                </button>
              </>,
            ],
          ]}
        />
      </section>

      <section className="k-history-block" aria-labelledby="k-ret-como">
        <p className="k-co-label">Proceso</p>
        <h2 id="k-ret-como" className="k-history-heading">
          Cómo devolver
        </h2>
        <p className="k-history-lead">Tres pasos. No envíes el paquete hasta que te confirmemos.</p>
        <ol className="k-history-steps">
          {RETURN_STEPS.map((s) => (
            <li key={s.no}>
              <span className="k-history-no">{s.no}</span>
              <h3>{s.title}</h3>
              <p>{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="k-history-block k-history-close" aria-labelledby="k-ret-sigue">
        <h2 id="k-ret-sigue" className="k-history-heading">
          Empezar
        </h2>
        <p className="k-history-lead">Un mensaje con el número de pedido basta.</p>
        <div className="k-page-links">
          <button type="button" className="k-text-link" onClick={() => onNavigate("contact")}>
            — Escribirnos
          </button>
          <button type="button" className="k-text-link" onClick={() => onNavigate("shipping")}>
            — Envíos
          </button>
          <button type="button" className="k-text-link" onClick={() => onNavigate("faq")}>
            — Preguntas frecuentes
          </button>
        </div>
      </section>
    </section>
  )
}

/* ---------- FAQ por temas (estilo Workshop: agrupar + enlazar a políticas) ---------- */
type FaqGo = (v: ViewName) => void
type FaqItem = { q: string; a: (go: FaqGo, openGifts: () => void) => React.ReactNode }
type FaqGroup = { id: string; title: string; items: FaqItem[] }

const FAQ_GROUPS: FaqGroup[] = [
  {
    id: "pedido",
    title: "Pedido y tueste",
    items: [
      {
        q: "¿Cuándo se tuesta?",
        a: () =>
          "La semana del pedido. En suscripción, la semana de ese envío. No mandamos stock con meses en almacén.",
      },
      {
        q: "¿En grano o molido?",
        a: (go) => (
          <>
            En la ficha eliges en grano o molido (y el método). Para máxima frescura recomendamos grano; si no tienes molino, lo preparamos.{" "}
            <button type="button" className="k-text-link" onClick={() => go("brew")}>
              — Preparar
            </button>
          </>
        ),
      },
      {
        q: "¿De dónde es el café?",
        a: (go) => (
          <>
            Cada ficha enlaza con su productor.{" "}
            <button type="button" className="k-text-link" onClick={() => go("origin")}>
              — Origen
            </button>
          </>
        ),
      },
    ],
  },
  {
    id: "envio",
    title: "Envío y devolución",
    items: [
      {
        q: "¿El envío es gratis?",
        a: (go) => (
          <>
            En península, desde 38 € (si no, 3,90 €). Sale al día laborable tras el tueste; llega en 24–48 h. Recogida en Gràcia gratis.{" "}
            <button type="button" className="k-text-link" onClick={() => go("shipping")}>
              — Envíos
            </button>
          </>
        ),
      },
      {
        q: "¿Puedo devolver?",
        a: (go) => (
          <>
            Café sin abrir: 14 días. Abierto o molido: no, salvo problema de calidad. Objetos: 14 días sin usar. Siempre escríbenos antes de enviar.{" "}
            <button type="button" className="k-text-link" onClick={() => go("returns")}>
              — Devoluciones
            </button>
          </>
        ),
      },
      {
        q: "¿Hacéis regalos?",
        a: (_go, openGifts) => (
          <>
            Sí: tarjeta, caja o suscripción para otra persona, con mensaje y fecha.{" "}
            <button type="button" className="k-text-link" onClick={openGifts}>
              — Regalos
            </button>
          </>
        ),
      },
    ],
  },
  {
    id: "sub",
    title: "Suscripción",
    items: [
      {
        q: "¿Puedo pausar la suscripción?",
        a: (go) => (
          <>
            Sí, desde Cuenta. También puedes saltar un envío o cambiar el café.{" "}
            <button type="button" className="k-text-link" onClick={() => go("account")}>
              — Cuenta
            </button>
          </>
        ),
      },
      {
        q: "¿Cómo cancelo?",
        a: (go) => (
          <>
            En Cuenta → Suscripción. La cancelación es inmediata: no se cobra el siguiente ciclo.{" "}
            <button type="button" className="k-text-link" onClick={() => go("account")}>
              — Ir a Cuenta
            </button>
          </>
        ),
      },
    ],
  },
  {
    id: "kiln",
    title: "Kiln",
    items: [
      {
        q: "¿Tenéis barra?",
        a: (go) => (
          <>
            Sí. Kiln Gràcia, Carrer de Verdi 48 — barra y tostadero juntos.{" "}
            <button type="button" className="k-text-link" onClick={() => go("visit")}>
              — Visítanos
            </button>
          </>
        ),
      },
      {
        q: "¿Vendéis a locales?",
        a: (go) => (
          <>
            Sí: café, orientación de equipo y formación. Pedido mínimo 3 kg/semana.{" "}
            <button type="button" className="k-text-link" onClick={() => go("wholesale")}>
              — Profesionales
            </button>
          </>
        ),
      },
    ],
  },
]

export function FaqView({ onNavigate, onOpenGifts }: Nav & { onOpenGifts: () => void }) {
  const [open, setOpen] = useState<string | null>(null)
  const id = useId()

  return (
    <section className="k-page k-faq-page">
      <PageIntro title="Preguntas frecuentes">
        Lo esencial sobre tueste, envío, suscripción y la barra — con enlace a la página completa cuando hace falta.
      </PageIntro>

      {FAQ_GROUPS.map((group) => (
        <section key={group.id} className="k-faq-group" aria-labelledby={`k-faq-${group.id}`}>
          <h2 id={`k-faq-${group.id}`} className="k-faq-group-title">
            {group.title}
          </h2>
          <ul className="k-faq">
            {group.items.map((item, i) => {
              const key = `${group.id}-${i}`
              const isOpen = open === key
              return (
                <li key={item.q} className={isOpen ? "is-open" : ""}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={`${id}-${key}`}
                    onClick={() => setOpen(isOpen ? null : key)}
                  >
                    <span>{item.q}</span>
                    <i aria-hidden="true">{isOpen ? "−" : "+"}</i>
                  </button>
                  <div id={`${id}-${key}`} className="k-faq-answer" role="region" aria-label={item.q} hidden={!isOpen}>
                    <p>{item.a(onNavigate, onOpenGifts)}</p>
                  </div>
                </li>
              )
            })}
          </ul>
        </section>
      ))}

      <section className="k-history-block k-history-close" aria-labelledby="k-faq-mas">
        <h2 id="k-faq-mas" className="k-history-heading">
          ¿No está tu duda?
        </h2>
        <p className="k-history-lead">Escríbenos y te respondemos en un día hábil.</p>
        <div className="k-page-links">
          <button type="button" className="k-text-link" onClick={() => onNavigate("contact")}>
            — Contacto
          </button>
          <button type="button" className="k-text-link" onClick={() => onNavigate("shipping")}>
            — Envíos
          </button>
          <button type="button" className="k-text-link" onClick={() => onNavigate("returns")}>
            — Devoluciones
          </button>
        </div>
      </section>
    </section>
  )
}

/* ---------- Contacto (canales + form, estilo Workshop / Sey) ---------- */
export function ContactView({ onNavigate }: Nav) {
  return (
    <section className="k-page k-contact">
      <PageIntro title="Contacto">
        Pedidos, suscripciones o un café que no encuentras. Si la duda ya está resuelta en la FAQ, empieza ahí — ahorras un correo.
      </PageIntro>

      <section className="k-history-block" aria-labelledby="k-contact-canales">
        <p className="k-co-label">Canales</p>
        <h2 id="k-contact-canales" className="k-history-heading">
          Cómo llegar
        </h2>
        <Rows
          rows={[
            [
              "General",
              <a key="mail" href={`mailto:${CONTACT_EMAIL}`}>
                {CONTACT_EMAIL}
              </a>,
            ],
            [
              "Pedidos y tienda",
              <a key="shop" href="mailto:pedidos@kilncoffee.es">
                pedidos@kilncoffee.es
              </a>,
            ],
            [
              "Profesionales",
              <>
                <a href="mailto:profesionales@kilncoffee.es">profesionales@kilncoffee.es</a>
                {" · "}
                <button type="button" className="k-text-link" onClick={() => onNavigate("wholesale")}>
                  — Solicitar cuenta
                </button>
              </>,
            ],
            [
              "Barra en Gràcia",
              <>
                Carrer de Verdi 48 · 08012{" "}
                <button type="button" className="k-text-link" onClick={() => onNavigate("visit")}>
                  — Visítanos
                </button>
              </>,
            ],
          ]}
        />
        <p className="k-page-note">Respondemos en un día hábil. Para incidencias de envío o devolución, indica el número de pedido.</p>
      </section>

      <section className="k-history-block" aria-labelledby="k-contact-form">
        <p className="k-co-label">Mensaje</p>
        <h2 id="k-contact-form" className="k-history-heading">
          Escríbenos
        </h2>
        <p className="k-history-lead">Nombre, motivo y un poco de contexto. Te contestamos al email que indiques.</p>
        <MessageForm fields={["name", "email", "topic", "message"]} />
      </section>

      <section className="k-history-block k-history-close" aria-labelledby="k-contact-ayuda">
        <h2 id="k-contact-ayuda" className="k-history-heading">
          Antes de escribir
        </h2>
        <p className="k-history-lead">Muchas dudas ya están aquí, con plazos y tarifas.</p>
        <div className="k-page-links">
          <button type="button" className="k-text-link" onClick={() => onNavigate("faq")}>
            — Preguntas frecuentes
          </button>
          <button type="button" className="k-text-link" onClick={() => onNavigate("shipping")}>
            — Envíos
          </button>
          <button type="button" className="k-text-link" onClick={() => onNavigate("returns")}>
            — Devoluciones
          </button>
        </div>
      </section>
    </section>
  )
}
