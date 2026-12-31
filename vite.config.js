import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()], // sesuaikan dengan plugin Anda
  server: {
    allowedHosts: true,  // atau ['.trycloudflare.com']
    host: true,
  },
})