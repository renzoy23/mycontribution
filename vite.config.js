import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// /api goes to the Express server in server/ (127.0.0.1:4000, or API_PORT to run a second copy).
// changeOrigin stays false so the API sees the browser's Host and its same-origin check can compare it with Origin.
const proxy = { '/api': { target: `http://127.0.0.1:${process.env.API_PORT || 4000}`, changeOrigin: false } }

export default defineConfig({ plugins: [react()], server: { host: '0.0.0.0', proxy }, preview: { proxy } })
