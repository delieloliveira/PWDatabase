/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { lingui } from '@lingui/vite-plugin';

// Em desenvolvimento, /api vai para a API Fastify (VITE_API_TARGET; padrão a porta 3001 do .env.example),
// como o nginx faz em produção.
export default defineConfig({
  plugins: [react(), lingui({ macroTransform: true })],
  server: {
    port: 5173,
    proxy: {
      '/api': { target: process.env.VITE_API_TARGET ?? 'http://127.0.0.1:3001', rewrite: (path) => path.replace(/^\/api/, '') },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./tests/setup.ts'],
  },
});
