import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
export const cn = (...i: ClassValue[]) => twMerge(clsx(i));

export const fmtDuration = (s?: number | null) => (s == null ? '—' : `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`);
export const fmtTalk = (s?: number | null) => { const t = Math.round((s ?? 0) / 60); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
export const fmtDate = (d?: string | Date | null) => {
  if (!d) return '—'; const x = new Date(d);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${x.getFullYear()}/${p(x.getMonth() + 1)}/${p(x.getDate())} ${p(x.getHours())}:${p(x.getMinutes())}`;
};
export const scoreColor = (n?: number | null) => (n == null ? 'var(--muted-foreground)' : n >= 80 ? '#10b981' : n >= 50 ? '#f59e0b' : '#ee343b');
