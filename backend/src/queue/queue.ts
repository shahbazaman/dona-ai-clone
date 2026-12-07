import { Queue, Worker, type Job } from 'bullmq';
import { Redis } from 'ioredis';
import { env } from '../config/env.js';
import { Organization, ProcessingJob, Recording } from '../models/index.js';
import { notifyProcessingExhausted } from '../services/notificationService.js';
import { processRecording } from '../services/pipeline.js';
import { conflict } from '../utils/errors.js';
import { logger } from '../utils/logger.js';

export const QUEUE_NAME = 'recordings';
const MAX_ACTIVE_PER_USER = 50;
export interface JobData { jobId: string; recordingId: string; organizationId: string }

let redis: Redis | undefined; let queue: Queue<JobData> | undefined;
const connection = () => (redis ??= new Redis(env().REDIS_URL!, { maxRetriesPerRequest: null }));
const getQueue = () => (queue ??= new Queue<JobData>(QUEUE_NAME, { connection: connection() }));

// ---- serverless waitUntil & in-process execution ----
const VERCEL_REQ_CTX = Symbol.for('@vercel/request-context');
function vercelWaitUntil(promise: Promise<unknown>): boolean {
  const ctx = (globalThis as Record<symbol, { get?: () => { waitUntil?: (p: Promise<unknown>) => void } } | undefined>)[VERCEL_REQ_CTX]?.get?.();
  if (typeof ctx?.waitUntil === 'function') { ctx.waitUntil(promise); return true; }
  return false;
}

const inline: JobData[] = []; let inlineBusy = false;
const inFlight = new Set<string>();
async function drainInline() {
  if (inlineBusy) return; inlineBusy = true;
  while (inline.length) { const d = inline.shift()!; try { await handleJob(d, 1, 1); } catch (e) { logger.warn({ err: (e as Error).message }, 'inline job failed'); } }
  inlineBusy = false;
}
function dispatchInline(d: JobData, maxAttempts = 1) {
  if (inFlight.has(d.recordingId)) return;
  inFlight.add(d.recordingId);
  const p = handleJob(d, 1, maxAttempts)
    .catch((e) => logger.warn({ err: (e as Error).message, recordingId: d.recordingId }, 'background job failed'))
    .finally(() => inFlight.delete(d.recordingId));
  if (!vercelWaitUntil(p)) {
    // Non-Vercel fallback (or outside request context): retain reference until settled.
    void p;
  }
}

/** Runs one job: updates the ProcessingJob row and delegates to the pipeline. Throws on retryable failures. */
export async function handleJob(d: JobData, attemptsMade: number, attemptsMax: number) {
  const last = attemptsMade >= attemptsMax;
  await ProcessingJob.updateOne({ _id: d.jobId }, { status: 'processing', startedAt: new Date(), $inc: { attempts: 1 } });
  const t0 = Date.now();
  try {
    await processRecording(d.recordingId, { isLastAttempt: last });
    await ProcessingJob.updateOne({ _id: d.jobId }, { status: 'completed', completedAt: new Date(), durationMs: Date.now() - t0, error: undefined });
  } catch (e) {
    const transient = (e as { transient?: boolean }).transient;
    await ProcessingJob.updateOne({ _id: d.jobId }, { status: transient && !last ? 'pending' : 'failed', error: (e as Error).message.slice(0, 480), durationMs: Date.now() - t0 });
    if (transient && !last) throw e; // let BullMQ back off and retry
    if (!transient) { const err = new Error((e as Error).message); err.name = 'UnrecoverableError'; throw err; }
  }
}

