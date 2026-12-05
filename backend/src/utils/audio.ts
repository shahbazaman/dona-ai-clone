import { parseBuffer } from 'music-metadata';

/** Magic-byte sniffing for supported audio containers. Never trust extension or client MIME alone. */
export type AudioKind =
  | 'mp3' | 'mpeg' | 'wav' | 'm4a' | 'ogg' | 'aac' | 'flac' | 'webm'
  | 'aiff' | 'amr' | '3gp' | 'wma' | 'caf' | 'au' | 'ac3' | 'wv' | 'ape';

export const MIME_BY_KIND: Record<AudioKind, string> = {
  mp3: 'audio/mpeg',
  mpeg: 'audio/mpeg',
  wav: 'audio/wav',
  m4a: 'audio/mp4',
  ogg: 'audio/ogg',
  aac: 'audio/aac',
  flac: 'audio/flac',
  webm: 'audio/webm',
  aiff: 'audio/aiff',
  amr: 'audio/amr',
  '3gp': 'audio/3gpp',
  wma: 'audio/x-ms-wma',
  caf: 'audio/x-caf',
  au: 'audio/basic',
  ac3: 'audio/ac3',
  wv: 'audio/wavpack',
  ape: 'audio/ape',
};

export const ALLOWED_EXT = [
  '.mp3', '.mpeg', '.mpg', '.mpga', '.mp2', '.mp1', '.mpega',
  '.wav', '.wave',
  '.m4a', '.m4b', '.m4p', '.m4r', '.mp4',
  '.aac', '.adts',
  '.ogg', '.oga', '.opus', '.spx',
  '.flac',
  '.webm', '.weba', '.mka',
  '.aiff', '.aif', '.aifc',
  '.amr', '.awb',
  '.3gp', '.3ga', '.3gpp', '.3g2',
  '.wma', '.asf',
  '.caf', '.au', '.snd',
  '.ac3', '.eac3', '.dts',
  '.wv', '.ape', '.mpc', '.alac', '.tta', '.ra', '.rm', '.gsm', '.dss',
];

const CONTAINER_MIMES = new Set([
  'video/mp4', 'video/mpeg', 'video/webm', 'video/3gpp', 'video/3gpp2',
  'video/ogg', 'application/ogg', 'application/mp4', 'application/octet-stream',
]);

export function isAllowedClientMime(mimeType: string, ext: string): boolean {
  const m = mimeType.trim().toLowerCase();
  if (m.startsWith('audio/')) return true;
  return ALLOWED_EXT.includes(ext) && CONTAINER_MIMES.has(m);
}

export function sniffAudio(head: Buffer): AudioKind | null {
  if (head.length < 12) return null;
  const ascii = (s: number, e: number) => head.subarray(s, e).toString('latin1');
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WAVE') return 'wav';
  if (ascii(0, 4) === 'FORM' && (ascii(8, 12) === 'AIFF' || ascii(8, 12) === 'AIFC')) return 'aiff';
  if (ascii(0, 4) === 'OggS') return 'ogg';
  if (ascii(0, 4) === 'fLaC') return 'flac';
  if (ascii(4, 8) === 'ftyp') return ascii(8, 10).toLowerCase() === '3g' ? '3gp' : 'm4a';
  if (head[0] === 0x1a && head[1] === 0x45 && head[2] === 0xdf && head[3] === 0xa3) return 'webm';
  if (ascii(0, 5) === '#!AMR') return 'amr';
  if (ascii(0, 4) === 'caff') return 'caf';
  if (ascii(0, 4) === '.snd') return 'au';
  if (ascii(0, 4) === 'wvpk') return 'wv';
  if (ascii(0, 4) === 'MAC ') return 'ape';
  if (head[0] === 0x30 && head[1] === 0x26 && head[2] === 0xb2 && head[3] === 0x75 && head[4] === 0x8e && head[5] === 0x66 && head[6] === 0xcf && head[7] === 0x11) return 'wma';
  if (head[0] === 0x00 && head[1] === 0x00 && head[2] === 0x01 && (head[3] === 0xba || head[3] === 0xb3)) return 'mpeg';
  if (head[0] === 0x0b && head[1] === 0x77) return 'ac3';

  // Skip leading null padding before ID3 tags or MPEG/ADTS sync frames.
  let i = 0;
  while (i < head.length - 4 && head[i] === 0x00) i++;
  if (ascii(i, i + 3) === 'ID3') return 'mp3';
  if (head[i] === 0xff && (head[i + 1] & 0xe0) === 0xe0 && (head[i + 1] & 0xfe) !== 0xfe) {
    return (head[i + 1] & 0x06) === 0 ? 'aac' : 'mp3';
  }
  return null;
}

function mapMetadataFormat(container?: string, codec?: string): AudioKind | null {
  const c = `${container ?? ''} ${codec ?? ''}`.toLowerCase();
  if (!c.trim()) return null;
  if (c.includes('wave') || c.includes('wav') || c.includes('pcm')) return 'wav';
  if (c.includes('aiff')) return 'aiff';
  if (c.includes('flac')) return 'flac';
  if (c.includes('ogg') || c.includes('opus') || c.includes('vorbis') || c.includes('speex')) return 'ogg';
  if (c.includes('webm') || c.includes('matroska')) return 'webm';
  if (c.includes('3gp')) return '3gp';
  if (c.includes('mpeg-4') || c.includes('mp4') || c.includes('alac')) return 'm4a';
  if (c.includes('adts') || c.includes('aac')) return 'aac';
  if (c.includes('amr')) return 'amr';
  if (c.includes('asf') || c.includes('wma')) return 'wma';
  if (c.includes('caf')) return 'caf';
  if (c.includes('wavpack')) return 'wv';
  if (c.includes('ape')) return 'ape';
  if (c.includes('ac3')) return 'ac3';
  if (c.includes('mpeg') || c.includes('mp3') || c.includes('mp2')) return 'mpeg';
  return 'mpeg';
}

export async function detectAudioKind(sample: Buffer, mimeHint?: string): Promise<AudioKind | null> {
  const fast = sniffAudio(sample);
  if (fast) return fast;
  if (sample.length < 12) return null;
  try {
    const meta = await parseBuffer(sample, mimeHint ? { mimeType: mimeHint } : undefined);
    return mapMetadataFormat(meta.format.container, meta.format.codec);
  } catch {
    return null;
  }
}

/** Keeps only a safe base name for display; storage keys are always server generated. */
export function safeDisplayName(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? 'recording';
  const cleaned = base.replace(/[^\w.\- ()]/g, '_').slice(0, 120);
  return cleaned || 'recording';
}
export function extOf(name: string): string {
  const i = name.lastIndexOf('.');
  return i < 0 ? '' : name.slice(i).toLowerCase();
}
