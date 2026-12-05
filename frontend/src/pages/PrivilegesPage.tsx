import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useApiMutation } from '@/hooks/useApiMutation';
import { Button } from '@/components/ui/button';
import { Badge, Card, CardBody, CardHeader, CardTitle, EmptyState, ErrorNote, PageLoader, Table, Td, Th } from '@/components/ui/primitives';
import type { U } from './UsersPage';

interface Data { catalog: { key: string; group: string; label: string; description: string }[]; users: U[] }
export default function PrivilegesPage() {
  const { id } = useParams();
  const { data, isLoading, error } = useQuery({ queryKey: ['privileges'], queryFn: () => api<Data>('/privileges') });
  const [sel, setSel] = useState<string[]>([]); const user = data?.users.find((u) => u.id === id);
  useEffect(() => { if (user) setSel(user.privileges); }, [user]);
  const save = useApiMutation<string[]>({ path: `/users/${id}/privileges`, method: 'PUT', invalidate: ['privileges', 'users'], success: 'Privileges saved', body: (p) => ({ privileges: p }) });
  if (isLoading || !data) return <PageLoader />;
  if (!id) return (
    <div className="mx-auto max-w-4xl space-y-4"><ErrorNote error={error} /><Card>{!data.users.length ? <EmptyState title="No users" /> : <Table><thead><tr><Th>User</Th><Th>Role</Th><Th>Privileges</Th><Th>Actions</Th></tr></thead><tbody>
      {data.users.map((u) => <tr key={u.id}><Td className="font-medium">{u.name}<p className="text-xs font-normal text-muted-foreground">{u.email}</p></Td><Td><Badge tone={u.role === 'admin' ? 'primary' : 'neutral'} className="capitalize">{u.role}</Badge></Td><Td className="text-xs text-muted-foreground">{u.role === 'admin' ? 'All (administrator)' : `${u.privileges.length} of ${data.catalog.length}`}</Td><Td><Link className="text-primary hover:underline" to={`/admin/privileges/${u.id}`}>Edit</Link></Td></tr>)}</tbody></Table>}</Card></div>
  );
  if (!user) return <EmptyState title="User not found" />;
  const groups = [...new Set(data.catalog.map((c) => c.group))];
  const toggle = (k: string) => setSel((s) => (s.includes(k) ? s.filter((x) => x !== k) : [...s, k]));
  return (
    <div className="mx-auto max-w-2xl space-y-4"><div className="flex items-center gap-2"><Link className="text-xs text-primary hover:underline" to="/admin/privileges">← All users</Link><h2 className="text-lg font-semibold">{user.name}</h2></div>
      {user.role === 'admin' && <p className="rounded-md border bg-card px-3 py-2 text-xs text-muted-foreground">Administrators always have every privilege. These checkboxes apply if the role changes.</p>}
      <div className="flex gap-2"><Button variant="outline" size="sm" onClick={() => setSel(data.catalog.map((c) => c.key))}>Grant All</Button><Button variant="outline" size="sm" onClick={() => setSel([])}>Revoke All</Button></div>
      {groups.map((g) => <Card key={g}><CardHeader><CardTitle>{g}</CardTitle></CardHeader><CardBody className="space-y-3">{data.catalog.filter((c) => c.group === g).map((c) => <label key={c.key} className="flex items-start gap-3 text-sm"><input type="checkbox" className="mt-1" checked={sel.includes(c.key)} onChange={() => toggle(c.key)} /><span><b>{c.label}</b><br /><span className="text-xs text-muted-foreground">{c.description}</span></span></label>)}</CardBody></Card>)}
      <Button loading={save.isPending} onClick={() => save.mutate(sel)}>Save privileges</Button></div>
  );
}
