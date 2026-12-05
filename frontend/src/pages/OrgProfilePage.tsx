import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useApiMutation } from '@/hooks/useApiMutation';
import { Button } from '@/components/ui/button';
import { Card, CardBody, ErrorNote, Field, Input, PageLoader } from '@/components/ui/primitives';

type P = Record<'name' | 'addressLine1' | 'addressLine2' | 'city' | 'state' | 'zip' | 'country' | 'email' | 'contactNumber' | 'taxId' | 'timezone', string>;
const FIELDS: [keyof P, string][] = [['name', 'Organization name'], ['addressLine1', 'Address line 1'], ['addressLine2', 'Address line 2'], ['city', 'City'], ['state', 'State'], ['zip', 'ZIP / postal code'], ['country', 'Country'], ['email', 'Email'], ['contactNumber', 'Contact number'], ['taxId', 'Tax ID'], ['timezone', 'Time zone']];
export default function OrgProfilePage() {
  const { data, isLoading, error } = useQuery({ queryKey: ['org'], queryFn: () => api<Partial<P>>('/organization') });
  const [f, setF] = useState<P | null>(null);
  useEffect(() => { if (data) setF(Object.fromEntries(FIELDS.map(([k]) => [k, data[k] ?? ''])) as P); }, [data]);
  const save = useApiMutation<P>({ path: '/organization', method: 'PUT', invalidate: ['org'], success: 'Organization saved', body: (v) => Object.fromEntries(Object.entries(v).filter(([k, x]) => k === 'name' ? !!x : true)) });
  if (isLoading || !f) return <PageLoader />;
  return (
    <div className="mx-auto max-w-2xl space-y-4"><ErrorNote error={error} /><h2 className="text-lg font-semibold">Organization details</h2>
      <Card><CardBody className="grid gap-3 pt-5 sm:grid-cols-2">{FIELDS.map(([k, l]) => <Field key={k} label={l}>{(id) => <Input id={id} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />}</Field>)}
        <div className="sm:col-span-2"><Button loading={save.isPending} onClick={() => save.mutate(f)}>Save</Button></div></CardBody></Card></div>
  );
}
