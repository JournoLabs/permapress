import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const workspaceRoot = path.resolve(__dirname, '..')

export default defineConfig({
  root: __dirname,
  plugins: [react()],
  server: {
    port: 5174,
    open: true,
    fs: {
      allow: [workspaceRoot],
    },
  },
})
