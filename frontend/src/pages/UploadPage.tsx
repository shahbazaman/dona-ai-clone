import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { createSHA256 } from 'hash-wasm';
import { CheckCircle2, FileAudio, Upload as UploadIcon, X, RotateCw } from 'lucide-react';
import { toast } from 'sonner';
import { api, ApiError } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Card, CardBody, Field, Input } from '@/components/ui/primitives';
import { cn } from '@/lib/utils';

const EXT = [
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
const BLOCKED_EXT = new Set(['.exe', '.dll', '.bat', '.cmd', '.sh', '.msi', '.js', '.mjs', '.cjs', '.html', '.htm', '.php', '.py']);
const FALLBACK_MIME: Record<string, string> = {
  '.mp3': 'audio/mpeg', '.mpeg': 'audio/mpeg', '.mpg': 'audio/mpeg', '.mpga': 'audio/mpeg', '.mp2': 'audio/mpeg', '.mp1': 'audio/mpeg', '.mpega': 'audio/mpeg',
  '.wav': 'audio/wav', '.wave': 'audio/wav',
  '.m4a': 'audio/mp4', '.m4b': 'audio/mp4', '.m4p': 'audio/mp4', '.m4r': 'audio/mp4', '.mp4': 'audio/mp4',
  '.aac': 'audio/aac', '.adts': 'audio/aac',
  '.ogg': 'audio/ogg', '.oga': 'audio/ogg', '.opus': 'audio/ogg', '.spx': 'audio/ogg',
  '.flac': 'audio/flac',
  '.webm': 'audio/webm', '.weba': 'audio/webm', '.mka': 'audio/webm',
  '.aiff': 'audio/aiff', '.aif': 'audio/aiff', '.aifc': 'audio/aiff',
  '.amr': 'audio/amr', '.awb': 'audio/amr',
  '.3gp': 'audio/3gpp', '.3ga': 'audio/3gpp', '.3gpp': 'audio/3gpp', '.3g2': 'audio/3gpp',
  '.wma': 'audio/x-ms-wma', '.asf': 'audio/x-ms-wma',
  '.caf': 'audio/x-caf', '.au': 'audio/basic', '.snd': 'audio/basic',
  '.ac3': 'audio/ac3',
};
const fileExt = (name: string) => { const i = name.lastIndexOf('.'); return i < 0 ? '' : name.slice(i).toLowerCase(); };
const mimeFor = (file: File) => {
  const t = file.type.trim().toLowerCase();
  if (t.startsWith('audio/') || t.startsWith('video/')) return t;
  return FALLBACK_MIME[fileExt(file.name)] || 'audio/mpeg';
};
const MAX_MB = 500;
type Item = { id: string; file: File; state: 'queued' | 'hashing' | 'uploading' | 'processing' | 'done' | 'error'; pct: number; error?: string; recordingId?: string; abort?: () => void };

async function sha256(file: File, onPct: (n: number) => void): Promise<string> {
  const h = await createSHA256(); const CH = 8 * 1024 * 1024; // streamed: large files never sit fully in memory
  for (let o = 0; o < file.size; o += CH) { h.update(new Uint8Array(await file.slice(o, o + CH).arrayBuffer())); onPct(Math.min(100, Math.round(((o + CH) / file.size) * 100))); }
  return h.digest('hex');
}
const duration = (file: File) => new Promise<number | undefined>((res) => {
  const a = new Audio(); const u = URL.createObjectURL(file);
  a.preload = 'metadata'; a.onloadedmetadata = () => { res(Number.isFinite(a.duration) ? Math.round(a.duration) : undefined); URL.revokeObjectURL(u); }; a.onerror = () => { res(undefined); URL.revokeObjectURL(u); }; a.src = u;
});
function put(url: string, headers: Record<string, string>, file: File, onPct: (n: number) => void, reg: (abort: () => void) => void) {
  return new Promise<void>((resolve, reject) => {
    const x = new XMLHttpRequest(); x.open('PUT', url); Object.entries(headers).forEach(([k, v]) => x.setRequestHeader(k, v));
    x.upload.onprogress = (e) => e.lengthComputable && onPct(Math.round((e.loaded / e.total) * 100));
    x.onload = () => (x.status >= 200 && x.status < 300 ? resolve() : reject(new Error(`Upload failed (${x.status})`)));
    x.onerror = () => reject(new Error('Network error during upload')); x.onabort = () => reject(new Error('Upload cancelled'));
    reg(() => x.abort()); x.send(file);
  });
}

export default function UploadPage() {
  const qc = useQueryClient(); const input = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<Item[]>([]); const [over, setOver] = useState(false); const [consent, setConsent] = useState(false);
  const [meta, setMeta] = useState({ agentName: '', phoneNumber: '', callDate: '' });
  const patch = (id: string, p: Partial<Item>) => setItems((xs) => xs.map((x) => (x.id === id ? { ...x, ...p } : x)));

  const add = (files: FileList | File[]) => {
    const next: Item[] = [];
    for (const file of Array.from(files)) {
      const ext = fileExt(file.name);
      const isAudioMime = file.type.toLowerCase().startsWith('audio/');
      if ((!EXT.includes(ext) && !isAudioMime) || BLOCKED_EXT.has(ext)) { toast.error(`${file.name}: unsupported type`); continue; }
      if (file.size > MAX_MB * 1048576) { toast.error(`${file.name}: larger than ${MAX_MB} MB`); continue; }
      next.push({ id: crypto.randomUUID(), file, state: 'queued', pct: 0 });
    }
    setItems((xs) => [...xs, ...next]);
  };

  const run = async (it: Item) => {
    try {
      patch(it.id, { state: 'hashing', pct: 0, error: undefined });
      const checksum = await sha256(it.file, (pct) => patch(it.id, { pct }));
      const dur = await duration(it.file);
      const init = await api<{ recordingId: string; upload: { url: string; headers: Record<string, string> } }>('/recordings/upload-url', { method: 'POST', body: {
        filename: it.file.name, mimeType: mimeFor(it.file), fileSize: it.file.size, checksum, duration: dur, consentConfirmed: true,
        ...(meta.agentName && { agentName: meta.agentName }), ...(meta.phoneNumber && { phoneNumber: meta.phoneNumber }), ...(meta.callDate && { callDate: new Date(meta.callDate).toISOString() }) } });
      patch(it.id, { state: 'uploading', pct: 0, recordingId: init.recordingId });
      await put(init.upload.url, init.upload.headers, it.file, (pct) => patch(it.id, { pct }), (abort) => patch(it.id, { abort }));
      patch(it.id, { state: 'processing', pct: 100, abort: undefined });
      await api('/recordings/complete-upload', { method: 'POST', body: { recordingId: init.recordingId } });
      patch(it.id, { state: 'done' }); void qc.invalidateQueries({ queryKey: ['calls'] });
    } catch (e) {
      const dup = e instanceof ApiError && e.status === 409;
      patch(it.id, { state: 'error', abort: undefined, error: dup ? 'This recording was already uploaded.' : (e as Error).message });
    }
  };
  const start = async () => { for (const it of items.filter((x) => x.state === 'queued')) await run(it); }; // sequential: gentle on bandwidth and rate limits
  const queued = items.some((x) => x.state === 'queued');

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Card><CardBody className="space-y-5 pt-5">
        <div><h2 className="text-base font-semibold">Upload Recording</h2><p className="text-xs text-muted-foreground">All standard audio formats (MP3, MPEG, WAV, M4A, AAC, OGG, OPUS, FLAC, WebM, AMR, 3GP, AIFF, WMA) · max {MAX_MB} MB per file · long recordings are rejected above the server limit</p></div>
        <div role="button" tabIndex={0} aria-label="Drop audio files here or press Enter to browse" onClick={() => input.current?.click()} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && input.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); add(e.dataTransfer.files); }}
          className={cn('flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors', over ? 'border-primary bg-primary/5' : 'hover:bg-accent/50')}>
          <UploadIcon className="size-8 text-muted-foreground" aria-hidden /><p className="font-medium">Drop audio files here</p><p className="text-xs text-muted-foreground">or click to browse</p>
          <input ref={input} type="file" multiple hidden accept={'audio/*,' + EXT.join(',')} onChange={(e) => { if (e.target.files) add(e.target.files); e.target.value = ''; }} />
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Agent" optional>{(id) => <Input id={id} value={meta.agentName} onChange={(e) => setMeta({ ...meta, agentName: e.target.value })} />}</Field>
          <Field label="Phone number" optional>{(id) => <Input id={id} inputMode="tel" value={meta.phoneNumber} onChange={(e) => setMeta({ ...meta, phoneNumber: e.target.value })} />}</Field>
          <Field label="Call date & time" optional hint="Defaults to now">{(id) => <Input id={id} type="datetime-local" value={meta.callDate} onChange={(e) => setMeta({ ...meta, callDate: e.target.value })} />}</Field>
        </div>
        {items.length > 0 && <ul className="space-y-2">{items.map((it) => (
          <li key={it.id} className="rounded-lg border p-3 text-sm"><div className="flex items-center gap-3"><FileAudio className="size-5 shrink-0 text-primary" aria-hidden />
            <div className="min-w-0 flex-1"><p className="truncate font-medium">{it.file.name}</p><p className="text-xs text-muted-foreground">{(it.file.size / 1048576).toFixed(1)} MB · {it.state === 'hashing' ? `checking for duplicates ${it.pct}%` : it.state === 'uploading' ? `uploading ${it.pct}%` : it.state === 'processing' ? 'finishing…' : it.state === 'done' ? 'queued for analysis' : it.state === 'error' ? '' : 'ready'}</p>
              {(it.state === 'hashing' || it.state === 'uploading') && <div className="mt-1 h-1.5 rounded-full bg-muted" role="progressbar" aria-valuenow={it.pct} aria-valuemin={0} aria-valuemax={100}><div className="h-1.5 rounded-full bg-primary transition-all" style={{ width: `${it.pct}%` }} /></div>}
              {it.error && <p role="alert" className="text-xs text-destructive">{it.error}</p>}</div>
            {it.state === 'done' && <><CheckCircle2 className="size-5 text-emerald-500" aria-label="Uploaded" />{it.recordingId && <Link className="text-xs text-primary hover:underline" to={`/calls/${it.recordingId}`}>Open</Link>}</>}
            {it.state === 'error' && it.error !== 'This recording was already uploaded.' && <Button size="sm" variant="outline" onClick={() => void run(it)}><RotateCw className="size-3.5" />Retry</Button>}
            {(it.abort || it.state === 'queued' || it.state === 'error') && <Button size="icon" variant="ghost" aria-label={it.abort ? 'Cancel upload' : 'Remove'} onClick={() => { it.abort?.(); setItems((xs) => xs.filter((x) => x.id !== it.id)); }}><X className="size-4" /></Button>}
          </div></li>))}</ul>}
        <label className="flex items-start gap-2 text-xs"><input type="checkbox" className="mt-0.5" checked={consent} onChange={(e) => setConsent(e.target.checked)} /><span>I confirm I am authorized to upload and process these recordings, and that everyone recorded has been informed as required by law.</span></label>
        <Button className="w-full" disabled={!queued || !consent} onClick={() => void start()}>Upload Recording</Button>
      </CardBody></Card>
    </div>
  );
}
