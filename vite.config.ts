/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // server/ has its own vitest setup and dependencies
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
})
