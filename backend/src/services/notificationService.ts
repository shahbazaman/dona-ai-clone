import { Notification, User } from '../models/index.js';
import type { Types } from 'mongoose';

export async function notifyProcessingExhausted(args: {
  organizationId: Types.ObjectId | string;
  userId: Types.ObjectId | string;
  recordingId: Types.ObjectId | string;
  filename: string;
  contactName?: string | null;
  attempts: number;
  error: string;
  notifyAdmins: boolean;
}) {
  const label = args.contactName || args.filename || 'Call recording';
  const title = args.attempts > 0 ? `Processing failed after ${args.attempts} retries` : 'Call processing failed';
  const message = `${label}: ${args.error}`.slice(0, 480);

  const recipients = new Set<string>([String(args.userId)]);
  if (args.notifyAdmins) {
    const admins = await User.find({ organizationId: args.organizationId, role: 'admin', status: 'active' }).select('_id').lean();
    for (const a of admins) recipients.add(String(a._id));
  }

  for (const uid of recipients) {
    const exists = await Notification.exists({
      organizationId: args.organizationId,
      userId: uid,
      recordingId: args.recordingId,
      type: 'processing_failed',
      readAt: { $exists: false },
    });
    if (!exists) {
      await Notification.create({
        organizationId: args.organizationId,
        userId: uid,
        recordingId: args.recordingId,
        type: 'processing_failed',
        title,
        message,
      });
    }
  }
}
