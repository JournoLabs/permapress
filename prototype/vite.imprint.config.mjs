import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const workspaceRoot = path.resolve(__dirname, '..')

export default defineConfig({
  root: __dirname,
  plugins: [react()],
  build: {
    rollupOptions: {
      input: path.resolve(__dirname, 'imprint.html'),
    },
  },
  server: {
    port: 5175,
    open: '/imprint.html',
    fs: {
      allow: [workspaceRoot],
    },
  },
})