/** Creates (at most one) active job per recording attempt and pushes it to the queue. */
export async function enqueueRecording(recordingId: string, orgId: string, userId: string, opts: { reprocess?: boolean } = {}) {
  const active = await ProcessingJob.findOne({ recordingId, status: { $in: ['pending', 'processing'] } });
  if (active) return active; // duplicate request: reuse, no second AI bill
  const pendingForUser = await ProcessingJob.countDocuments({ organizationId: orgId, status: { $in: ['pending', 'processing'] }, recordingId: { $in: await Recording.find({ userId, organizationId: orgId }).distinct('_id') } });
  if (pendingForUser >= MAX_ACTIVE_PER_USER) throw conflict('Too many recordings are waiting to be processed. Please try again shortly.');
  const n = await ProcessingJob.countDocuments({ recordingId });
  const job = await ProcessingJob.create({ organizationId: orgId, recordingId, idempotencyKey: `process:${recordingId}:${n}`, status: 'pending' });
  await Recording.updateOne(
    { _id: recordingId },
    {
      status: 'pending',
      $unset: { error: '', 'processing.nextRetryAt': '' },
      ...(opts.reprocess ? { 'processing.autoRetries': 0, 'processing.retryExhausted': false } : {}),
    },
  );
  const org = await Organization.findById(orgId).lean();
  const data: JobData = { jobId: String(job._id), recordingId, organizationId: orgId };
  const maxAttempts = (org?.settings?.queue?.maxRetries ?? 3) + 1;
  if (process.env.VERCEL) {
    // Vercel serverless has no persistent BullMQ worker daemon; keep lambda alive via waitUntil.
    dispatchInline(data, 1);
  } else if (env().REDIS_URL) {
    await getQueue().add('process', data, {
      jobId: job.idempotencyKey.replace(/:/g, '_'), attempts: maxAttempts,
      backoff: { type: 'exponential', delay: 5000 }, removeOnComplete: { age: 24 * 3600, count: 1000 }, removeOnFail: false, // failed jobs stay as the dead-letter set
    });
  } else if (env().ENABLE_INLINE_WORKER || env().NODE_ENV !== 'production') {
    inline.push(data); void drainInline();
  } // else: stays pending until a worker with Redis is running
  return job;
}

/** Auto-resumes pending or stale-processing jobs on serverless when polled without an active worker. */
export async function ensureProcessing(recordingId: string) {
  if (process.env.NODE_ENV === 'test' || inFlight.has(recordingId)) return;
  if (!process.env.VERCEL && env().REDIS_URL && !env().ENABLE_INLINE_WORKER) return;
  const rec = await Recording.findById(recordingId).select('status organizationId processing.startedAt createdAt').lean();
  if (!rec) return;
  const now = Date.now();
  const isPending = rec.status === 'pending' && new Date(rec.createdAt).getTime() < now - 3000;
  const isStaleProcessing = rec.status === 'processing' && (!rec.processing?.startedAt || new Date(rec.processing.startedAt).getTime() < now - 120_000);
  if (!isPending && !isStaleProcessing) return;

  const job = await ProcessingJob.findOneAndUpdate(
    {
      recordingId,
      $or: [
        { status: 'pending', createdAt: { $lt: new Date(now - 3000) } },
        { status: 'processing', startedAt: { $lt: new Date(now - 120_000) } },
      ],
    },
    { status: 'processing', startedAt: new Date() },
    { sort: { createdAt: -1 }, new: true },
  );
  if (job) {
    dispatchInline({ jobId: String(job._id), recordingId, organizationId: String(rec.organizationId) }, 1);
    return;
  }
  const hasAny = await ProcessingJob.exists({ recordingId, status: { $in: ['pending', 'processing'] } });
  if (!hasAny && isPending) {
    const n = await ProcessingJob.countDocuments({ recordingId });
    const created = await ProcessingJob.create({ organizationId: rec.organizationId, recordingId, idempotencyKey: `process:${recordingId}:recover:${n}`, status: 'pending' });
    dispatchInline({ jobId: String(created._id), recordingId, organizationId: String(rec.organizationId) }, 1);
  }
}

