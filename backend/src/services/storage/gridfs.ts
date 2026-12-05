import { createWriteStream } from 'node:fs';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import mongoose from 'mongoose';
import { connectDb } from '../../config/db.js';
import { env } from '../../config/env.js';
import { tooLarge } from '../../utils/errors.js';
import { KEY_RE, signLocal } from './signing.js';
import type { StorageProvider } from './types.js';

/** Stores audio files inside MongoDB GridFS. Useful when no S3/R2 bucket is attached (subject to DB quota & 4.5 MB Vercel body limit). */
export class GridFsStorage implements StorageProvider {
  readonly name = 'gridfs';

  private async bucket() {
    if (mongoose.connection.readyState !== 1) await connectDb();
    const db = mongoose.connection.db;
    if (!db) throw new Error('MongoDB connection is not ready for GridFS');
    return new mongoose.mongo.GridFSBucket(db, { bucketName: 'audio' });
  }

  private assertKey(key: string) {
    if (!KEY_RE.test(key)) throw new Error('invalid storage key');
  }

  async createUploadTarget(key: string, mimeType: string, size: number) {
    this.assertKey(key);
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
    this.assertKey(key);
    const token = signLocal({ key, op: 'get', exp: Date.now() + env().SIGNED_URL_TTL_SEC * 1000, name: filename });
    return `${env().BACKEND_URL}/api/storage/local/${token}`;
  }

  async head(key: string) {
    this.assertKey(key);
    const b = await this.bucket();
    const doc = await b.find({ filename: key }).limit(1).next();
    return doc ? { size: doc.length } : null;
  }

  async readHead(key: string, bytes: number) {
    this.assertKey(key);
    const b = await this.bucket();
    const stream = b.openDownloadStreamByName(key);
    const chunks: Buffer[] = [];
    let total = 0;
    for await (const chunk of stream) {
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      chunks.push(buf);
      total += buf.length;
      if (total >= bytes) {
        stream.destroy();
        break;
      }
    }
    return Buffer.concat(chunks).subarray(0, bytes);
  }

  async downloadToFile(key: string, destPath: string) {
    this.assertKey(key);
    const b = await this.bucket();
    await pipeline(b.openDownloadStreamByName(key), createWriteStream(destPath));
  }

  async delete(key: string) {
    this.assertKey(key);
    const b = await this.bucket();
    const files = await b.find({ filename: key }).toArray();
    await Promise.all(files.map((f) => b.delete(f._id)));
  }

  async writeFromReadable(key: string, src: Readable, maxBytes: number) {
    this.assertKey(key);
    await this.delete(key);
    const b = await this.bucket();
    const upload = b.openUploadStream(key);
    let received = 0;
    await new Promise<void>((resolve, reject) => {
      src.on('data', (c: Buffer) => {
        received += c.length;
        if (received > maxBytes) {
          src.destroy();
          upload.abort().catch(() => undefined);
          reject(tooLarge('Upload larger than declared'));
        }
      });
      src.pipe(upload);
      upload.on('finish', () => resolve());
      upload.on('error', reject);
      src.on('error', reject);
    }).catch(async (e) => {
      await this.delete(key).catch(() => undefined);
      throw e;
    });
  }

  async openDownloadStream(key: string, opts?: { start?: number; end?: number }) {
    this.assertKey(key);
    const b = await this.bucket();
    return b.openDownloadStreamByName(key, opts);
  }
}
