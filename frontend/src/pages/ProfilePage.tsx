import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { useApiMutation } from '@/hooks/useApiMutation';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { fmtDate } from '@/lib/utils';
import { Badge, Card, CardBody, CardHeader, CardTitle, ErrorNote, Field, Input, StatusBadge } from '@/components/ui/primitives';

export default function ProfilePage() {
  const { me, reload, can, logout } = useAuth();
  const [f, setF] = useState({ name: me?.user.name ?? '', phone: me?.user.phone ?? '' }); const [pw, setPw] = useState({ currentPassword: '', newPassword: '' });
  const keys = useQuery({ queryKey: ['apikeys'], queryFn: () => api<{ id: string; name: string; key: string; status: string }[]>('/api-keys') });
  const devices = useQuery({ queryKey: ['devices'], queryFn: () => api<{ _id: string; deviceName: string; lastSyncAt?: string; revokedAt?: string; syncEnabled: boolean; createdAt: string }[]>('/devices') });
  const revokeDev = useApiMutation<string>({ path: (id) => `/devices/${id}`, method: 'DELETE', invalidate: ['devices'], success: 'Device disconnected' });
  const [kn, setKn] = useState(''); const [open, setOpen] = useState(false); const [made, setMade] = useState<string | null>(null);
  const save = useApiMutation<typeof f>({ path: '/auth/profile', method: 'PATCH', success: 'Profile saved', body: (v) => ({ name: v.name, ...(v.phone && { phone: v.phone }) }), onSuccess: () => void reload() });
  const chg = useApiMutation<typeof pw>({ path: '/auth/change-password', success: 'Password changed. Please sign in again.', onSuccess: () => void logout() });
  const mk = useApiMutation<string, { apiKey: string }>({ path: '/api-keys', invalidate: ['apikeys'], body: (name) => ({ name }), onSuccess: (d) => { setMade(d.apiKey); setOpen(false); setKn(''); } });
  const rv = useApiMutation<string>({ path: (id) => `/api-keys/${id}`, method: 'DELETE', invalidate: ['apikeys'], success: 'Key revoked' });
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Card><CardHeader><CardTitle>Personal details</CardTitle></CardHeader><CardBody className="grid gap-3 sm:grid-cols-2">
        <Field label="Full name">{(i) => <Input id={i} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />}</Field><Field label="Email">{(i) => <Input id={i} value={me?.user.email} disabled />}</Field>
        <Field label="Phone" optional>{(i) => <Input id={i} inputMode="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />}</Field>
        <div className="flex items-end"><Button loading={save.isPending} onClick={() => save.mutate(f)}>Save</Button></div></CardBody></Card>
      <Card><CardHeader><CardTitle>Change password</CardTitle></CardHeader><CardBody className="grid gap-3 sm:grid-cols-2">
        <Field label="Current password">{(i) => <Input id={i} type="password" autoComplete="current-password" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} />}</Field>
        <Field label="New password" hint="At least 10 characters">{(i) => <Input id={i} type="password" autoComplete="new-password" value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} />}</Field>
        <div className="sm:col-span-2"><Button loading={chg.isPending} disabled={pw.newPassword.length < 10 || !pw.currentPassword} onClick={() => chg.mutate(pw)}>Change password</Button><p className="mt-1 text-xs text-muted-foreground">You will be signed out on all devices.</p></div></CardBody></Card>
      <Card><CardHeader className="justify-between"><CardTitle>API Keys</CardTitle>{can('manage_api_keys') && <Button size="sm" onClick={() => setOpen(true)}><Plus className="size-4" />New Key</Button>}</CardHeader><CardBody>
        <ErrorNote error={keys.error} />{!keys.data?.length ? <p className="text-sm text-muted-foreground">No API keys.</p> : <ul className="space-y-2">{keys.data.map((k) => <li key={k.id} className="flex items-center gap-3 rounded-md border p-3 text-sm"><span className="font-medium">{k.name}</span><code className="font-mono text-xs text-muted-foreground">{k.key}</code><span className="ml-auto"><StatusBadge status={k.status} /></span>{k.status === 'active' && <Button size="icon" variant="ghost" aria-label={`Revoke ${k.name}`} onClick={() => rv.mutate(k.id)}><Trash2 className="size-4" /></Button>}</li>)}</ul>}</CardBody></Card>
      <Card><CardHeader><CardTitle>Android devices</CardTitle></CardHeader><CardBody>
        <ErrorNote error={devices.error} />{!devices.data?.length ? <p className="text-sm text-muted-foreground">No devices registered. Sign in from the Android app to add one.</p> : <ul className="space-y-2">{devices.data.map((d) => <li key={d._id} className="flex items-center gap-3 rounded-md border p-3 text-sm"><span className="font-medium">{d.deviceName}</span><span className="text-xs text-muted-foreground">{d.lastSyncAt ? `last sync ${fmtDate(d.lastSyncAt)}` : 'never synced'}</span><span className="ml-auto">{d.revokedAt ? <StatusBadge status="revoked" /> : <StatusBadge status="active" />}</span>{!d.revokedAt && <Button size="icon" variant="ghost" aria-label={`Disconnect ${d.deviceName}`} onClick={() => confirm(`Disconnect ${d.deviceName}? It will stop syncing immediately.`) && revokeDev.mutate(d._id)}><Trash2 className="size-4" /></Button>}</li>)}</ul>}</CardBody></Card>
      <Modal open={open} onClose={() => setOpen(false)} title="New API key" footer={<><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button loading={mk.isPending} disabled={!kn.trim()} onClick={() => mk.mutate(kn)}>Create</Button></>}><Field label="Name">{(i) => <Input id={i} value={kn} onChange={(e) => setKn(e.target.value)} />}</Field></Modal>
      <Modal open={!!made} onClose={() => setMade(null)} title="Copy your key now" footer={<Button onClick={() => setMade(null)}>Done</Button>}><p className="text-sm">Shown only once.</p><code className="block break-all rounded bg-muted p-2 font-mono text-xs">{made}</code><Badge tone="warning">Treat it like a password</Badge></Modal>
    </div>
  );
}
