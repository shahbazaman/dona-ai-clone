import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api, refreshSession, setAccessToken, setAuthLostHandler } from '@/lib/api';

export interface Me {
  user: { id: string; name: string; email: string; phone?: string; role: 'admin' | 'member'; privileges: string[]; agentName?: string; mustChangePassword?: boolean };
  organization: { id: string; name?: string; slug?: string; plan?: string; trialDaysLeft: number | null };
  appName: string;
}
interface Ctx {
  me: Me | null; loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (b: { organizationName: string; name: string; email: string; password: string }) => Promise<void>;
  logout: () => Promise<void>; reload: () => Promise<void>;
  can: (privilege: string) => boolean;
}
const AuthCtx = createContext<Ctx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);
  const qc = useQueryClient();

  const apply = useCallback((d: Me & { accessToken: string }) => { setAccessToken(d.accessToken); setMe({ user: d.user, organization: d.organization, appName: d.appName }); }, []);
  useEffect(() => {
    setAuthLostHandler(() => { setMe(null); qc.clear(); });
    (async () => {
      if (await refreshSession()) { try { setMe(await api<Me>('/auth/me')); } catch { setMe(null); } }
      setLoading(false);
    })();
  }, [qc]);

  const value = useMemo<Ctx>(() => ({
    me, loading,
    login: async (email, password) => apply(await api('/auth/login', { method: 'POST', body: { email, password } })),
    register: async (b) => apply(await api('/auth/register', { method: 'POST', body: { ...b, acceptTerms: true } })),
    logout: async () => { try { await api('/auth/logout', { method: 'POST' }); } finally { setAccessToken(null); setMe(null); qc.clear(); } },
    reload: async () => setMe(await api<Me>('/auth/me')),
    can: (p) => !!me && (me.user.role === 'admin' || me.user.privileges.includes(p)),
  }), [me, loading, apply, qc]);
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}
export const useAuth = () => { const c = useContext(AuthCtx); if (!c) throw new Error('useAuth outside provider'); return c; };
