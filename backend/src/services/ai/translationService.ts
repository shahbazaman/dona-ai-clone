import { aiProvider } from './index.js';
import { TranslationSchema } from './schemas.js';
import { prompts } from './promptTemplates.js';

export interface Seg { start?: number; end?: number; speakerId?: string; text: string }
const CHUNK_CHARS = 6000;

/** Translates in ordered chunks so long transcripts stay within limits. Original segments are never modified. */
export async function translateSegments(segments: Seg[], source: string, target: string) {
  const chunks: { index: number; text: string }[][] = [];
  let cur: { index: number; text: string }[] = []; let size = 0;
  segments.forEach((s, index) => {
    if (size + s.text.length > CHUNK_CHARS && cur.length) { chunks.push(cur); cur = []; size = 0; }
    cur.push({ index, text: s.text }); size += s.text.length;
  });
  if (cur.length) chunks.push(cur);

  const out = new Map<number, string>(); let model = 'unknown'; let mock = false; let incomplete = false;
  let inputTokens = 0; let outputTokens = 0;
  for (const chunk of chunks) {
    const p = prompts.translate(source, target, JSON.stringify(chunk));
    const r = await aiProvider().generateJson({ task: 'translate', system: p.system, prompt: p.prompt, schema: TranslationSchema });
    model = r.model; mock = r.mock;
    inputTokens += r.usage.inputTokens ?? 0; outputTokens += r.usage.outputTokens ?? 0;
    const allowed = new Set(chunk.map((c) => c.index));
    for (const s of r.data.segments) if (allowed.has(s.index)) out.set(s.index, s.text);
  }
  const translated = segments.map((s, i) => {
    if (!out.has(i)) incomplete = true;
    return { start: s.start, end: s.end, speakerId: s.speakerId, text: out.get(i) ?? s.text }; // keep timing + speaker
  });
  return { translatedSegments: translated, translatedText: translated.map((s) => s.text).join('\n'), model, mock, incomplete, usage: { inputTokens, outputTokens } };
}
