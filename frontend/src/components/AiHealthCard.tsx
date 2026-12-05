import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Activity, AlertTriangle, CheckCircle2, Coins, Pencil, RefreshCw, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import { fmtDate } from '@/lib/utils';
import { ApiTokenCalculator, type AiUsageData } from '@/components/ApiTokenCalculator';
import { Button } from '@/components/ui/button';
import { Badge, Card, CardBody, CardHeader, CardTitle, Input } from '@/components/ui/primitives';

export interface AiHealthResult {
  status: 'healthy' | 'mock' | 'error';
  checkedAt: string;
  totalLatencyMs: number;
  config: { mode: string; model: string; keyConfigured: boolean; storageProvider: string };
  checks: Record<string, { ok: boolean; skipped?: boolean; latencyMs?: number; message: string }>;
  usage?: AiUsageData;
  error: { code: string; statusCode?: number; message: string; detail?: string } | null;
  hint?: string;
}

const LABELS: Record<string, string> = {
  database: 'Database (MongoDB)',
  storage: 'File Storage',
  apiKey: 'API Key Configured',
  modelLookup: 'Model Lookup (models.get)',
  generateContent: 'Live Generation (generateContent)',
};

const fmt = (n?: number | null) => (n == null ? '—' : n.toLocaleString());

