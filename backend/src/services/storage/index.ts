import { randomUUID } from 'node:crypto';
import { env } from '../../config/env.js';
import { LocalStorage } from './local.js';
import { S3Storage } from './s3.js';
import type { StorageProvider } from './types.js';

let provider: StorageProvider | undefined;
export function storage(): StorageProvider {
  return (provider ??= env().STORAGE_PROVIDER === 's3' ? new S3Storage() : new LocalStorage());
}
export function setStorageForTests(p: StorageProvider | undefined) { provider = p; }

/** Server-controlled random key. The user's filename is never part of it. */
export function newStorageKey(orgId: string): string {
  return `org/${orgId}/${new Date().getUTCFullYear()}/${randomUUID()}`;
}
export type { StorageProvider } from './types.js';