export async function reprocess(recordingId: string, orgId: string, userId: string) {
  await Promise.all([
    import('../models/index.js').then(async (m) => {
      await m.Transcript.deleteOne({ recordingId }); await m.Summary.deleteOne({ recordingId });
      await m.AIAnalysis.deleteOne({ recordingId }); await m.Translation.deleteMany({ recordingId });
    }),
  ]);
  return enqueueRecording(recordingId, orgId, userId, { reprocess: true });
}

export function startWorker(): Worker<JobData> {
  const w = new Worker<JobData>(QUEUE_NAME, async (job: Job<JobData>) => {
    await handleJob(job.data, job.attemptsMade + 1, job.opts.attempts ?? 1);
  }, { connection: connection(), concurrency: 2, limiter: { max: 6, duration: 60_000 } });
  w.on('failed', (job, err) => logger.warn({ jobId: job?.id, err: err.message }, 'job failed'));
  return w;
}

export async function queueCounts() {
  if (!env().REDIS_URL) return null;
  return getQueue().getJobCounts('waiting', 'active', 'failed', 'completed', 'delayed');
}

let lastRetrySweepAt = 0;
let retrySweepBusy = false;

/** Picks up failed recordings whose retry interval elapsed and re-queues them (up to org's max auto-retries, default 5). */
export async function processDueRetries(): Promise<number> {
  if (process.env.NODE_ENV === 'test' || retrySweepBusy) return 0;
  const nowMs = Date.now();
  if (nowMs - lastRetrySweepAt < 15_000) return 0;
  lastRetrySweepAt = nowMs;
  retrySweepBusy = true;
  let queued = 0;
  try {
    const now = new Date(nowMs);
    const legacyCutoff = new Date(nowMs - 5 * 60_000);
    const recentFloor = new Date(nowMs - 7 * 86_400_000);
    const due = await Recording.find({
      status: 'failed',
      deletedAt: { $exists: false },
      'processing.retryExhausted': { $ne: true },
      $or: [
        { 'processing.nextRetryAt': { $lte: now } },
        { 'processing.nextRetryAt': { $exists: false }, updatedAt: { $lte: legacyCutoff, $gte: recentFloor } },
      ],
    })
      .sort({ 'processing.nextRetryAt': 1, updatedAt: 1 })
      .limit(5)
      .select('_id organizationId userId filename contactName error processing')
      .lean();

    for (const r of due) {
      if (inFlight.has(String(r._id))) continue;
      const org = await Organization.findById(r.organizationId).select('settings.queue settings.notifyOnFailure').lean();
      const maxAutoRetries = org?.settings?.queue?.autoRetryMax ?? 5;
      const currentRetries = r.processing?.autoRetries ?? 0;

      if (currentRetries >= maxAutoRetries) {
        await Recording.updateOne(
          { _id: r._id, status: 'failed' },
          { 'processing.retryExhausted': true, $unset: { 'processing.nextRetryAt': '' } },
        );
        await notifyProcessingExhausted({
          organizationId: r.organizationId,
          userId: r.userId,
          recordingId: r._id,
          filename: r.filename,
          contactName: r.contactName,
          attempts: currentRetries,
          error: r.error ?? 'Processing failed',
          notifyAdmins: org?.settings?.notifyOnFailure !== false,
        }).catch(() => undefined);
        continue;
      }

      const claimed = await Recording.findOneAndUpdate(
        { _id: r._id, status: 'failed', 'processing.retryExhausted': { $ne: true } },
        {
          $set: { status: 'pending', 'processing.lastRetryAt': now },
          $unset: { error: '', 'processing.nextRetryAt': '' },
          $inc: { 'processing.autoRetries': 1 },
        },
        { new: true },
      );
      if (!claimed) continue;
      await enqueueRecording(String(claimed._id), String(claimed.organizationId), String(claimed.userId));
      queued++;
    }
  } catch (e) {
    logger.warn({ err: (e as Error).message }, 'due retry sweep error');
  } finally {
    retrySweepBusy = false;
  }
  return queued;
}
