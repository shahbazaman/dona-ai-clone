import cookieParser from 'cookie-parser';
import express, { type Express } from 'express';
import { connectDb } from './config/db.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { limits } from './middleware/rateLimit.js';
import { requestId } from './middleware/requestId.js';
import { corsPolicy, sanitizeInput, securityHeaders } from './middleware/security.js';
import { buildRouter } from './routes/index.js';
import { logger } from './utils/logger.js';

export function createApp(): Express {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', process.env.TRUST_PROXY ? Number(process.env.TRUST_PROXY) : 1); // set to the number of proxies in front of the API
  app.use(requestId, securityHeaders(), corsPolicy());
  app.use((req, res, next) => { // structured access log without bodies, headers or query strings
    const t0 = Date.now();
    res.on('finish', () => logger.info({ requestId: req.id, method: req.method, path: req.path, status: res.statusCode, ms: Date.now() - t0 }, 'request'));
    next();
  });
  app.use(limits.global());
  app.use((req, res, next) => (req.path.startsWith('/api/storage/local') ? next() : express.json({ limit: '1mb' })(req, res, next)));
  app.use(cookieParser(), sanitizeInput);
  // Ensure MongoDB is connected on cold-start requests in serverless runtimes (Vercel Functions).
  app.use('/api', (req, _res, next) => {
    if (process.env.NODE_ENV === 'test' || req.path === '/health') return next();
    connectDb().then(() => next(), next);
  });
  app.use('/api', buildRouter());
  app.use(notFoundHandler, errorHandler);
  return app;
}
