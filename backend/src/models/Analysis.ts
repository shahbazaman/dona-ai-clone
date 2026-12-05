import { Schema, model } from 'mongoose';

const rid = { type: Schema.Types.ObjectId, ref: 'Recording', required: true };
const org = { type: Schema.Types.ObjectId, ref: 'Organization', required: true, index: true };

const segment = new Schema(
  { start: Number, end: Number, speakerId: String, text: { type: String, required: true } },
  { _id: false },
);

export const Transcript = model('Transcript', new Schema({
  recordingId: { ...rid, unique: true }, organizationId: org,
  originalLanguage: String, fullText: String, segments: [segment],
  speakers: [new Schema({ id: String, label: String, role: String }, { _id: false })],
  timestampsAvailable: { type: Boolean, default: false },
  confidence: { type: Number, default: null }, // null = provider did not supply one
  model: String, usage: { inputTokens: Number, outputTokens: Number },
}, { timestamps: true }));

export const Translation = model('Translation', (() => {
  const s = new Schema({
    recordingId: rid, organizationId: org, sourceLanguage: String, targetLanguage: { type: String, required: true },
    translatedText: String, translatedSegments: [segment], model: String,
    usage: { inputTokens: Number, outputTokens: Number },
  }, { timestamps: true });
  s.index({ recordingId: 1, targetLanguage: 1 }, { unique: true });
  return s;
})());

export const Summary = model('Summary', new Schema({
  recordingId: { ...rid, unique: true }, organizationId: org,
  overview: String, keyPoints: [String], customerRequirements: [String], decisions: [String],
  actionItems: [String], followUpSuggestions: [String], importantEvents: [String], outcome: String,
  keyHighlights: [String], keywords: [String], model: String,
  usage: { inputTokens: Number, outputTokens: Number },
}, { timestamps: true }));

export const AIAnalysis = model('AIAnalysis', new Schema({
  recordingId: { ...rid, unique: true }, organizationId: org,
  sentiment: String, customerIntent: String, topics: [String], customerConcerns: [String],
  urgency: String, resolutionStatus: String, recommendations: [String], riskIndicators: [String],
  callType: { type: String, enum: ['personal', 'work', 'unknown'], default: 'unknown' },
  performanceScores: [new Schema({
    dimension: String, score: { type: Number, min: 0, max: 100, default: null }, // null = not enough evidence
    reason: String, evidence: [new Schema({ quote: String, at: Number }, { _id: false })],
  }, { _id: false })],
  headline: { professional: Number, happiness: Number, service: Number },
  aiGenerated: { type: Boolean, default: true },
  reviewedBy: { type: Schema.Types.ObjectId, ref: 'User' }, reviewedAt: Date,
  adminOverrides: { professional: Number, happiness: Number, service: Number },
  model: String, mock: { type: Boolean, default: false },
  usage: { inputTokens: Number, outputTokens: Number, estimatedCostUsd: Number },
}, { timestamps: true }));
