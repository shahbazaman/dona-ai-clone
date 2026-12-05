import { createReadStream } from 'node:fs';
import { copyFile, mkdir, open, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { env } from '../../config/env.js';
import { KEY_RE, signLocal } from './signing.js';
import type { StorageProvider } from './types.js';

/** Development-only provider: files live outside any public directory and are served through signed URLs. */
export class LocalStorage implements StorageProvider {
  readonly name = 'local';
  root = path.resolve(env().LOCAL_STORAGE_DIR);

  pathFor(key: string): string {
    if (!KEY_RE.test(key)) throw new Error('invalid storage key'); // blocks traversal
    const full = path.resolve(this.root, key);
    if (!full.startsWith(this.root + path.sep)) throw new Error('invalid storage key');
    return full;
  }
  async createUploadTarget(key: string, mimeType: string, size: number) {
    const ttl = env().SIGNED_URL_TTL_SEC * 1000;
    const token = signLocal({ key, op: 'put', exp: Date.now() + ttl, size });
    return {
      url: `${env().BACKEND_URL}/api/storage/local/${token}`,
      method: 'PUT' as const,
      headers: { 'Content-Type': mimeType },
      expiresAt: new Date(Date.now() + ttl).toISOString(),
    };
  }
  async createDownloadUrl(key: string, filename: string) {
    const token = signLocal({ key, op: 'get', exp: Date.now() + env().SIGNED_URL_TTL_SEC * 1000, name: filename });
    return `${env().BACKEND_URL}/api/storage/local/${token}`;
  }
  async head(key: string) {
    try { return { size: (await stat(this.pathFor(key))).size }; } catch { return null; }
  }
  async readHead(key: string, bytes: number) {
    const fh = await open(this.pathFor(key), 'r');
    try {
      const buf = Buffer.alloc(bytes);
      const { bytesRead } = await fh.read(buf, 0, bytes, 0);
      return buf.subarray(0, bytesRead);
    } finally { await fh.close(); }
  }
  async downloadToFile(key: string, dest: string) { await copyFile(this.pathFor(key), dest); }
  async delete(key: string) { await rm(this.pathFor(key), { force: true }); }
  async ensureDir(key: string) { await mkdir(path.dirname(this.pathFor(key)), { recursive: true }); }
  stream(key: string) { return createReadStream(this.pathFor(key)); }
}
