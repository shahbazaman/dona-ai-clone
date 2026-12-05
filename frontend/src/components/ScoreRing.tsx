import { scoreColor } from '@/lib/utils';

export function ScoreRing({ value, label, size = 56 }: { value?: number | null; label?: string; size?: number }) {
  const r = (size - 8) / 2, c = 2 * Math.PI * r, pct = Math.max(0, Math.min(100, value ?? 0));
  return (
    <div className="flex flex-col items-center gap-1.5" role="img" aria-label={`${label ?? 'Score'}: ${value ?? 'not available'}`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--muted)" strokeWidth="4" />
        {value != null && <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={scoreColor(value)} strokeWidth="4" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)} transform={`rotate(-90 ${size / 2} ${size / 2})`} />}
        <text x="50%" y="50%" dominantBaseline="central" textAnchor="middle" fontSize={size / 3.2} fontWeight="600" fill="currentColor">{value ?? '—'}</text>
      </svg>
      {label && <span className="text-center text-[11px] leading-tight text-muted-foreground">{label}</span>}
    </div>
  );
}
