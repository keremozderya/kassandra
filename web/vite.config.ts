import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // Göreli taban: site GitHub Pages'te bir alt yoldan (/<repo-adı>/) sunulur.
  base: './',
  plugins: [react(), tailwindcss()],
})
