import 'dotenv/config';
import { z } from 'zod';

const bool = z.enum(['true', 'false']).default('false').transform((v) => v === 'true');

const vercelOrigin = () => {
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
  return host ? `https://${host}` : undefined;
};

const schema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().default(4000),
    MONGODB_URI: z.string().min(1, 'MongoDB Atlas connection string'),
    JWT_SECRET: z.string().min(32, 'at least 32 random characters (openssl rand -hex 32)'),
    ANDROID_SYNC_SECRET: z.string().min(16, 'pepper used to hash device tokens'),
    FRONTEND_URL: z.string().min(1).default(() => vercelOrigin() ?? 'http://localhost:5173'),
    BACKEND_URL: z.string().default(() => vercelOrigin() ?? 'http://localhost:4000'),
    REDIS_URL: z.string().optional(),
    STORAGE_PROVIDER: z.enum(['local', 's3', 'gridfs']).default('local'),
    STORAGE_BUCKET: z.string().optional(),
    STORAGE_ACCESS_KEY: z.string().optional(),
    STORAGE_SECRET_KEY: z.string().optional(),
    STORAGE_ENDPOINT: z.string().optional(),
    STORAGE_REGION: z.string().default('auto'),
    LOCAL_STORAGE_DIR: z.string().default('./.local-storage'),
    AI_MODE: z.enum(['mock', 'gemini']).default('mock'),
    GEMINI_API_KEY: z.string().optional(),
    GEMINI_MODEL: z.string().default('gemini-3.5-flash'),
    MAX_UPLOAD_MB: z.coerce.number().positive().default(500),
    MAX_DURATION_MIN: z.coerce.number().positive().default(240),
    SIGNED_URL_TTL_SEC: z.coerce.number().int().positive().default(600),
    ENABLE_INLINE_WORKER: bool,
    AI_COST_INPUT_PER_MTOK: z.coerce.number().min(0).default(0),
    AI_COST_OUTPUT_PER_MTOK: z.coerce.number().min(0).default(0),
    ALLOW_REGISTRATION: z.enum(['true', 'false']).default('true').transform((v) => v === 'true'),
    APP_NAME: z.string().default('Voice Insights'),
  })
  .superRefine((v, ctx) => {
    const need = (cond: boolean, path: string, msg: string) =>
      cond && ctx.addIssue({ code: 'custom', path: [path], message: msg });
    need(v.AI_MODE === 'gemini' && !v.GEMINI_API_KEY, 'GEMINI_API_KEY', 'required when AI_MODE=gemini');
    if (v.STORAGE_PROVIDER === 's3') {
      need(!v.STORAGE_BUCKET, 'STORAGE_BUCKET', 'required when STORAGE_PROVIDER=s3');
      need(!v.STORAGE_ACCESS_KEY, 'STORAGE_ACCESS_KEY', 'required when STORAGE_PROVIDER=s3');
      need(!v.STORAGE_SECRET_KEY, 'STORAGE_SECRET_KEY', 'required when STORAGE_PROVIDER=s3');
    }
    if (v.NODE_ENV === 'production') {
      need(v.STORAGE_PROVIDER === 'local', 'STORAGE_PROVIDER', 'use s3 or gridfs in production (local disk is development only)');
      need(v.AI_MODE === 'mock', 'AI_MODE', 'mock AI is not allowed in production');
      need(!v.REDIS_URL, 'REDIS_URL', 'required in production (BullMQ queue)');
      need(v.FRONTEND_URL.includes('*'), 'FRONTEND_URL', 'wildcard origins are not allowed in production');
    }
  });

export type Env = z.infer<typeof schema>;

export class EnvConfigError extends Error {
  constructor(message: string, public readonly fields: string[]) { super(message); this.name = 'EnvConfigError'; }
}

export function parseEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const r = schema.safeParse(source);
  if (!r.success) {
    const fields = [...new Set(r.error.issues.map((i) => i.path.join('.') || 'env'))];
    const lines = r.error.issues.map((i) => `  - ${i.path.join('.') || 'env'}: ${i.message}`);
    throw new EnvConfigError(
      `Invalid or missing environment configuration:\n${lines.join('\n')}\n` +
        'Copy .env.example to backend/.env and fill the values (see docs/ANTIGRAVITY_SETUP.md).',
      fields,
    );
  }
  return r.data;
}

let cached: Env | undefined;
export function env(): Env {
  return (cached ??= parseEnv());
}
export function allowedOrigins(): string[] {
  const origins = env().FRONTEND_URL.split(',').map((s) => s.trim()).filter(Boolean);
  for (const h of [process.env.VERCEL_URL, process.env.VERCEL_PROJECT_PRODUCTION_URL]) {
    if (h) {
      const origin = `https://${h}`;
      if (!origins.includes(origin)) origins.push(origin);
    }
  }
  return origins;
}
