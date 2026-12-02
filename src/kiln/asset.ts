/** Prefijo de Vite (`/` en local, `/Kiln/` en GitHub Pages). */
export const asset = (path: string) =>
  `${import.meta.env.BASE_URL}${path.replace(/^\//, "")}`
