import { randomUUID } from 'node:crypto';
import { env } from '../../config/env.js';
import { GridFsStorage } from './gridfs.js';
import { LocalStorage } from './local.js';
import { S3Storage } from './s3.js';
import type { StorageProvider } from './types.js';

let provider: StorageProvider | undefined;
export function storage(): StorageProvider {
  if (provider) return provider;
  const p = env().STORAGE_PROVIDER;
  provider = p === 's3' ? new S3Storage() : p === 'gridfs' ? new GridFsStorage() : new LocalStorage();
  return provider;
}
export function setStorageForTests(p: StorageProvider | undefined) { provider = p; }

/** Server-controlled random key. The user's filename is never part of it. */
export function newStorageKey(orgId: string): string {
  return `org/${orgId}/${new Date().getUTCFullYear()}/${randomUUID()}`;
}
export type { StorageProvider } from './types.js';
