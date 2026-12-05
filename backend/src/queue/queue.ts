import { Queue, Worker, type Job } from 'bullmq';
import { Redis } from 'ioredis';
import { env } from '../config/env.js';
import { Organization, ProcessingJob, Recording } from '../models/index.js';
import { processRecording } from '../services/pipeline.js';
import { conflict } from '../utils/errors.js';
import { logger } from '../utils/logger.js';

export const QUEUE_NAME = 'recordings';
const MAX_ACTIVE_PER_USER = 50;
export interface JobData { jobId: string; recordingId: string; organizationId: string }

let redis: Redis | undefined; let queue: Queue<JobData> | undefined;
const connection = () => (redis ??= new Redis(env().REDIS_URL!, { maxRetriesPerRequest: null }));
const getQueue = () => (queue ??= new Queue<JobData>(QUEUE_NAME, { connection: connection() }));

// ---- in-process fallback (development without Redis; NOT durable, never for production) ----
const inline: JobData[] = []; let inlineBusy = false;
async function drainInline() {
  if (inlineBusy) return; inlineBusy = true;
  while (inline.length) { const d = inline.shift()!; try { await handleJob(d, 1, 1); } catch (e) { logger.warn({ err: (e as Error).message }, 'inline job failed'); } }
  inlineBusy = false;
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
  await Recording.updateOne({ _id: recordingId }, { status: 'pending', error: undefined });
  const org = await Organization.findById(orgId).lean();
  const data: JobData = { jobId: String(job._id), recordingId, organizationId: orgId };
  if (env().REDIS_URL) {
    await getQueue().add('process', data, {
      jobId: job.idempotencyKey.replace(/:/g, '_'), attempts: (org?.settings?.queue?.maxRetries ?? 3) + 1,
      backoff: { type: 'exponential', delay: 5000 }, removeOnComplete: { age: 24 * 3600, count: 1000 }, removeOnFail: false, // failed jobs stay as the dead-letter set
    });
  } else if (env().ENABLE_INLINE_WORKER || env().NODE_ENV !== 'production') {
    inline.push(data); void drainInline();
  } // else: stays pending until a worker with Redis is running
  return job;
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
