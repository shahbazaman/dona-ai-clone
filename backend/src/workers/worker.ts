import { connectDb } from '../config/db.js';
import { env } from '../config/env.js';
import { aiProvider } from '../services/ai/index.js';
import { startWorker } from '../queue/queue.js';
import { logger } from '../utils/logger.js';

/** Standalone worker process: `npm run worker`. Keep Redis private; never expose this process publicly. */
async function main() {
  if (!env().REDIS_URL) throw new Error('REDIS_URL is required to run the worker (see .env.example). In local dev the API can process jobs in-process.');
  await connectDb();
  await aiProvider().verifyModel?.(); // fail fast if the configured Gemini model/key is unusable
  const w = startWorker();
  logger.info({ ai: aiProvider().name }, 'worker started');
  const stop = async () => { await w.close(); process.exit(0); };
  process.on('SIGTERM', stop); process.on('SIGINT', stop);
}
main().catch((e) => { console.error(e.message); process.exit(1); });
