import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  // Serve index.html for direct browser routes in development and build preview.
  appType: 'spa',
  plugins: [react()],
})
