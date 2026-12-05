import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Copy, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import { fmtDate } from '@/lib/utils';
import { useApiMutation } from '@/hooks/useApiMutation';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { Card, CardBody, EmptyState, ErrorNote, Field, Input, PageLoader, StatusBadge, Table, Td, Th } from '@/components/ui/primitives';

interface D { endpoint: string; items: { id: string; name: string; clientId: string; description: string; header: string; mapping: string; status: string; createdAt: string }[] }
const copy = (t: string) => { void navigator.clipboard.writeText(t); toast.success('Copied'); };

export default function IntegrationPage() {
  const { data, isLoading, error } = useQuery({ queryKey: ['integrations'], queryFn: () => api<D>('/integrations') });
  const [open, setOpen] = useState(false); const [f, setF] = useState({ name: '', clientId: '', description: '' }); const [key, setKey] = useState<{ apiKey: string; headerName: string } | null>(null);
  const create = useApiMutation<typeof f, { apiKey: string; headerName: string }>({ path: '/integrations', invalidate: ['integrations'], body: (v) => ({ name: v.name, description: v.description, ...(v.clientId && { clientId: v.clientId }) }), onSuccess: (d) => { setKey(d); setOpen(false); setF({ name: '', clientId: '', description: '' }); } });
  const revoke = useApiMutation<string>({ path: (id) => `/integrations/${id}`, method: 'DELETE', invalidate: ['integrations'], success: 'Integration revoked' });
  if (isLoading || !data) return <PageLoader />;
  const curl = `curl -X POST '${data.endpoint}' \\\n  -H 'Content-Type: application/json' \\\n  -H 'x-api-key: YOUR_KEY' \\\n  -d '{"agent":"Sam","phone":"+911234567890","direction":"in","duration":120,"transcript":"Customer: ... Agent: ..."}'`;
  return (
    <div className="mx-auto max-w-5xl space-y-4"><ErrorNote error={error} />
      <div className="flex items-center gap-2"><span className="text-sm text-muted-foreground">{data.items.length} integrations</span><Button className="ml-auto" onClick={() => setOpen(true)}><Plus className="size-4" />New Integration</Button></div>
      <Card><CardBody className="space-y-2 pt-5 text-sm"><p className="font-medium">Connect your call systems</p>
        <p className="flex flex-wrap items-center gap-2 text-xs">Integration endpoint: <code className="break-all rounded bg-muted px-1.5 py-0.5 font-mono">{data.endpoint}</code><Button size="sm" variant="ghost" onClick={() => copy(data.endpoint)}><Copy className="size-3.5" />Copy URL</Button></p>
        <p className="text-xs text-muted-foreground">Send a JSON payload with the per-integration key in the <code>x-api-key</code> header. Only the standard mapping is supported, and a transcript text is required (audio upload through this endpoint is not supported).</p></CardBody></Card>
      <Card>{!data.items.length ? <EmptyState title="No integrations yet" hint="Create one to get an API key for your telephony system or script." /> : <Table><thead><tr><Th>Name</Th><Th>Client ID</Th><Th>Credential</Th><Th>Mapping</Th><Th>Status</Th><Th>Created</Th><Th>Actions</Th></tr></thead><tbody>
        {data.items.map((i) => <tr key={i.id}><Td><b>{i.name}</b><p className="text-xs text-muted-foreground">{i.description}</p></Td><Td className="font-mono text-xs">{i.clientId}</Td><Td className="font-mono text-xs">{i.header}</Td><Td className="capitalize">{i.mapping}</Td><Td><StatusBadge status={i.status} /></Td><Td>{fmtDate(i.createdAt)}</Td>
          <Td>{i.status === 'active' && <Button size="icon" variant="ghost" aria-label={`Revoke ${i.name}`} onClick={() => confirm(`Revoke "${i.name}"? Systems using its key will stop working.`) && revoke.mutate(i.id)}><Trash2 className="size-4" /></Button>}</Td></tr>)}</tbody></Table>}</Card>
      <Card><CardBody className="space-y-2 pt-5"><div className="flex items-center justify-between"><p className="font-medium">Documentation</p><Button size="sm" variant="ghost" onClick={() => copy(curl)}><Copy className="size-3.5" />copy</Button></div><pre className="overflow-x-auto rounded-md bg-muted p-3 font-mono text-xs">{curl}</pre></CardBody></Card>
      <Modal open={open} onClose={() => setOpen(false)} title="New Integration" footer={<><Button variant="outline" onClick={() => setOpen(false)}>Close</Button><Button loading={create.isPending} disabled={!f.name.trim()} onClick={() => create.mutate(f)}>Create</Button></>}>
        <Field label="Name">{(id) => <Input id={id} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />}</Field>
        <Field label="Client ID" hint="Auto-generated from name. Must be unique." optional>{(id) => <Input id={id} value={f.clientId} onChange={(e) => setF({ ...f, clientId: e.target.value })} />}</Field>
        <Field label="Description" optional>{(id) => <Input id={id} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />}</Field></Modal>
      <Modal open={!!key} onClose={() => setKey(null)} title="Copy your API key now" footer={<Button onClick={() => setKey(null)}>I have copied it</Button>}>
        <p className="text-sm">This key is shown only once. Header: <code>{key?.headerName}</code></p><div className="flex items-center gap-2"><code className="flex-1 break-all rounded bg-muted p-2 font-mono text-xs">{key?.apiKey}</code><Button size="icon" variant="outline" aria-label="Copy key" onClick={() => key && copy(key.apiKey)}><Copy className="size-4" /></Button></div></Modal>
    </div>
  );
}
