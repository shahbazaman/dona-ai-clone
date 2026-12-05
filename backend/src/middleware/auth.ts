import type { RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { Device, User } from '../models/index.js';
import { forbidden, unauthorized } from '../utils/errors.js';
import { hmac } from '../utils/crypto.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import type { PrivilegeKey } from '../utils/privileges.js';

export interface AuthCtx {
  userId: string; orgId: string; role: 'admin' | 'member'; privileges: string[]; name: string; agentName?: string;
}
declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      id: string;
      auth?: AuthCtx;
      device?: { id: string; userId: string; orgId: string };
    }
  }
}

export const ACCESS_TTL = '15m';
export interface AccessClaims { sub: string; org: string; tv: number }

export const signAccess = (c: AccessClaims) =>
  jwt.sign(c, env().JWT_SECRET, { algorithm: 'HS256', expiresIn: ACCESS_TTL });

export const requireAuth: RequestHandler = asyncHandler(async (req, _res, next) => {
  const h = req.header('authorization');
  if (!h?.startsWith('Bearer ')) throw unauthorized();
  let claims: AccessClaims;
  try {
    claims = jwt.verify(h.slice(7), env().JWT_SECRET, { algorithms: ['HS256'] }) as unknown as AccessClaims;
  } catch {
    throw unauthorized('Session expired or invalid');
  }
  const user = await User.findById(claims.sub).lean();
  // Deny by default: unknown, disabled, wrong-org or revoked-by-tokenVersion users never pass.
  if (!user || user.status !== 'active' || String(user.organizationId) !== claims.org || user.tokenVersion !== claims.tv) {
    throw unauthorized('Session expired or invalid');
  }
  req.auth = {
    userId: String(user._id), orgId: String(user.organizationId), role: user.role as 'admin' | 'member',
    privileges: user.privileges ?? [], name: user.name, agentName: user.agentName ?? undefined,
  };
  next();
});

export const requireAdmin: RequestHandler = (req, _res, next) =>
  req.auth?.role === 'admin' ? next() : next(forbidden('Administrator access required'));

export const requirePrivilege =
  (key: PrivilegeKey): RequestHandler =>
  (req, _res, next) =>
    req.auth && (req.auth.role === 'admin' || req.auth.privileges.includes(key))
      ? next()
      : next(forbidden(`Missing privilege: ${key}`));

export const hasPrivilege = (a: AuthCtx, key: PrivilegeKey) => a.role === 'admin' || a.privileges.includes(key);

/** Android devices authenticate with their own revocable token: `Authorization: Device <token>`. */
export const requireDevice: RequestHandler = asyncHandler(async (req, _res, next) => {
  const h = req.header('authorization');
  if (!h?.startsWith('Device ')) throw unauthorized();
  const hash = hmac(env().ANDROID_SYNC_SECRET, h.slice(7));
  const device = await Device.findOne({ deviceTokenHash: hash }).lean();
  if (!device || device.revokedAt || !device.syncEnabled) throw unauthorized('Device access revoked');
  const user = await User.findById(device.userId).lean();
  if (!user || user.status !== 'active') throw unauthorized('Device access revoked');
  req.device = { id: String(device._id), userId: String(device.userId), orgId: String(device.organizationId) };
  req.auth = {
    userId: String(user._id), orgId: String(device.organizationId), role: user.role as 'admin' | 'member',
    privileges: user.privileges ?? [], name: user.name, agentName: user.agentName ?? undefined,
  };
  next();
});
