import { buildApp } from './app.js';
import { loadEnv } from './config/env.js';
import { discoverDatasets } from './datasets/pools.js';

const env = loadEnv();
const { datasets, reader, repo, close } = await discoverDatasets(env);
const app = await buildApp({ datasets, reader, repo });
app.addHook('onClose', close);
app.log.info({ datasets: datasets.map((d) => d.key) }, 'Data sets encontrados');
await app.listen({ host: '0.0.0.0', port: env.PORT });