export function AiHealthCard({ initialAi }: { initialAi?: { provider: string; mock: boolean; model: string; storage?: string } }) {
  const qc = useQueryClient();
  const [res, setRes] = useState<AiHealthResult | null>(null);
  const [editingBudget, setEditingBudget] = useState(false);
  const [budgetInput, setBudgetInput] = useState('');

  const usageQ = useQuery({ queryKey: ['ai-usage'], queryFn: () => api<AiUsageData>('/admin/ai-usage') });
  const usage = res?.usage ?? usageQ.data;

  const test = useMutation({
    mutationFn: () => api<AiHealthResult>('/admin/ai-health', { method: 'POST' }),
    onSuccess: (d) => {
      setRes(d);
      void qc.invalidateQueries({ queryKey: ['ai-usage'] });
      if (d.status === 'healthy') toast.success('Gemini API key is healthy and working');
      else if (d.status === 'mock') toast.info('Running in mock AI mode');
      else toast.error(d.error?.message ?? 'API health check failed');
    },
    onError: (e) => toast.error((e as Error).message),
  });

  const saveBudget = useMutation({
    mutationFn: (aiTokenBudget: number | null) => api('/settings', { method: 'PUT', body: { aiTokenBudget } }),
    onSuccess: () => {
      setEditingBudget(false);
      setRes((prev) => (prev ? { ...prev, usage: undefined } : null));
      void qc.invalidateQueries({ queryKey: ['ai-usage'] });
      void qc.invalidateQueries({ queryKey: ['settings'] });
      toast.success('Token budget updated');
    },
    onError: (e) => toast.error((e as Error).message),
  });

  const badge = res
    ? res.status === 'healthy'
      ? <Badge tone="success">Healthy</Badge>
      : res.status === 'mock'
        ? <Badge tone="warning">Mock Mode</Badge>
        : <Badge tone="danger">Error</Badge>
    : initialAi?.mock
      ? <Badge tone="warning">Mock Mode</Badge>
      : <Badge tone="neutral">Not tested</Badge>;

  return (
    <Card>
      <CardHeader className="flex-wrap justify-between gap-2">
        <div className="flex items-center gap-2">
          <Activity className="size-4 text-primary" aria-hidden />
          <CardTitle>AI, Gemini API Key Health &amp; Token Usage</CardTitle>
          {badge}
        </div>
        <Button size="sm" variant="outline" loading={test.isPending} onClick={() => test.mutate()}>
          <RefreshCw className="size-3.5" />Test API Key &amp; Health
        </Button>
      </CardHeader>
      <CardBody className="space-y-4 text-sm">
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span>Mode: <b className="text-foreground">{res?.config.mode ?? (initialAi?.mock ? 'mock' : initialAi?.provider ?? '—')}</b></span>
          <span>Model: <b className="font-mono text-foreground">{res?.config.model ?? initialAi?.model ?? '—'}</b></span>
          {res && <span>API key: <b className="text-foreground">{res.config.keyConfigured ? 'Configured' : 'Missing'}</b></span>}
          {(res?.config.storageProvider ?? initialAi?.storage) && <span>Storage: <b className="text-foreground">{res?.config.storageProvider ?? initialAi?.storage}</b></span>}
          {res && <span>Total latency: <b className="text-foreground">{res.totalLatencyMs} ms</b></span>}
        </div>

        {usage && (
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-lg border p-3">
                <p className="flex items-center gap-1 text-[11px] text-muted-foreground"><Coins className="size-3.5" />Tokens Used</p>
                <p className="mt-1 text-lg font-semibold">{fmt(usage.totalTokensUsed)}</p>
                <p className="text-[11px] text-muted-foreground">In: {fmt(usage.inputTokensUsed)} · Out: {fmt(usage.outputTokensUsed)}</p>
              </div>
              <div className="rounded-lg border p-3">
                <p className="text-[11px] text-muted-foreground">Avg Tokens / Call</p>
                <p className="mt-1 text-lg font-semibold">{fmt(usage.avgTokensPerCall)}</p>
                <p className="text-[11px] text-muted-foreground">
                  {usage.recordingsProcessed} {usage.recordingsProcessed === 1 ? 'call' : 'calls'}
                  {usage.avgInputPerMin != null ? ` · ~${fmt(usage.avgInputPerMin + (usage.avgOutputPerMin ?? 0))}/min` : ''}
                </p>
              </div>
              <div className="rounded-lg border p-3">
                <div className="flex items-center justify-between gap-1">
                  <p className="text-[11px] text-muted-foreground">Total Available Tokens</p>
                  <button type="button" className="text-[11px] text-primary hover:underline cursor-pointer"
                    onClick={() => { setBudgetInput(usage.totalAvailableTokens != null ? String(usage.totalAvailableTokens) : '1000000'); setEditingBudget((v) => !v); }}>
                    <Pencil className="inline size-3" /> {usage.totalAvailableTokens != null ? 'Edit' : 'Set'}
                  </button>
                </div>
                <p className="mt-1 text-lg font-semibold">{usage.totalAvailableTokens != null ? fmt(usage.totalAvailableTokens) : 'Not set'}</p>
                <p className="text-[11px] text-muted-foreground">Plan budget configured by admin</p>
              </div>
              <div className="rounded-lg border p-3">
                <p className="text-[11px] text-muted-foreground">Tokens Left</p>
                <p className="mt-1 text-lg font-semibold">{usage.tokensLeft != null ? fmt(usage.tokensLeft) : '—'}</p>
                <p className="text-[11px] text-muted-foreground">
                  {usage.percentUsed != null ? `${usage.percentUsed}% used` : 'Set budget to track'}
                </p>
              </div>
            </div>

            {editingBudget && (
              <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-muted/30 p-3 text-xs">
                <span className="font-medium">Set total available token budget:</span>
                <Input type="number" min={0} className="h-8 w-44" value={budgetInput} onChange={(e) => setBudgetInput(e.target.value)} placeholder="e.g. 1000000" />
                <Button size="sm" loading={saveBudget.isPending} onClick={() => saveBudget.mutate(Math.max(0, Math.round(Number(budgetInput) || 0)))}>Save</Button>
                {usage.totalAvailableTokens != null && (
                  <Button size="sm" variant="ghost" onClick={() => saveBudget.mutate(null)}>Clear</Button>
                )}
                <Button size="sm" variant="outline" onClick={() => setEditingBudget(false)}>Cancel</Button>
              </div>
            )}

            {usage.percentUsed != null && (
              <div className="space-y-1">
                <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                  <div className={`h-full transition-all ${usage.percentUsed >= 90 ? 'bg-destructive' : usage.percentUsed >= 70 ? 'bg-amber-500' : 'bg-primary'}`}
                    style={{ width: `${Math.min(100, usage.percentUsed)}%` }} />
                </div>
              </div>
            )}
          </div>
        )}

        {res && (
          <div className="space-y-2">
            <ul className="divide-y rounded-lg border text-xs">
              {Object.entries(res.checks).map(([key, c]) => (
                <li key={key} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                  <div className="flex items-center gap-2 font-medium">
                    {c.skipped
                      ? <AlertTriangle className="size-4 text-amber-500" aria-hidden />
                      : c.ok
                        ? <CheckCircle2 className="size-4 text-emerald-600" aria-hidden />
                        : <XCircle className="size-4 text-destructive" aria-hidden />}
                    <span>{LABELS[key] ?? key}</span>
                  </div>
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <span>{c.message}</span>
                    {c.latencyMs !== undefined && <span className="font-mono">({c.latencyMs} ms)</span>}
                  </div>
                </li>
              ))}
            </ul>

            {res.error && (
              <div role="alert" className="space-y-1 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                <p className="font-semibold">
                  Error{res.error.statusCode ? ` (HTTP ${res.error.statusCode})` : ''} [{res.error.code}]: {res.error.message}
                </p>
                {res.error.detail && <p className="break-all font-mono text-[11px] opacity-90">{res.error.detail}</p>}
              </div>
            )}

            {res.hint && (
              <p className="rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs">
                {res.hint}
              </p>
            )}

            <p className="text-[11px] text-muted-foreground">Last checked: {fmtDate(res.checkedAt)}</p>
          </div>
        )}

        {!res && (
          <p className="text-xs text-muted-foreground">
            Click <b>Test API Key &amp; Health</b> to verify your Gemini API key, model availability, database, and live generation status.
          </p>
        )}

        <ApiTokenCalculator usage={usage} defaultModel={res?.config.model ?? initialAi?.model} />
      </CardBody>
    </Card>
  );
}
