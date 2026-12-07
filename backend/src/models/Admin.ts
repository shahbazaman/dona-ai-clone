import { Schema, model } from 'mongoose';
const org = { type: Schema.Types.ObjectId, ref: 'Organization', required: true, index: true };

export const Template = model('Template', new Schema({
  organizationId: org, name: { type: String, required: true, maxlength: 120 },
  description: { type: String, maxlength: 400, default: '' },
  instructions: { type: String, maxlength: 20000, default: '' },
  isDefault: { type: Boolean, default: false }, status: { type: String, enum: ['active', 'inactive'], default: 'active' },
}, { timestamps: true }));

export const UserGroup = model('UserGroup', new Schema({
  organizationId: org, name: { type: String, required: true, maxlength: 120 },
  description: { type: String, maxlength: 400, default: '' },
  templateId: { type: Schema.Types.ObjectId, ref: 'Template' },
  status: { type: String, enum: ['active', 'inactive'], default: 'active' },
}, { timestamps: true }));

export const Integration = model('Integration', new Schema({
  organizationId: org, name: { type: String, required: true, maxlength: 120 },
  clientId: { type: String, required: true, maxlength: 80 }, description: { type: String, maxlength: 400, default: '' },
  headerName: { type: String, default: 'x-api-key' }, keyHash: { type: String, required: true }, keyLast4: String,
  mapping: { type: String, enum: ['standard'], default: 'standard' },
  status: { type: String, enum: ['active', 'revoked'], default: 'active' },
}, { timestamps: true }));

export const ApiKey = model('ApiKey', new Schema({
  organizationId: org, userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  name: { type: String, required: true, maxlength: 120 }, keyHash: { type: String, required: true, unique: true },
  prefix: String, status: { type: String, enum: ['active', 'revoked'], default: 'active' },
}, { timestamps: true }));

export const AuditLog = model('AuditLog', new Schema({
  organizationId: { type: Schema.Types.ObjectId, index: true }, userId: Schema.Types.ObjectId,
  action: { type: String, required: true }, targetType: String, targetId: String,
  ip: String, requestId: String, meta: Schema.Types.Mixed,
}, { timestamps: { createdAt: true, updatedAt: false } }));

export const Notification = model('Notification', new Schema({
  organizationId: org,
  userId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
  recordingId: { type: Schema.Types.ObjectId, ref: 'Recording', index: true },
  type: { type: String, enum: ['processing_failed'], default: 'processing_failed' },
  title: { type: String, required: true, maxlength: 160 },
  message: { type: String, required: true, maxlength: 500 },
  readAt: Date,
}, { timestamps: true }));
export type NotificationDoc = typeof Notification;
