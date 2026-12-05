import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { Organization, Session, User } from '../models/index.js';
import { signAccess } from '../middleware/auth.js';
import { badRequest, conflict, unauthorized, HttpError } from '../utils/errors.js';
import { randomToken, sha256 } from '../utils/crypto.js';
import { logger } from '../utils/logger.js';
import { env } from '../config/env.js';

const BCRYPT_COST = process.env.NODE_ENV === 'test' ? 4 : 12;
const MAX_FAILED = 5;
const LOCK_MS = 15 * 60_000;
export const REFRESH_TTL_MS = 14 * 24 * 3600_000;
export const hashPassword = (p: string) => bcrypt.hash(p, BCRYPT_COST);
// Compared against when the user does not exist so response time does not reveal valid emails.
const DUMMY_HASH = bcrypt.hashSync('dummy-password-for-timing', BCRYPT_COST);

export interface Tokens { accessToken: string; refreshToken: string }
const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'org';

export async function register(input: { organizationName: string; name: string; email: string; password: string }) {
  if (!env().ALLOW_REGISTRATION) throw new HttpError(403, 'Registration is disabled. Ask an administrator for an invitation.', 'registration_disabled');
  if (await User.exists({ email: input.email })) throw conflict('An account with this email already exists');
  const org = await Organization.create({
    name: input.organizationName, slug: `${slugify(input.organizationName)}-${randomToken(3).toLowerCase().replace(/[^a-z0-9]/g, 'x')}`,
    trialEndsAt: new Date(Date.now() + 7 * 24 * 3600_000),
  });
  const user = await User.create({
    name: input.name, email: input.email, passwordHash: await hashPassword(input.password), role: 'admin',
    organizationId: org._id, agentName: input.name, consentAcceptedAt: new Date(),
  });
  return user;
}

export async function login(email: string, password: string, meta: { ua?: string; ip?: string }) {
  const user = await User.findOne({ email });
  if (!user || !user.passwordHash || user.status !== 'active') {
    await bcrypt.compare(password, DUMMY_HASH);
    throw unauthorized('Invalid email or password');
  }
  if (user.lockUntil && user.lockUntil > new Date()) throw new HttpError(429, 'Account temporarily locked. Try again later.', 'locked');
  if (!(await bcrypt.compare(password, user.passwordHash))) {
    user.failedLogins += 1;
    if (user.failedLogins >= MAX_FAILED) { user.lockUntil = new Date(Date.now() + LOCK_MS); user.failedLogins = 0; logger.warn({ userId: String(user._id) }, 'account locked after repeated failures'); }
    await user.save();
    throw unauthorized('Invalid email or password');
  }
  user.failedLogins = 0; user.lockUntil = undefined; user.lastLoginAt = new Date(); await user.save();
  return { user, tokens: await issueTokens(user._id.toString(), String(user.organizationId), user.tokenVersion, randomUUID(), meta) };
}

export async function issueTokens(userId: string, orgId: string, tv: number, family: string, meta: { ua?: string; ip?: string }): Promise<Tokens> {
  const refreshToken = randomToken(48);
  await Session.create({ userId, tokenHash: sha256(refreshToken), family, expiresAt: new Date(Date.now() + REFRESH_TTL_MS), userAgent: meta.ua?.slice(0, 300), ip: meta.ip });
  return { accessToken: signAccess({ sub: userId, org: orgId, tv }), refreshToken };
}

/** Refresh rotation: every use consumes the token. Re-use of a consumed token revokes the whole family. */
export async function refresh(token: string, meta: { ua?: string; ip?: string }) {
  const s = await Session.findOne({ tokenHash: sha256(token) });
  if (!s) throw unauthorized('Session expired');
  if (s.revokedAt) {
    await Session.updateMany({ family: s.family, revokedAt: null }, { revokedAt: new Date() });
    logger.warn({ userId: String(s.userId) }, 'refresh token reuse detected; session family revoked');
    throw unauthorized('Session expired');
  }
  if (s.expiresAt < new Date()) throw unauthorized('Session expired');
  const user = await User.findById(s.userId);
  if (!user || user.status !== 'active') throw unauthorized('Session expired');
  s.revokedAt = new Date(); await s.save();
  return { user, tokens: await issueTokens(user._id.toString(), String(user.organizationId), user.tokenVersion, s.family, meta) };
}

export async function logout(token?: string) {
  if (!token) return;
  const s = await Session.findOne({ tokenHash: sha256(token) });
  if (s) await Session.updateMany({ family: s.family, revokedAt: null }, { revokedAt: new Date() });
}

export async function revokeAllSessions(userId: string) {
  await Promise.all([
    Session.updateMany({ userId, revokedAt: null }, { revokedAt: new Date() }),
    User.updateOne({ _id: userId }, { $inc: { tokenVersion: 1 } }), // invalidates every access token immediately
  ]);
}

export async function changePassword(userId: string, current: string, next: string) {
  const user = await User.findById(userId);
  if (!user?.passwordHash || !(await bcrypt.compare(current, user.passwordHash))) throw badRequest('Current password is incorrect');
  user.passwordHash = await hashPassword(next); user.mustChangePassword = false; await user.save();
  await revokeAllSessions(userId);
}

/** Returns the raw token (only ever shown/sent once). Email delivery is NOT implemented: see docs. */
export async function createResetToken(email: string): Promise<string | null> {
  const user = await User.findOne({ email, status: { $in: ['active', 'invited'] } });
  if (!user) return null;
  const raw = randomToken(32);
  user.resetTokenHash = sha256(raw); user.resetExpiresAt = new Date(Date.now() + 30 * 60_000); await user.save();
  return raw;
}
export async function resetPassword(token: string, password: string) {
  const user = await User.findOne({ resetTokenHash: sha256(token), resetExpiresAt: { $gt: new Date() } });
  if (!user) throw badRequest('Reset link is invalid or has expired');
  user.passwordHash = await hashPassword(password); user.resetTokenHash = undefined; user.resetExpiresAt = undefined;
  user.status = 'active'; user.mustChangePassword = false; await user.save(); // single use
  await revokeAllSessions(String(user._id));
}
