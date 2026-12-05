import { useEffect, useRef, useState } from 'react';
import WaveSurfer from 'wavesurfer.js';
import { Pause, Play, Volume2 } from 'lucide-react';
import { api } from '@/lib/api';
import { fmtDuration } from '@/lib/utils';
import { Button } from './ui/button';
import { Select, Spinner } from './ui/primitives';

/** Fetches a short-lived signed URL (ownership checked on the server) and renders a waveform player. */
export function AudioPlayer({ recordingId, onTime }: { recordingId: string; onTime?: (t: number) => void }) {
  const box = useRef<HTMLDivElement>(null); const ws = useRef<WaveSurfer | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading'); const [err, setErr] = useState('');
  const [playing, setPlaying] = useState(false); const [t, setT] = useState(0); const [dur, setDur] = useState(0); const [speed, setSpeed] = useState(1); const [vol, setVol] = useState(1);
  useEffect(() => {
    let dead = false;
    (async () => {
      try {
        const { url } = await api<{ url: string }>(`/recordings/${recordingId}/audio-url`);
        if (dead || !box.current) return;
        const s = WaveSurfer.create({ container: box.current, url, height: 40, waveColor: '#9a74ee66', progressColor: '#7c49e3', cursorWidth: 1, barWidth: 2, barGap: 1, barRadius: 2 });
        ws.current = s;
        s.on('ready', () => { setDur(s.getDuration()); setState('ready'); });
        s.on('timeupdate', (x) => { setT(x); onTime?.(x); });
        s.on('play', () => setPlaying(true)); s.on('pause', () => setPlaying(false)); s.on('finish', () => setPlaying(false));
        s.on('error', () => { setErr('Audio could not be loaded.'); setState('error'); });
      } catch (e) { setErr((e as Error).message); setState('error'); }
    })();
    return () => { dead = true; ws.current?.destroy(); ws.current = null; };
  }, [recordingId]); // eslint-disable-line react-hooks/exhaustive-deps
  if (state === 'error') return <p className="text-xs text-muted-foreground">{err || 'No audio available for this call.'}</p>;
  return (
    <div className="space-y-2">
      <div ref={box} aria-label="Audio waveform" />
      {state === 'loading' && <Spinner />}
      <div className="flex items-center gap-3">
        <Button size="icon" aria-label={playing ? 'Pause' : 'Play'} disabled={state !== 'ready'} onClick={() => ws.current?.playPause()}>{playing ? <Pause className="size-4" /> : <Play className="size-4" />}</Button>
        <span className="font-mono text-xs text-muted-foreground">{fmtDuration(t)} / {fmtDuration(dur)}</span>
        <Select aria-label="Playback speed" className="ml-auto h-8 w-20 text-xs" value={speed} onChange={(e) => { const v = Number(e.target.value); setSpeed(v); ws.current?.setPlaybackRate(v); }}>{[0.75, 1, 1.25, 1.5, 2].map((v) => <option key={v} value={v}>{v}x</option>)}</Select>
        <Volume2 className="size-4 text-muted-foreground" aria-hidden /><input aria-label="Volume" type="range" min={0} max={1} step={0.05} value={vol} className="w-20" onChange={(e) => { const v = Number(e.target.value); setVol(v); ws.current?.setVolume(v); }} />
      </div>
    </div>
  );
}
