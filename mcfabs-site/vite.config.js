import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: true,
    port: 5173,
    allowedHosts: ['gl3lrbmz-5173.uks1.devtunnels.ms'],
  },
  preview: {
    host: true,
    port: 4173,
  },
})
