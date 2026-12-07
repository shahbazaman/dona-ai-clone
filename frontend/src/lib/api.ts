/**
 * API client. The short-lived access token lives ONLY in memory (never localStorage/sessionStorage), so an XSS bug
 * cannot steal a long-lived credential. The refresh token is an HttpOnly SameSite=Strict cookie managed by the server.
 */
const BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? '';
let accessToken: string | null = null;
let refreshing: Promise<boolean> | null = null;
let onAuthLost: (() => void) | null = null;

export const setAccessToken = (t: string | null) => { accessToken = t; };
export const getAccessToken = () => accessToken;
export const setAuthLostHandler = (fn: () => void) => { onAuthLost = fn; };

export class ApiError extends Error {
  constructor(public status: number, message: string, public code?: string, public details?: unknown) { super(message); }
}

type Opts = { method?: string; body?: unknown; query?: Record<string, unknown>; retry?: boolean };
const qs = (q?: Opts['query']) => {
  if (!q) return '';
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(q)) if (v !== undefined && v !== null && v !== '') p.set(k, v instanceof Date ? v.toISOString() : String(v));
  const s = p.toString(); return s ? `?${s}` : '';
};

export async function refreshSession(): Promise<boolean> {
  refreshing ??= (async () => {
    try {
      const r = await fetch(`${BASE}/api/auth/refresh`, { method: 'POST', credentials: 'include', headers: { 'X-Requested-With': 'XMLHttpRequest' } });
      if (!r.ok) return false;
      accessToken = (await r.json()).data.accessToken; return true;
    } catch { return false; } finally { setTimeout(() => { refreshing = null; }, 0); }
  })();
  return refreshing;
}

export async function api<T = unknown>(path: string, opts: Opts = {}): Promise<T> {
  const res = await fetch(`${BASE}/api${path}${qs(opts.query)}`, {
    method: opts.method ?? 'GET', credentials: 'include',
    headers: { ...(opts.body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}), 'X-Requested-With': 'XMLHttpRequest' },
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  if (res.status === 401 && !opts.retry && !path.startsWith('/auth/')) {
    if (await refreshSession()) return api<T>(path, { ...opts, retry: true });
    accessToken = null; onAuthLost?.();
  }
  const json = await res.json().catch(() => null);
  if (!res.ok || json?.success === false) {
    const e = json?.error;
    throw new ApiError(res.status, e?.message ?? `Request failed (${res.status})`, e?.code, e?.details);
  }
  return json.data as T;
}

/** Downloads a protected file (reports) with automatic session refresh and mobile/iOS-friendly saving. */
export async function download(path: string, fallbackName: string, retry = false): Promise<void> {
  const res = await fetch(`${BASE}/api${path}`, {
    credentials: 'include',
    headers: { ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}), 'X-Requested-With': 'XMLHttpRequest' },
  });
  if (res.status === 401 && !retry) {
    if (await refreshSession()) return download(path, fallbackName, true);
    accessToken = null; onAuthLost?.();
  }
  if (!res.ok) {
    const json = await res.json().catch(() => null);
    throw new ApiError(res.status, json?.error?.message ?? `Download failed (${res.status})`, json?.error?.code);
  }
  const name = /filename="([^"]+)"/.exec(res.headers.get('content-disposition') ?? '')?.[1] ?? fallbackName;
  const blob = await res.blob();
  const isIos = typeof navigator !== 'undefined' && (/iP(ad|hone|od)/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));
  if (isIos && typeof navigator.share === 'function') {
    try {
      const file = new File([blob], name, { type: blob.type || 'application/octet-stream' });
      if (!navigator.canShare || navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: name });
        return;
      }
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
    }
  }
  const url = URL.createObjectURL(blob);
  if (isIos && typeof window.open === 'function') {
    const win = window.open(url, '_blank', 'noopener');
    if (win) { setTimeout(() => URL.revokeObjectURL(url), 60_000); return; }
  }
  const a = document.createElement('a'); a.href = url; a.download = name; a.rel = 'noopener';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
