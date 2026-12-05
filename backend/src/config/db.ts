import dns from 'node:dns';
import mongoose from 'mongoose';
import { env } from './env.js';
import { logger } from '../utils/logger.js';

let connecting: Promise<void> | null = null;

export async function connectDb(): Promise<void> {
  if (mongoose.connection.readyState === 1) return;
  if (!connecting) {
    connecting = (async () => {
      mongoose.set('strictQuery', true);
      const uri = env().MONGODB_URI;
      // On some Windows setups Node's c-ares resolver defaults to localhost, which refuses SRV lookups for mongodb+srv://.
      if (uri.startsWith('mongodb+srv://') && dns.getServers().every((s) => s === '127.0.0.1' || s === '::1')) {
        dns.setServers(['1.1.1.1', '8.8.8.8']);
      }
      // NoSQL-injection defence is layered: sanitizeInput middleware strips $-keys, Zod validates every input, queries are built from typed values.
      await mongoose.connect(uri, { serverSelectionTimeoutMS: 10_000 });
      logger.info('mongodb connected');
    })().finally(() => { connecting = null; });
  }
  await connecting;
}
export async function disconnectDb(): Promise<void> {
  await mongoose.disconnect();
}
