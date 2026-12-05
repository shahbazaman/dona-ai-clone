import type { Request } from 'express';
import { AuditLog } from '../models/index.js';
import { logger } from '../utils/logger.js';

/** Records security-relevant actions. Never put secrets or transcript text into `meta`. */
export async function audit(req: Request | undefined, action: string, target?: { type?: string; id?: string }, meta?: Record<string, unknown>, ctx?: { orgId?: string; userId?: string }) {
  try {
    await AuditLog.create({
      organizationId: ctx?.orgId ?? req?.auth?.orgId, userId: ctx?.userId ?? req?.auth?.userId, action,
      targetType: target?.type, targetId: target?.id, ip: req?.ip, requestId: req?.id, meta,
    });
  } catch (e) {
    logger.error({ action, err: (e as Error).message }, 'audit write failed');
  }
}
