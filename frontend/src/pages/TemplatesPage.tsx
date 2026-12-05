import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Markdown from 'react-markdown';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { useApiMutation } from '@/hooks/useApiMutation';
import { Button } from '@/components/ui/button';
import { Badge, Card, EmptyState, ErrorNote, Field, Input, PageLoader, StatusBadge, Table, Td, Textarea, Th } from '@/components/ui/primitives';
import { cn } from '@/lib/utils';

interface Tpl { _id: string; name: string; description: string; instructions: string; isDefault: boolean; status: 'active' | 'inactive' }
interface Draft { _id?: string; name: string; description: string; instructions: string; isDefault: boolean; status: 'active' | 'inactive' }
const blank: Draft = { name: '', description: '', instructions: '', isDefault: false, status: 'active' };

export default function TemplatesPage() {
  const { can } = useAuth(); const manage = can('manage_templates');
  const { data, isLoading, error } = useQuery({ queryKey: ['templates'], queryFn: () => api<Tpl[]>('/templates') });
  const [edit, setEdit] = useState<Draft | null>(null); const [mode, setMode] = useState<'edit' | 'split' | 'preview'>('split');
  const save = useApiMutation<Draft>({
    path: (t) => (t._id ? `/templates/${t._id}` : '/templates'), method: (t) => (t._id ? 'PUT' : 'POST'),
    body: ({ _id: _ignored, ...rest }) => rest, invalidate: ['templates'], success: 'Template saved', onSuccess: () => setEdit(null),
  });
  const del = useApiMutation<string>({ path: (id) => `/templates/${id}`, method: 'DELETE', invalidate: ['templates'], success: 'Template deleted' });
  const samples = useApiMutation({ path: '/templates/samples', invalidate: ['templates'], success: 'Sample templates added' });
  if (isLoading) return <PageLoader />;
  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <div className="flex items-center gap-2"><span className="text-sm text-muted-foreground">{data?.length ?? 0} templates</span>
        {manage && <div className="ml-auto flex gap-2"><Button variant="outline" loading={samples.isPending} onClick={() => samples.mutate()}>Load Samples</Button><Button onClick={() => setEdit({ ...blank })}><Plus className="size-4" />New Template</Button></div>}</div>
      <ErrorNote error={error} />
      {edit && (
        <Card className="space-y-4 p-5">
          <div className="grid gap-3 sm:grid-cols-2"><Field label="Name">{(id) => <Input id={id} value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />}</Field>
            <Field label="Description">{(id) => <Input id={id} value={edit.description} onChange={(e) => setEdit({ ...edit, description: e.target.value })} />}</Field></div>
          <div className="flex items-center gap-4 text-xs"><label className="flex items-center gap-1.5"><input type="checkbox" checked={edit.isDefault} onChange={(e) => setEdit({ ...edit, isDefault: e.target.checked })} />Default for the organization</label>
            <label className="flex items-center gap-1.5"><input type="checkbox" checked={edit.status === 'active'} onChange={(e) => setEdit({ ...edit, status: e.target.checked ? 'active' : 'inactive' })} />Active</label>
            <div className="ml-auto inline-flex rounded-md border">{(['edit', 'split', 'preview'] as const).map((m) => <button key={m} aria-pressed={mode === m} onClick={() => setMode(m)} className={cn('px-3 py-1 capitalize cursor-pointer', mode === m && 'bg-primary text-primary-foreground')}>{m}</button>)}</div></div>
          <div><p className="text-xs font-medium">Enhancement Instructions <span className="font-normal text-muted-foreground">Added on top of the system base. Leave empty to use base only.</span></p>
            <div className={cn('mt-1 grid gap-3', mode === 'split' && 'md:grid-cols-2')}>
              {mode !== 'preview' && <div><Textarea aria-label="Enhancement instructions" className="min-h-64" maxLength={20000} value={edit.instructions} onChange={(e) => setEdit({ ...edit, instructions: e.target.value })} /><p className="mt-1 text-right text-[11px] text-muted-foreground">{edit.instructions.length} chars</p></div>}
              {mode !== 'edit' && <div className="prose prose-sm max-h-80 min-h-40 overflow-y-auto rounded-md border p-3 text-sm [&_h1]:text-base [&_h1]:font-semibold [&_h2]:font-semibold [&_ul]:list-disc [&_ul]:pl-5">{edit.instructions ? <Markdown>{edit.instructions}</Markdown> : <p className="text-muted-foreground">Nothing to preview yet…</p>}</div>}</div></div>
          <div className="flex justify-end gap-2"><Button variant="outline" onClick={() => setEdit(null)}>Cancel</Button>
            <Button loading={save.isPending} disabled={!edit.name.trim()} onClick={() => save.mutate(edit)}>{edit._id ? 'Update' : 'Create'}</Button></div>
        </Card>
      )}
      <Card>{!data?.length ? <EmptyState title="No templates yet" hint="Templates add organization-specific guidance to the AI analysis prompts." /> : (
        <Table><thead><tr><Th>Name</Th><Th>Description</Th><Th>Default</Th><Th>Status</Th>{manage && <Th>Actions</Th>}</tr></thead><tbody>
          {data.map((t) => <tr key={t._id}><Td className="font-medium">{t.name}</Td><Td className="max-w-md text-muted-foreground">{t.description}</Td><Td>{t.isDefault ? <Badge tone="primary">Default</Badge> : '—'}</Td><Td><StatusBadge status={t.status} /></Td>
            {manage && <Td><div className="flex gap-1"><Button size="icon" variant="ghost" aria-label={`Edit ${t.name}`} onClick={() => setEdit({ ...t })}><Pencil className="size-4" /></Button><Button size="icon" variant="ghost" aria-label={`Delete ${t.name}`} onClick={() => confirm(`Delete "${t.name}"?`) && del.mutate(t._id)}><Trash2 className="size-4" /></Button></div></Td>}</tr>)}</tbody></Table>)}</Card>
    </div>
  );
}
