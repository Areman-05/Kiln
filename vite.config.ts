import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"

export default defineConfig(({ mode }) => ({
  // Repo GitHub Pages: https://areman-05.github.io/Kiln/
  base: mode === "pages" ? "/Kiln/" : "/",
  plugins: [react()],
  server: {
    port: 5173,
    host: true,
  },
  preview: {
    port: 4173,
    host: true,
  },
}))
