import { hmac, safeEqual } from '../../utils/crypto.js';
import { env } from '../../config/env.js';

export const KEY_RE = /^org\/[a-f0-9]{24}\/\d{4}\/[a-f0-9-]{36}$/;

const secret = () => hmac(env().JWT_SECRET, 'storage-signing');

export type LocalOp = 'put' | 'get';
export interface LocalClaims { key: string; op: LocalOp; exp: number; size?: number; name?: string }

export function signLocal(claims: LocalClaims): string {
  const body = Buffer.from(JSON.stringify(claims)).toString('base64url');
  return `${body}.${hmac(secret(), body)}`;
}
export function verifyLocal(token: string, op: LocalOp, now = Date.now()): LocalClaims | null {
  const [body, sig] = token.split('.');
  if (!body || !sig || !safeEqual(sig, hmac(secret(), body))) return null;
  try {
    const c = JSON.parse(Buffer.from(body, 'base64url').toString()) as LocalClaims;
    if (c.op !== op || c.exp < now || !KEY_RE.test(c.key)) return null;
    return c;
  } catch {
    return null;
  }
}
