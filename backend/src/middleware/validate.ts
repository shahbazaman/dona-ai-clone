import type { RequestHandler } from 'express';
import type { ZodType } from 'zod';
import { badRequest } from '../utils/errors.js';

type Part = 'body' | 'query' | 'params';
export const validate =
  (schema: ZodType, part: Part = 'body'): RequestHandler =>
  (req, _res, next) => {
    const r = schema.safeParse(req[part]);
    if (!r.success) {
      const issues = r.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));
      return next(badRequest('Validation failed', issues));
    }
    if (part === 'query') Object.defineProperty(req, 'query', { value: r.data, writable: true, configurable: true });
    else (req as unknown as Record<string, unknown>)[part] = r.data;
    next();
  };
