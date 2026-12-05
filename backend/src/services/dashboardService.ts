import { Types } from 'mongoose';
import { Organization, ProcessingJob, Recording } from '../models/index.js';
import { hasPrivilege, type AuthCtx } from '../middleware/auth.js';
import { recordingScope } from './recordingService.js';

export function periodRange(period: string, from?: Date, to?: Date, now = new Date()): { from?: Date; to?: Date } {
  const sod = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const day = 86_400_000;
  switch (period) {
    case 'today': return { from: sod(now) };
    case 'yesterday': return { from: new Date(sod(now).getTime() - day), to: sod(now) };
    case '7d': return { from: new Date(now.getTime() - 7 * day) };
    case '30d': return { from: new Date(now.getTime() - 30 * day) };
    case 'custom': return { from, to };
    default: return {};
  }
}

function matchFor(a: AuthCtx, q: { from?: Date; to?: Date; agent?: string }) {
  const m: Record<string, unknown> = { organizationId: new Types.ObjectId(a.orgId), deletedAt: { $exists: false } };
  if (!hasPrivilege(a, 'view_all_calls')) m.$or = [{ userId: new Types.ObjectId(a.userId) }, ...(a.agentName ? [{ agentName: a.agentName }] : [])];
  if (q.agent) m.agentName = q.agent;
  if (q.from || q.to) m.callDate = { ...(q.from ? { $gte: q.from } : {}), ...(q.to ? { $lt: q.to } : {}) };
  return m;
}
const avgScores = { professional: { $avg: '$scores.professional' }, happiness: { $avg: '$scores.happiness' }, service: { $avg: '$scores.service' } };
const r0 = (n: unknown) => (typeof n === 'number' ? Math.round(n) : null);

