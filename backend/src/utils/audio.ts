/** Magic-byte sniffing for supported audio containers. Never trust extension or client MIME alone. */
export type AudioKind = 'mp3' | 'wav' | 'm4a' | 'ogg' | 'aac' | 'flac' | 'webm';

export const MIME_BY_KIND: Record<AudioKind, string> = {
  mp3: 'audio/mpeg', wav: 'audio/wav', m4a: 'audio/mp4', ogg: 'audio/ogg',
  aac: 'audio/aac', flac: 'audio/flac', webm: 'audio/webm',
};
export const ALLOWED_EXT = ['.mp3', '.wav', '.m4a', '.ogg', '.aac', '.flac', '.webm', '.mp4'];

export function sniffAudio(head: Buffer): AudioKind | null {
  if (head.length < 12) return null;
  const ascii = (s: number, e: number) => head.subarray(s, e).toString('latin1');
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WAVE') return 'wav';
  if (ascii(0, 4) === 'OggS') return 'ogg';
  if (ascii(0, 4) === 'fLaC') return 'flac';
  if (ascii(4, 8) === 'ftyp') return 'm4a';
  if (head[0] === 0x1a && head[1] === 0x45 && head[2] === 0xdf && head[3] === 0xa3) return 'webm';
  if (ascii(0, 3) === 'ID3') return 'mp3';
  if (head[0] === 0xff && (head[1] & 0xe0) === 0xe0) return (head[1] & 0x06) === 0 ? 'aac' : 'mp3';
  return null;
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
