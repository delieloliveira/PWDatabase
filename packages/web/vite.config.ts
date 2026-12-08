/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { lingui } from '@lingui/vite-plugin';

// Em desenvolvimento, /api vai para a API Fastify (VITE_API_TARGET; padrão a porta 3001 do .env.example),
// como o nginx faz em produção.
process.env.TZ = 'America/Sao_Paulo';

export default defineConfig({
  plugins: [react(), lingui({ macroTransform: true })],
  server: {
    port: 5173,
    proxy: {
      '/api': { target: process.env.VITE_API_TARGET ?? 'http://127.0.0.1:3001', rewrite: (path) => path.replace(/^\/api/, '') },
      // Ícones e imagens de mapa: em produção o nginx serve do disco; em desenvolvimento, o site PHP do Docker.
      '/icons': { target: process.env.VITE_ASSETS_TARGET ?? 'http://127.0.0.1:8080' },
      '/mapimg': { target: process.env.VITE_ASSETS_TARGET ?? 'http://127.0.0.1:8080' },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./tests/setup.ts'],
    // fuso fixo: datas formatadas nos testes não dependem da máquina
    env: { TZ: 'America/Sao_Paulo' },
  },
});
