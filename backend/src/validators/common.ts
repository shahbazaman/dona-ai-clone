import { z } from 'zod';
export const objectId = z.string().regex(/^[a-f0-9]{24}$/i, 'invalid id');
export const idParam = z.object({ id: objectId });
export const pagination = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});
export const email = z.string().trim().toLowerCase().pipe(z.email().max(200));
export const password = z.string().min(10, 'at least 10 characters').max(128);
export const langCode = z.string().regex(/^[a-z]{2,3}(-[A-Za-z]{2,4})?$/, 'use a language code like en, ml, hi');
