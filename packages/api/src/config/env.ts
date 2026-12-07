import { z } from 'zod';

const EnvSchema = z.object({
  PORT: z.coerce.number().int().positive().default(3000),
  PWDB_DB_HOST: z.string().min(1).default('127.0.0.1'),
  PWDB_DB_PORT: z.coerce.number().int().positive().default(3306),
  PWDB_DB_USER: z.string().min(1),
  PWDB_DB_PASS: z.string().default(''),
  /** Versão aberta por padrão (ex.: pw155); sem ela, a primeira pela chave. */
  PWDB_DEFAULT_VERSION: z.string().min(1).optional(),
});

export type Env = z.infer<typeof EnvSchema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  return EnvSchema.parse(source);
}
