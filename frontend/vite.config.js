import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

/**
 * Tailwind CSS v4 is processed through PostCSS (postcss.config.js).
 * This avoids the @tailwindcss/vite internal Vite chunk dependency issue.
 * See: https://tailwindcss.com/docs/installation/using-postcss
 */
export default defineConfig({
  plugins: [
    react(),
    // NOTE: @tailwindcss/vite removed — PostCSS handles Tailwind v4 instead
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
    },
  },
  // Disable the HMR error overlay that blocks the full screen
  // (actual errors will still appear in the terminal)
  server: {
    port: 5173,
    hmr: { overlay: true },
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
    },
  },
})
