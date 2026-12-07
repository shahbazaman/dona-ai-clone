import { createApp } from './app.js';
import { connectDb } from './config/db.js';
import { env } from './config/env.js';
import { aiProvider } from './services/ai/index.js';
import { processDueRetries } from './queue/queue.js';
import { logger } from './utils/logger.js';

const app = createApp();
export default app;

async function main() {
  const e = env(); // throws a readable error listing every missing variable
  await connectDb();
  if (e.AI_MODE === 'mock') logger.warn('AI_MODE=mock: results are FAKE test data. Set AI_MODE=gemini for real processing.');
  else await aiProvider().verifyModel?.().catch((err) => logger.warn({ err: (err as Error).message }, 'Gemini model check failed'));
  app.listen(e.PORT, () => logger.info({ port: e.PORT, env: e.NODE_ENV, storage: e.STORAGE_PROVIDER, queue: e.REDIS_URL ? 'bullmq' : 'in-process (dev only)' }, 'api listening'));
  setInterval(() => void processDueRetries(), 30_000).unref();
}
if (!process.env.VERCEL) {
  main().catch((err) => { console.error(err.message); process.exit(1); });
}
