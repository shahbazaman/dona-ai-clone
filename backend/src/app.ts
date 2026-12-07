import cookieParser from 'cookie-parser';
import express, { type Express } from 'express';
import { connectDb } from './config/db.js';
import { allowedOrigins, env } from './config/env.js';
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
  // Vercel Services ignores Vite SPA rewrites on sub-routes; serve cached frontend /index.html for client navigation/refreshes.
  if (process.env.VERCEL) {
    const SPA_CSP = "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; media-src 'self' blob: https:; connect-src 'self' https: blob:; manifest-src 'self'; worker-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'";
    const STATIC_EXT_RE = /\.(?:js|mjs|css|map|png|jpe?g|gif|svg|ico|webp|woff2?|ttf|eot|txt|xml|json|webmanifest)$/i;
    let spaCache: { html: string; exp: number; origin: string } | undefined;
    app.get(/^\/(?!api(?:\/|$)).*/, async (req, res, next) => {
      if (STATIC_EXT_RE.test(req.path)) return next();
      try {
        const host = String(req.get('host') ?? '').toLowerCase();
        const trustedHosts = new Set([
          ...allowedOrigins().map((u) => { try { return new URL(u).host.toLowerCase(); } catch { return ''; } }),
          String(process.env.VERCEL_PROJECT_PRODUCTION_URL ?? '').toLowerCase(),
          String(process.env.VERCEL_URL ?? '').toLowerCase(),
        ].filter(Boolean));
        const origin = host && trustedHosts.has(host) ? `https://${host}` : env().FRONTEND_URL;
        if (!spaCache || spaCache.origin !== origin || Date.now() > spaCache.exp) {
          const r = await fetch(`${origin}/index.html`);
          if (!r.ok) return next();
          spaCache = { html: await r.text(), exp: Date.now() + 60_000, origin };
        }
        res.setHeader('Content-Security-Policy', SPA_CSP);
        res.setHeader('Cache-Control', 'no-cache');
        res.status(200).type('html').send(spaCache.html);
      } catch {
        if (spaCache?.html) {
          res.setHeader('Content-Security-Policy', SPA_CSP);
          res.setHeader('Cache-Control', 'no-cache');
          res.status(200).type('html').send(spaCache.html);
          return;
        }
        next();
      }
    });
  }
  app.use(notFoundHandler, errorHandler);
  return app;
}
