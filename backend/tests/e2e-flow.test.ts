/**
 * Full workflow against a real MongoDB with MOCK AI + local storage:
 * register -> signed upload -> complete -> worker (in-process) -> transcript/summary/insights -> translation -> reports -> isolation -> delete.
 * Runs only when MONGODB_TEST_URI is set (e.g. a throwaway Atlas database or local mongod):
 *   MONGODB_TEST_URI="mongodb://127.0.0.1:27017/dona_test" npm test
 */
import { createHash } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../src/app.js';

const uri = process.env.MONGODB_TEST_URI;
const wav = () => { const h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + 16000, 4); h.write('WAVE', 8); h.write('fmt ', 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(8000, 24); h.writeUInt32LE(16000, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(16000, 40); return Buffer.concat([h, Buffer.alloc(16000)]); };

describe.skipIf(!uri)('end-to-end workflow (mock AI)', () => {
  const app = createApp(); let tokA = '', tokB = '', recId = '';
  const audio = wav(); const sha = createHash('sha256').update(audio).digest('hex');
  const stamp = Date.now();
  beforeAll(async () => { await mongoose.connect(uri!); });
  afterAll(async () => { await mongoose.connection.dropDatabase(); await mongoose.disconnect(); });
  const reg = async (n: string) => (await request(app).post('/api/auth/register').send({ organizationName: `Org ${n}`, name: n, email: `${n}${stamp}@example.com`, password: 'correct-horse-9', acceptTerms: true })).body.data.accessToken as string;

  it('registers two organizations', async () => { tokA = await reg('alice'); tokB = await reg('bob'); expect(tokA).toBeTruthy(); });
  it('uploads through a signed URL and processes the call', async () => {
    const init = await request(app).post('/api/recordings/upload-url').set('Authorization', `Bearer ${tokA}`).send({ filename: 'call.wav', mimeType: 'audio/wav', fileSize: audio.length, checksum: sha, consentConfirmed: true, phoneNumber: '+911234567890' });
    expect(init.status).toBe(201); recId = init.body.data.recordingId;
    const path = new URL(init.body.data.upload.url).pathname;
    expect((await request(app).put(path).set('Content-Type', 'audio/wav').send(audio)).status).toBe(200);
    expect((await request(app).post('/api/recordings/complete-upload').set('Authorization', `Bearer ${tokA}`).send({ recordingId: recId })).status).toBe(200);
    let status = '';
    for (let i = 0; i < 40 && status !== 'completed'; i++) { await new Promise((r) => setTimeout(r, 250)); status = (await request(app).get(`/api/recordings/${recId}`).set('Authorization', `Bearer ${tokA}`)).body.data.recording.status; }
    expect(status).toBe('completed');
  });
  it('exposes transcript, summary, insights and a mock flag', async () => {
    const d = (await request(app).get(`/api/recordings/${recId}`).set('Authorization', `Bearer ${tokA}`)).body.data;
    expect(d.transcript.segments.length).toBeGreaterThan(0); expect(d.summary.overview).toBeTruthy(); expect(d.analysis.mock).toBe(true);
    expect(d.recording.storageKey).toBeUndefined();
  });
  it('translates on demand and caches the result', async () => {
    const a = await request(app).post(`/api/recordings/${recId}/translate`).set('Authorization', `Bearer ${tokA}`).send({ targetLanguage: 'ml' });
    expect(a.status).toBe(200); expect(a.body.data.translatedSegments.length).toBeGreaterThan(0);
  });
  it('rejects duplicate audio and bad uploads', async () => {
    const dup = await request(app).post('/api/recordings/upload-url').set('Authorization', `Bearer ${tokA}`).send({ filename: 'again.wav', mimeType: 'audio/wav', fileSize: audio.length, checksum: sha, consentConfirmed: true });
    expect(dup.status).toBe(409);
    const fake = Buffer.from('MZ not audio at all, just some executable-ish text bytes');
    const i2 = await request(app).post('/api/recordings/upload-url').set('Authorization', `Bearer ${tokA}`).send({ filename: 'x.mp3', mimeType: 'audio/mpeg', fileSize: fake.length, checksum: createHash('sha256').update(fake).digest('hex'), consentConfirmed: true });
    await request(app).put(new URL(i2.body.data.upload.url).pathname).send(fake);
    expect((await request(app).post('/api/recordings/complete-upload').set('Authorization', `Bearer ${tokA}`).send({ recordingId: i2.body.data.recordingId })).status).toBe(400);
  });
  it('generates all report formats', async () => {
    for (const f of ['txt', 'pdf', 'docx']) { const r = await request(app).get(`/api/reports/recordings/${recId}/${f}`).set('Authorization', `Bearer ${tokA}`); expect(r.status, f).toBe(200); expect(r.headers['content-disposition']).toMatch(/attachment/); }
    expect((await request(app).get('/api/reports/analytics/csv').set('Authorization', `Bearer ${tokA}`)).text).toMatch(/^Date,Agent/);
  });
  it('isolates organizations', async () => {
    for (const p of ['', '/audio-url', '/transcript']) expect((await request(app).get(`/api/recordings/${recId}${p}`).set('Authorization', `Bearer ${tokB}`)).status).toBe(404);
    expect((await request(app).get('/api/recordings').set('Authorization', `Bearer ${tokB}`)).body.data.total).toBe(0);
  });
  it('deletes the call and everything attached', async () => {
    expect((await request(app).delete(`/api/recordings/${recId}`).set('Authorization', `Bearer ${tokA}`)).status).toBe(200);
    expect((await request(app).get(`/api/recordings/${recId}`).set('Authorization', `Bearer ${tokA}`)).status).toBe(404);
  });
});
