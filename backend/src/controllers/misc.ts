import type { Response } from 'express';
import mongoose from 'mongoose';
import * as dash from '../services/dashboardService.js';
import * as rep from '../services/reportService.js';
import { getDetail } from '../services/recordingService.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { isMockAi } from '../services/ai/index.js';
import { audit } from '../services/auditService.js';
import { env } from '../config/env.js';

const ok = (res: Response, data: unknown) => res.json({ success: true, data });
const attach = (res: Response, name: string, type: string) => { res.setHeader('Content-Type', type); res.setHeader('Content-Disposition', `attachment; filename="${name}"`); res.setHeader('X-Content-Type-Options', 'nosniff'); };

export const stats = asyncHandler(async (req, res) => ok(res, await dash.dashboard(req.auth!, req.query as never)));
export const recentRecordings = asyncHandler(async (req, res) => ok(res, await dash.recent(req.auth!, Number(req.query.limit) || 10)));

const langParam = (q: Record<string, unknown>) => (typeof q.lang === 'string' && /^[a-z]{2,3}(-[A-Za-z]{2,4})?$/.test(q.lang) ? q.lang : undefined);
export const reportTxt = asyncHandler(async (req, res) => { const lang = langParam(req.query); const d = await getDetail(String(req.params.id), req.auth!); await audit(req, 'report.txt', { type: 'recording', id: String(req.params.id) }); attach(res, rep.reportName(d, 'txt'), 'text/plain; charset=utf-8'); res.send(rep.buildTxt(d, lang)); });
export const reportPdf = asyncHandler(async (req, res) => { const lang = langParam(req.query); const d = await getDetail(String(req.params.id), req.auth!); attach(res, rep.reportName(d, 'pdf'), 'application/pdf'); res.send(await rep.buildPdf(d, lang)); });
export const reportDocx = asyncHandler(async (req, res) => { const lang = langParam(req.query); const d = await getDetail(String(req.params.id), req.auth!); attach(res, rep.reportName(d, 'docx'), 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'); res.send(await rep.buildDocx(d, lang)); });
export const reportCsv = asyncHandler(async (req, res) => {
  const q = req.query as { from?: Date; to?: Date };
  attach(res, `analytics_${new Date().toISOString().slice(0, 10)}.csv`, 'text/csv; charset=utf-8'); res.send(await rep.analyticsCsv(req.auth!, q.from, q.to));
});

/** Liveness only exposes non-sensitive operational info. */
export const health = (_req: unknown, res: Response) => res.json({ status: 'ok', time: new Date().toISOString() });
export const ready = asyncHandler(async (_req, res) => {
  const db = mongoose.connection.readyState === 1;
  res.status(db ? 200 : 503).json({ status: db ? 'ready' : 'degraded', db: db ? 'up' : 'down', ai: isMockAi() ? 'mock' : 'gemini', storage: env().STORAGE_PROVIDER });
});
