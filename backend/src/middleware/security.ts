import cors from 'cors';
import helmet from 'helmet';
import type { RequestHandler } from 'express';
import { allowedOrigins, env } from '../config/env.js';
import { sanitizeDeep } from '../utils/sanitize.js';

export const securityHeaders = () =>
  helmet({
    // The API only returns JSON, so the strictest CSP is safe here. The SPA's CSP lives in frontend/vercel.json.
    contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } },
    hsts: process.env.NODE_ENV === 'production' ? { maxAge: 31536000, includeSubDomains: true } : false,
    crossOriginResourcePolicy: { policy: 'same-site' },
    referrerPolicy: { policy: 'no-referrer' },
  });

export const corsPolicy = () =>
  cors({
    origin(origin, cb) {
      // Non-browser clients (Android, curl) send no Origin; browsers must be on the explicit list.
      if (!origin || allowedOrigins().includes(origin)) return cb(null, true);
      return cb(null, false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'X-Request-Id'],
    maxAge: 600,
  });

/** Strips `$operator` and dotted keys from body/query/params, and collapses repeated query params. */
export const sanitizeInput: RequestHandler = (req, _res, next) => {
  req.body = sanitizeDeep(req.body);
  const q = sanitizeDeep(req.query as Record<string, unknown>);
  for (const k of Object.keys(q)) if (Array.isArray(q[k])) q[k] = (q[k] as unknown[])[0]; // parameter pollution
  Object.defineProperty(req, 'query', { value: q, writable: true, configurable: true });
  next();
};
