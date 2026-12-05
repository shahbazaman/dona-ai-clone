import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import { api } from '@/lib/api';
import { useApiMutation } from '@/hooks/useApiMutation';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { Card, EmptyState, ErrorNote, Field, Input, PageLoader, Select, StatusBadge, Table, Td, Th } from '@/components/ui/primitives';

interface G { _id: string; name: string; description: string; status: string; members: number; templateId?: { _id: string; name: string } | null }
export default function UserGroupsPage() {
  const { data, isLoading, error } = useQuery({ queryKey: ['groups'], queryFn: () => api<G[]>('/user-groups') });
  const tpls = useQuery({ queryKey: ['templates'], queryFn: () => api<{ _id: string; name: string }[]>('/templates') });
  const [open, setOpen] = useState(false); const [f, setF] = useState({ name: '', description: '', templateId: '' });
  const create = useApiMutation<typeof f>({ path: '/user-groups', invalidate: ['groups'], success: 'Group created', body: (v) => ({ name: v.name, description: v.description, templateId: v.templateId || null }), onSuccess: () => { setOpen(false); setF({ name: '', description: '', templateId: '' }); } });
  const del = useApiMutation<string>({ path: (id) => `/user-groups/${id}`, method: 'DELETE', invalidate: ['groups'], success: 'Group deleted' });
  if (isLoading || !data) return <PageLoader />;
  return (
    <div className="mx-auto max-w-5xl space-y-4"><ErrorNote error={error} /><div className="flex items-center"><span className="text-sm text-muted-foreground">{data.length} groups</span><Button className="ml-auto" onClick={() => setOpen(true)}><Plus className="size-4" />New Group</Button></div>
      <Card>{!data.length ? <EmptyState title="No groups yet" hint="Groups let you apply a prompt template to a set of users." /> : <Table><thead><tr><Th>Name</Th><Th>Description</Th><Th>Template</Th><Th>Members</Th><Th>Status</Th><Th>Actions</Th></tr></thead><tbody>
        {data.map((g) => <tr key={g._id}><Td className="font-medium">{g.name}</Td><Td className="text-muted-foreground">{g.description || '—'}</Td><Td>{g.templateId?.name ?? 'System default'}</Td><Td>{g.members}</Td><Td><StatusBadge status={g.status} /></Td>
          <Td><Button size="icon" variant="ghost" aria-label={`Delete ${g.name}`} onClick={() => confirm(`Delete group "${g.name}"?`) && del.mutate(g._id)}><Trash2 className="size-4" /></Button></Td></tr>)}</tbody></Table>}</Card>
      <Modal open={open} onClose={() => setOpen(false)} title="New Group" footer={<><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button loading={create.isPending} disabled={!f.name.trim()} onClick={() => create.mutate(f)}>Create</Button></>}>
        <Field label="Name">{(i) => <Input id={i} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />}</Field>
        <Field label="Description" optional>{(i) => <Input id={i} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />}</Field>
        <Field label="Prompt Template">{(i) => <Select id={i} value={f.templateId} onChange={(e) => setF({ ...f, templateId: e.target.value })}><option value="">System Default</option>{tpls.data?.map((t) => <option key={t._id} value={t._id}>{t.name}</option>)}</Select>}</Field></Modal>
    </div>
  );
}
