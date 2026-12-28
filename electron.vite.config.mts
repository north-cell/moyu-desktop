import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
import { defineConfig } from 'electron-vite'

export default defineConfig({
  main: {},
  preload: {},
  renderer: {
    plugins: [
      react(),
      tailwind(),
      {
        name: 'local-react-refresh-csp',
        apply: 'serve',
        transformIndexHtml: html => html.replace("script-src 'self'", "script-src 'self' 'unsafe-inline'"),
      },
    ],
    server: { host: '127.0.0.1' },
    build: { minify: true },
  },
})
