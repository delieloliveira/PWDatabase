import { defineConfig } from 'vitest/config';

// fuso fixo: datas formatadas nos testes não dependem da máquina
process.env.TZ = 'America/Sao_Paulo';

export default defineConfig({ test: { include: ['tests/**/*.test.ts'], env: { TZ: 'America/Sao_Paulo' } } });
