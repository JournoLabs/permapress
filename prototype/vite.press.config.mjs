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
      input: path.resolve(__dirname, 'press.html'),
    },
  },
  server: {
    port: 5176,
    open: '/press.html',
    fs: {
      allow: [workspaceRoot],
    },
  },
})
