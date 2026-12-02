import { notFound } from "next/navigation"

// Cualquier ruta que no sea una vista de Kiln muestra el 404 de la tienda
// (not-found.tsx de este grupo) en lugar del 404 genérico de Next.
export const dynamicParams = true

export function generateStaticParams() {
  return []
}

export default function UnknownPage() {
  notFound()
}
