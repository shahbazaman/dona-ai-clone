import { Schema, model, type InferSchemaType, Types } from 'mongoose';

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, trim: true },
    passwordHash: { type: String },
    role: { type: String, enum: ['admin', 'member'], default: 'member' },
    privileges: { type: [String], default: [] },
    status: { type: String, enum: ['active', 'invited', 'disabled'], default: 'active' },
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    groupId: { type: Schema.Types.ObjectId, ref: 'UserGroup' },
    agentName: { type: String, trim: true }, // name used to map calls to this user
    tokenVersion: { type: Number, default: 0 }, // bump to invalidate all access tokens
    failedLogins: { type: Number, default: 0 },
    lockUntil: { type: Date },
    resetTokenHash: { type: String },
    resetExpiresAt: { type: Date },
    mustChangePassword: { type: Boolean, default: false },
    lastLoginAt: { type: Date },
    consentAcceptedAt: { type: Date },
  },
  { timestamps: true },
);
export type UserDoc = InferSchemaType<typeof userSchema> & { _id: Types.ObjectId };
export const User = model('User', userSchema);
