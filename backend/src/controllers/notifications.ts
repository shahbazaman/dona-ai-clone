import type { Request, Response } from 'express';
import { Notification } from '../models/index.js';
import { processDueRetries } from '../queue/queue.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { notFound } from '../utils/errors.js';

const ok = (res: Response, data: unknown) => res.json({ success: true, data });

export const list = asyncHandler(async (req: Request, res: Response) => {
  void processDueRetries().catch(() => undefined);
  const a = req.auth!;
  const scope = { organizationId: a.orgId, userId: a.userId };
  const [items, unreadCount] = await Promise.all([
    Notification.find(scope).sort({ createdAt: -1 }).limit(30).lean(),
    Notification.countDocuments({ ...scope, readAt: { $exists: false } }),
  ]);
  ok(res, { items, unreadCount });
});

export const markRead = asyncHandler(async (req: Request, res: Response) => {
  const a = req.auth!;
  const doc = await Notification.findOneAndUpdate(
    { _id: String(req.params.id), organizationId: a.orgId, userId: a.userId },
    { readAt: new Date() },
    { new: true },
  ).lean();
  if (!doc) throw notFound('Notification not found');
  ok(res, doc);
});

export const markAllRead = asyncHandler(async (req: Request, res: Response) => {
  const a = req.auth!;
  await Notification.updateMany({ organizationId: a.orgId, userId: a.userId, readAt: { $exists: false } }, { readAt: new Date() });
  ok(res, { ok: true });
});
