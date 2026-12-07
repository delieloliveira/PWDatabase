import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { buildApp } from '../app.js';

// Gera o documento OpenAPI sem banco: pnpm --filter @pwdb/api openapi:export <arquivo>
const target = resolve(process.argv[2] ?? 'openapi.json');
const app = await buildApp({ datasets: [], reader: () => { throw new Error('sem banco'); }, logger: false });
await app.ready();
writeFileSync(target, JSON.stringify(app.swagger(), null, 2) + '\n');
await app.close();
console.log(`[OPENAPI] Documento gravado em ${target}`);