export async function dashboard(a: AuthCtx, q: { period: string; from?: Date; to?: Date; agent?: string }) {
  const org = await Organization.findById(a.orgId).lean();
  if (org?.settings?.demoMode) return demoData();
  const range = periodRange(q.period, q.from, q.to);
  const match = matchFor(a, { ...range, agent: q.agent });
  const dir = (d: string) => ({ $sum: { $cond: [{ $eq: ['$direction', d] }, 1, 0] } });
  const [res] = await Recording.aggregate([
    { $match: match },
    { $facet: {
      totals: [{ $group: { _id: null, total: { $sum: 1 }, talk: { $sum: { $ifNull: ['$duration', 0] } }, numbers: { $addToSet: '$phoneNumber' }, incoming: dir('in'), outgoing: dir('out'),
        inNumbers: { $addToSet: { $cond: [{ $eq: ['$direction', 'in'] }, '$phoneNumber', '$$REMOVE'] } }, outNumbers: { $addToSet: { $cond: [{ $eq: ['$direction', 'out'] }, '$phoneNumber', '$$REMOVE'] } },
        completed: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } }, pending: { $sum: { $cond: [{ $in: ['$status', ['uploaded', 'pending', 'processing', 'transcription_completed', 'translation_completed', 'analysis_completed']] }, 1, 0] } }, failed: { $sum: { $cond: [{ $eq: ['$status', 'failed'] }, 1, 0] } } } }],
      quality: [{ $match: { 'scores.professional': { $exists: true } } }, { $group: { _id: null, ...avgScores } }],
      callsByDay: [{ $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$callDate' } }, calls: { $sum: 1 } } }, { $sort: { _id: 1 } }],
      qualityByDay: [{ $match: { 'scores.professional': { $exists: true } } }, { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$callDate' } }, ...avgScores } }, { $sort: { _id: 1 } }],
      sentiment: [{ $match: { sentiment: { $exists: true } } }, { $group: { _id: '$sentiment', count: { $sum: 1 } } }],
      languages: [{ $match: { language: { $exists: true } } }, { $group: { _id: '$language', count: { $sum: 1 } } }],
      agents: [{ $group: { _id: '$agentName', calls: { $sum: 1 }, duration: { $sum: { $ifNull: ['$duration', 0] } }, ...avgScores } }, { $sort: { calls: -1 } }, { $limit: 50 }],
    } },
  ]);
  const t = res.totals[0] ?? {};
  const clean = (xs?: (string | null)[]) => (xs ?? []).filter(Boolean).length;
  const [agentsList, queue] = await Promise.all([
    Recording.distinct('agentName', { organizationId: a.orgId, deletedAt: { $exists: false } }),
    ProcessingJob.aggregate([{ $match: { organizationId: new Types.ObjectId(a.orgId) } }, { $group: { _id: '$status', n: { $sum: 1 } } }]),
  ]);
  return {
    demo: false, period: q.period,
    stats: { totalCalls: t.total ?? 0, uniqueContacts: clean(t.numbers), incoming: t.incoming ?? 0, outgoing: t.outgoing ?? 0, incomingNumbers: clean(t.inNumbers), outgoingNumbers: clean(t.outNumbers), talkSeconds: t.talk ?? 0,
      avgDurationSeconds: t.total ? Math.round((t.talk ?? 0) / t.total) : 0, completed: t.completed ?? 0, pending: t.pending ?? 0, failed: t.failed ?? 0 },
    quality: { professional: r0(res.quality[0]?.professional), happiness: r0(res.quality[0]?.happiness), service: r0(res.quality[0]?.service) },
    callsOverTime: res.callsByDay.map((d: { _id: string; calls: number }) => ({ date: d._id, calls: d.calls })),
    qualityOverTime: res.qualityByDay.map((d: { _id: string; professional: number; happiness: number; service: number }) => ({ date: d._id, professional: r0(d.professional), happiness: r0(d.happiness), service: r0(d.service) })),
    sentiment: Object.fromEntries(res.sentiment.map((s: { _id: string; count: number }) => [s._id, s.count])),
    languages: Object.fromEntries(res.languages.map((s: { _id: string; count: number }) => [s._id, s.count])),
    agents: res.agents.map((g: { _id: string; calls: number; duration: number; professional: number; happiness: number; service: number }) => ({ agent: g._id ?? 'Unknown', calls: g.calls, durationSeconds: g.duration, professional: r0(g.professional), happiness: r0(g.happiness), service: r0(g.service) })),
    agentOptions: agentsList.filter(Boolean), queue: Object.fromEntries(queue.map((s: { _id: string; n: number }) => [s._id, s.n])),
  };
}

export async function recent(a: AuthCtx, limit = 10) {
  return Recording.find(recordingScope(a)).sort({ callDate: -1 }).limit(Math.min(limit, 50))
    .select('filename agentName contactName phoneNumber status sentiment callDate duration direction').lean();
}

/** Clearly labelled sample data, shown only when "Demo Mode" is switched on in Settings. */
function demoData() {
  const days = Array.from({ length: 14 }, (_, i) => new Date(Date.now() - (13 - i) * 86_400_000).toISOString().slice(0, 10));
  return {
    demo: true, period: 'all',
    stats: { totalCalls: 42, uniqueContacts: 11, incoming: 12, outgoing: 30, incomingNumbers: 5, outgoingNumbers: 8, talkSeconds: 9120, avgDurationSeconds: 217, completed: 40, pending: 1, failed: 1 },
    quality: { professional: 84, happiness: 80, service: 82 },
    callsOverTime: days.map((d, i) => ({ date: d, calls: 2 + ((i * 7) % 5) })),
    qualityOverTime: days.map((d, i) => ({ date: d, professional: 78 + (i % 9), happiness: 74 + (i % 7), service: 76 + (i % 8) })),
    sentiment: { positive: 28, neutral: 10, negative: 4 }, languages: { en: 30, ml: 12 },
    agents: [{ agent: 'Sample Agent', calls: 42, durationSeconds: 9120, professional: 84, happiness: 80, service: 82 }], agentOptions: ['Sample Agent'], queue: {},
  };
}
