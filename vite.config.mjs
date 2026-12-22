import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('.', import.meta.url))

export default defineConfig(({ command }) => ({
  appType: 'custom',
  publicDir: false,
  base: command === 'build' ? './' : '/',
  plugins: [tailwindcss()],
  input: {
    main: resolve(root, 'public/css/main.css'),
    admin: resolve(root, 'public/js/admin.js'),
    announcements: resolve(root, 'public/js/announcements.js'),
    contextmenu: resolve(root, 'public/js/contextmenu.js'),
    dashboard: resolve(root, 'public/js/dashboard.js'),
    files: resolve(root, 'public/js/files.js'),
    login: resolve(root, 'public/js/login.js'),
    modal: resolve(root, 'public/js/modal.js'),
    navbar: resolve(root, 'public/js/navbar.js'),
    pools: resolve(root, 'public/js/pools.js'),
    random: resolve(root, 'public/js/random.js'),
    register: resolve(root, 'public/js/register.js'),
    search: resolve(root, 'public/js/search.js'),
    settings: resolve(root, 'public/js/settings.js'),
    stats: resolve(root, 'public/js/stats.js'),
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    cors: {
      origin: process.env.VITE_BACKEND_ORIGIN || 'http://localhost:3030',
    },
  },
  build: {
    outDir: resolve(root, 'public/build'),
    emptyOutDir: true,
    manifest: true,
  },
}))
