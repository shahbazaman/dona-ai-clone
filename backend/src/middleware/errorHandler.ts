import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import { EnvConfigError } from '../config/env.js';
import { HttpError } from '../utils/errors.js';
import { logger } from '../utils/logger.js';

export const notFoundHandler: RequestHandler = (req, _res, next) =>
  next(new HttpError(404, 'Route not found', 'not_found'));

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  let status = 500, code = 'internal_error', message = 'Something went wrong', details: unknown;
  const e = err as { name?: string; code?: number; type?: string; status?: number };
  if (err instanceof EnvConfigError) {
    code = 'config_error';
    message = `Server configuration error: check ${err.fields.join(', ')} in environment variables.`;
  } else if (err instanceof HttpError) { status = err.status; code = err.code; message = err.message; details = err.details; }
  else if (err instanceof ZodError) { status = 400; code = 'bad_request'; message = 'Validation failed'; }
  else if (e?.code === 11000) { status = 409; code = 'conflict'; message = 'A record with these details already exists'; }
  else if (e?.type === 'entity.too.large') { status = 413; code = 'too_large'; message = 'Request body too large'; }
  else if (e?.type === 'entity.parse.failed') { status = 400; code = 'bad_request'; message = 'Malformed JSON'; }
  else if (e?.name === 'CastError') { status = 400; code = 'bad_request'; message = 'Invalid identifier'; }
  if (status >= 500) logger.error({ err: { name: e?.name, message: (err as Error)?.message }, requestId: req.id, path: req.path }, 'unhandled error');
  const body: Record<string, unknown> = { success: false, error: { code, message, requestId: req.id } };
  if (details) (body.error as Record<string, unknown>).details = details;
  // Stack traces are never sent to clients, in any environment.
  if (process.env.NODE_ENV === 'development' && status >= 500) (body.error as Record<string, unknown>).debug = (err as Error)?.message;
  res.status(status).json(body);
};
