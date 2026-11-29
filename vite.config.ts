import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Set VITE_BASE=/ when serving from a custom domain root.
  base: process.env.VITE_BASE ?? '/formcoach/',
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
