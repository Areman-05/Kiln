import Link from "next/link"

/**
 * Página que no existe: mismo sistema que la tienda (negro, Jost y Newsreader).
 * Se renderiza para rutas sin vista y cuando una página llama a `notFound()`.
 */
export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col justify-center gap-8 bg-[#050505] px-5 py-24 text-white sm:px-14">
      <h1 className="m-0 font-['Jost',sans-serif] text-[clamp(2.75rem,6vw,5.5rem)] font-light leading-none tracking-[-0.02em]">
        Esta página no existe.
      </h1>
      <p className="m-0 max-w-[40rem] font-['Newsreader',Georgia,serif] text-[clamp(1.35rem,2vw,1.85rem)] font-light leading-[1.35] indent-[2.5em]">
        El enlace no lleva a ninguna vista de Kiln.
      </p>
      <Link
        href="/"
        className="self-start font-['Jost',sans-serif] text-[13px] leading-[1.4] text-white no-underline transition-opacity hover:opacity-60 focus-visible:opacity-60 focus-visible:outline-none"
      >
        — Volver a la tienda
      </Link>
    </main>
  )
}
