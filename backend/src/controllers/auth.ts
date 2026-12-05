import type { CookieOptions, Request, RequestHandler, Response } from 'express';
import { env } from '../config/env.js';
import { Organization, User } from '../models/index.js';
import * as auth from '../services/authService.js';
import { audit } from '../services/auditService.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { forbidden, unauthorized } from '../utils/errors.js';
import { logger } from '../utils/logger.js';

const COOKIE = 'rt';
const cookieOpts = (): CookieOptions => ({ httpOnly: true, sameSite: 'strict', secure: env().NODE_ENV === 'production', path: '/api/auth', maxAge: auth.REFRESH_TTL_MS });
const ok = (res: Response, data: unknown, status = 200) => res.status(status).json({ success: true, data });
const meta = (req: Request) => ({ ua: req.header('user-agent'), ip: req.ip });

/** Cookie-authenticated endpoints need a custom header: browsers cannot send it cross-site without a CORS preflight. */
export const requireXhr: RequestHandler = (req, _res, next) =>
  req.header('x-requested-with') === 'XMLHttpRequest' ? next() : next(forbidden('Missing X-Requested-With header'));

async function profile(userId: string) {
  const user = await User.findById(userId).lean(); if (!user) throw unauthorized();
  const org = await Organization.findById(user.organizationId).lean();
  const daysLeft = org?.trialEndsAt ? Math.max(0, Math.ceil((+org.trialEndsAt - Date.now()) / 86_400_000)) : null;
  return {
    user: {
      id: String(user._id), name: user.name, email: user.email, phone: user.phone, role: user.role,
      privileges: user.privileges, agentName: user.agentName, mustChangePassword: Boolean(user.mustChangePassword),
    },
    organization: { id: String(org?._id), name: org?.name, slug: org?.slug, plan: org?.subscriptionPlan, trialDaysLeft: daysLeft },
    appName: env().APP_NAME,
  };
}

export const config = asyncHandler(async (_req, res) => ok(res, { allowRegistration: env().ALLOW_REGISTRATION, appName: env().APP_NAME }));

export const register = asyncHandler(async (req, res) => {
  const { organizationName, name, email, password } = req.body;
  const user = await auth.register({ organizationName, name, email, password });
  const { tokens } = await auth.login(email, password, meta(req));
  res.cookie(COOKIE, tokens.refreshToken, cookieOpts());
  await audit(req, 'auth.register', { type: 'user', id: String(user._id) }, undefined, { orgId: String(user.organizationId), userId: String(user._id) });
  ok(res, { accessToken: tokens.accessToken, ...(await profile(String(user._id))) }, 201);
});

export const login = asyncHandler(async (req, res) => {
  try {
    const { user, tokens } = await auth.login(req.body.email, req.body.password, meta(req));
    res.cookie(COOKIE, tokens.refreshToken, cookieOpts());
    await audit(req, 'auth.login', { type: 'user', id: String(user._id) }, undefined, { orgId: String(user.organizationId), userId: String(user._id) });
    ok(res, { accessToken: tokens.accessToken, ...(await profile(String(user._id))) });
  } catch (e) {
    logger.warn({ requestId: req.id, ip: req.ip }, 'login failed'); // email deliberately not logged
    throw e;
  }
});

export const refresh = asyncHandler(async (req, res) => {
  const token = req.cookies?.[COOKIE]; if (!token) throw unauthorized('No session');
  const { user, tokens } = await auth.refresh(token, meta(req));
  res.cookie(COOKIE, tokens.refreshToken, cookieOpts());
  ok(res, { accessToken: tokens.accessToken, ...(await profile(String(user._id))) });
});

export const logout = asyncHandler(async (req, res) => {
  await auth.logout(req.cookies?.[COOKIE]);
  res.clearCookie(COOKIE, { ...cookieOpts(), maxAge: undefined });
  ok(res, { loggedOut: true });
});

export const me = asyncHandler(async (req, res) => ok(res, await profile(req.auth!.userId)));

export const updateProfile = asyncHandler(async (req, res) => {
  await User.updateOne({ _id: req.auth!.userId }, { $set: req.body }); // body is strict-validated: only name/phone
  ok(res, await profile(req.auth!.userId));
});

export const changePassword = asyncHandler(async (req, res) => {
  await auth.changePassword(req.auth!.userId, req.body.currentPassword, req.body.newPassword);
  await audit(req, 'auth.password_changed');
  res.clearCookie(COOKIE, { ...cookieOpts(), maxAge: undefined });
  ok(res, { changed: true, message: 'Password changed. Please sign in again.' });
});

export const forgot = asyncHandler(async (req, res) => {
  const token = await auth.createResetToken(req.body.email);
  // Same response whether or not the account exists. Email delivery is not implemented (see docs/SECURITY.md).
  const data: Record<string, unknown> = { message: 'If that email is registered, a reset link has been prepared.' };
  if (token && env().NODE_ENV === 'development') data.devResetLink = `${env().FRONTEND_URL.split(',')[0]}/reset-password?token=${token}`;
  ok(res, data);
});

export const reset = asyncHandler(async (req, res) => {
  await auth.resetPassword(req.body.token, req.body.password);
  ok(res, { reset: true });
});
