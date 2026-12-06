# Kiln

Sitio web de un tostadero de café de especialidad en Gràcia (Barcelona). No es un marketplace genérico ni un dashboard de e-commerce: es la carta de temporada, el origen, la suscripción y la barra — en una interfaz monocroma pensada para elegir café con criterio, no para pelear con banners.

El diseño se definió con referencias de specialty (Sey, Tim Wendelboe, Assembly / Workshop) y se implementó como SPA en React. Este README cubre el producto y la intención de UI/UX. El detalle de proceso y decisiones irá en la ficha del porfolio.

Es un prototipo de producto para porfolio: cuentas, cesta y pago viven en el navegador (localStorage / sessionStorage). No hay backend ni cobro real.

## La idea en una frase

Una web de tostadero: ver qué se tuesta esta semana, de quién viene, cómo prepararlo y pedirlo — sin ruido promocional y sin que la interfaz se ponga delante del café.

## Para quién es

- Quien entra a comprar o descubrir: novedades, carta completa, ficha de lote (tueste, notas, origen).
- Quien quiere ritmo: suscripción personal, regalos u oficinas, con pausas y envíos claros.
- Quien cocina en casa: métodos de preparación y recetas ajustadas al café elegido.
- Quien mira más allá del saco: productores (Origen), oficio en la nave (Historia) y visita a Gràcia.
- Quien espera honestidad de specialty: stock visible, plazos 24–48 h, ayuda sin jerga de checkout.

## Qué hace la web

### Inicio

Temporada a sangre, atajo «encuentra tu café» (dos preguntas) y accesos a carta, suscripciones, origen y objetos. El primer gesto debería ser “qué hay ahora” o “por dónde empiezo”.

### Café

Toda la carta con filtros y orden. Cada lote abre ficha: fotos de origen, tueste, molienda, tamaño y añadir a cesta. Es el corazón comercial del sitio.

### Novedades

Selección corta de cosecha estacional — no el catálogo entero. Curaduría de la semana.

### Objetos

Herramientas y piezas de barra (brew, mesa, guardar). Pocas referencias; ficha con fotos.

### Suscripciones

Personal, regalo y tono oficinas. Configuración de ritmo, molienda y facturación simulada. Complementa la compra puntual; no la sustituye.

### Origen e Historia

Origen = fincas y productores. Historia = nave de Gràcia, tueste y criterio. Dos relatos distintos a propósito.

### Preparar

Métodos (V60, Chemex, prensa…) y modo receta. Las dosis se adaptan al café que eliges.

### Visítanos / Profesionales / Ayuda

Barra y recogida en Carrer de Verdi 48. Wholesale para bares y oficinas. Envíos, devoluciones, FAQ y contacto — el mismo molde editorial que el resto.

### Cuenta y pedido

Entrar / crear cuenta (demo local), pedidos, mis cafés, gusto y datos. Checkout por pasos con envío o recogida. La sesión aguanta el recargar y se cierra al cerrar la pestaña.

## Por qué esta web y no “otra de café”

- Un solo viaje: de “qué hay esta semana” a “este lote” a “cómo lo preparo” o “me lo mandáis / lo recojo en Gràcia”.
- Cada vista una pregunta: Inicio (hoy), Café (qué compro), Origen (de quién), Preparar (cómo), Visítanos (dónde).
- Specialty calm: negro / blanco, tipografía geométrica + editorial, foto de paisaje — no pasteles ni badges de descuento.
- Referencias de nicho (Sey, Wendelboe, Square Mile / Assembly): carta + suscripción + visita, no feed de ofertas.

## UI y UX

**Principio:** claridad antes que espectáculo. El café y el origen mandan; el chrome (menú, filtros, hovers) debe parecer pared de tostadero, no campaña.

### Flujo

```
Home → Café | Novedades | Objetos | Suscripciones | Origen | Historia
         │         │          │            │            │
         ▼         ▼          ▼            ▼            ▼
    Ficha lote  Ficha lote  Ficha objeto  Config sub   Productor
         │                                      │
         ▼                                      ▼
    Cesta → Pedido                         Cuenta / Mis cafés
```

- Header mínimo (Menú — Kiln — Cesta). Las secciones viven en el panel lateral, no en una barra permanente.
- Fichas con retroceso predecible (carta, novedades, objetos).
- Footer con comprar / kiln / ayuda, carta de temporada e Instagram.
- Copy en tono de cartela de especialidad, no de landing genérica.

### Patrones

- Tipografía: sans geométrica (Jost) para estructura; serif (Newsreader) para ledes.
- Paleta monocroma; foto en escala de grises con contraste alto.
- Catálogo a dos columnas también en móvil, con scrim fuerte para leer nombre y precio.
- «Encuentra tu café» y suscribirse como gestos claros, no como pop-ups de urgencia.

## Cómo verla

```bash
npm install
npm run dev
```

Abre [http://localhost:5173](http://localhost:5173).

Demo en GitHub Pages: [https://areman-05.github.io/Kiln/](https://areman-05.github.io/Kiln/) (tras activar Pages y el deploy).

```bash
npm run build          # build local
npm run build:pages    # build con base /Kiln/ para Pages
npm run preview
```

Cuenta de prueba (demo): la que aparece al entrar en Cuenta / checkout (`marc.soler@estudio22.cat` y la contraseña indicada en la pantalla de demo).

## Nota técnica (corta)

Front en Vite, React 19 y TypeScript. El contenido vive en `src/kiln/data.ts` (lotes, productores, objetos, fotos). Estado de cuenta, cesta y suscripciones en el navegador. Sin backend propio ni CMS. Rutas pesadas con `React.lazy`. Más arquitectura y proceso: ficha de porfolio.
