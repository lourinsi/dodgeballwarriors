import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Online PvP lazy-loads Supabase on the first Quick Match / room; pre-bundle it at
  // startup so the dev server never serves a stale (504 "Outdated Optimize Dep") copy
  optimizeDeps: { include: ['@supabase/supabase-js'] },
})