import { rateLimit, ipKeyGenerator } from 'express-rate-limit';
import type { Request } from 'express';
import { HttpError } from '../utils/errors.js';
import { logger } from '../utils/logger.js';

interface Opts { windowMs: number; limit: number; name: string; perUser?: boolean }

export function limiter({ windowMs, limit, name, perUser }: Opts) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    keyGenerator: (req: Request) =>
      perUser && req.auth ? `u:${req.auth.userId}` : ipKeyGenerator(req.ip ?? 'unknown'),
    handler: (req, _res, next) => {
      logger.warn({ limiter: name, requestId: req.id, ip: req.ip }, 'rate limit exceeded');
      next(new HttpError(429, 'Too many requests. Please slow down and try again shortly.', 'rate_limited'));
    },
  });
}
// Separate budgets for anonymous (per-IP) and authenticated (per-user) traffic and for expensive endpoints.
export const limits = {
  global: () => limiter({ name: 'global', windowMs: 60_000, limit: 300 }),
  auth: () => limiter({ name: 'auth', windowMs: 15 * 60_000, limit: 20 }),
  passwordReset: () => limiter({ name: 'reset', windowMs: 60 * 60_000, limit: 5 }),
  upload: () => limiter({ name: 'upload', windowMs: 60 * 60_000, limit: 120, perUser: true }),
  ai: () => limiter({ name: 'ai', windowMs: 60 * 60_000, limit: 30, perUser: true }),
  integration: () => limiter({ name: 'integration', windowMs: 60_000, limit: 120 }),
};
