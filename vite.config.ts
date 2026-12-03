import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import { nitro } from 'nitro/vite'

export default defineConfig({
  server: { port: 3000, proxy: { '/api': 'http://localhost:3001' } },
  resolve: { tsconfigPaths: true },
  plugins: [
    tanstackStart({ server: { entry: './server-entry.ts' } }),
    nitro({ serverDir: './server' }),
    react(),
    tailwindcss(),
  ],
})

