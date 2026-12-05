import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useApiMutation } from '@/hooks/useApiMutation';
import { AiHealthCard } from '@/components/AiHealthCard';
import { Button } from '@/components/ui/button';
import { Card, CardBody, CardHeader, CardTitle, ErrorNote, Field, Input, PageLoader, Select, Switch } from '@/components/ui/primitives';

interface S { demoMode: boolean; queue: { maxPerMin: number; intervalSec: number; maxRetries: number }; defaultTranslationLanguage: string; retentionDays: number; notifyOnFailure: boolean; ai: { provider: string; mock: boolean; model: string }; storage: string; limits: { maxUploadMb: number; maxDurationMin: number } }
const LANGS = [['', 'No automatic translation'], ['en', 'English'], ['ml', 'Malayalam'], ['hi', 'Hindi'], ['ta', 'Tamil'], ['te', 'Telugu'], ['kn', 'Kannada'], ['ar', 'Arabic']];

export default function SettingsPage() {
  const { data, isLoading, error } = useQuery({ queryKey: ['settings'], queryFn: () => api<S>('/settings') });
  const [f, setF] = useState<S | null>(null);
  useEffect(() => { if (data) setF(data); }, [data]);
  const save = useApiMutation<S>({ path: '/settings', method: 'PUT', invalidate: ['settings', 'dash'], success: 'Settings saved',
    body: (s) => ({ demoMode: s.demoMode, queue: s.queue, defaultTranslationLanguage: s.defaultTranslationLanguage, retentionDays: s.retentionDays, notifyOnFailure: s.notifyOnFailure }) });
  if (isLoading || !f) return <PageLoader />;
  const num = (k: keyof S['queue']) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, queue: { ...f.queue, [k]: Number(e.target.value) } });
  return (
    <div className="mx-auto max-w-2xl space-y-4"><ErrorNote error={error} /><h2 className="text-lg font-semibold">System Settings</h2>
      <Card><CardBody className="flex items-center justify-between gap-4 pt-5"><div><p className="font-medium">Demo Mode</p><p className="text-xs text-muted-foreground">Show clearly-labelled sample data on the dashboard instead of your calls.</p></div><Switch label="Demo mode" checked={f.demoMode} onChange={(v) => setF({ ...f, demoMode: v })} /></CardBody></Card>
      <Card><CardHeader><CardTitle>Queue Configuration</CardTitle></CardHeader><CardBody className="grid gap-3 sm:grid-cols-3">
        <Field label="Max calls / min">{(id) => <Input id={id} type="number" min={1} max={120} value={f.queue.maxPerMin} onChange={num('maxPerMin')} />}</Field>
        <Field label="Interval (s)">{(id) => <Input id={id} type="number" min={1} max={3600} value={f.queue.intervalSec} onChange={num('intervalSec')} />}</Field>
        <Field label="Max retries">{(id) => <Input id={id} type="number" min={0} max={10} value={f.queue.maxRetries} onChange={num('maxRetries')} />}</Field>
        <p className="text-[11px] text-muted-foreground sm:col-span-3">Retries apply to new jobs. Worker throughput is also bounded by the worker process settings.</p></CardBody></Card>
      <Card><CardHeader><CardTitle>Language & retention</CardTitle></CardHeader><CardBody className="grid gap-3 sm:grid-cols-2">
        <Field label="Default translation language">{(id) => <Select id={id} value={f.defaultTranslationLanguage} onChange={(e) => setF({ ...f, defaultTranslationLanguage: e.target.value })}>{LANGS.map(([c, n]) => <option key={c} value={c}>{n}</option>)}</Select>}</Field>
        <Field label="Keep recordings for (days)" hint="Default retention applied to new uploads">{(id) => <Input id={id} type="number" min={1} max={3650} value={f.retentionDays} onChange={(e) => setF({ ...f, retentionDays: Number(e.target.value) })} />}</Field>
        <label className="flex items-center gap-2 text-xs sm:col-span-2"><input type="checkbox" checked={f.notifyOnFailure} onChange={(e) => setF({ ...f, notifyOnFailure: e.target.checked })} />Notify administrators when processing fails (stored preference; no email sending in this build)</label></CardBody></Card>
      <AiHealthCard initialAi={{ ...f.ai, storage: f.storage }} />
      <p className="text-xs text-muted-foreground">Limits: max upload {f.limits.maxUploadMb} MB · max duration {f.limits.maxDurationMin} min. API keys and storage credentials are server environment variables and are never editable from the browser.</p>
      <Button loading={save.isPending} onClick={() => save.mutate(f)}>Save</Button></div>
  );
}
