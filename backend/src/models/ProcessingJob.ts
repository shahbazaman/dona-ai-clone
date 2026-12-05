import { Schema, model } from 'mongoose';

export const processingJobSchema = new Schema({
  organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
  recordingId: { type: Schema.Types.ObjectId, ref: 'Recording', required: true, index: true },
  jobType: { type: String, enum: ['process', 'translate'], default: 'process' },
  idempotencyKey: { type: String, required: true, unique: true },
  status: { type: String, enum: ['pending', 'processing', 'completed', 'failed', 'cancelled'], default: 'pending', index: true },
  attempts: { type: Number, default: 0 },
  error: { type: String, maxlength: 500 },
  startedAt: Date, completedAt: Date,
  durationMs: Number,
}, { timestamps: true });
export const ProcessingJob = model('ProcessingJob', processingJobSchema);
