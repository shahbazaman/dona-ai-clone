import { useState } from 'react';
import { Copy, Lock, ShieldCheck, Eye } from 'lucide-react';
import { toast } from 'sonner';
import { Badge, Card, CardBody, CardHeader, CardTitle } from '@/components/ui/primitives';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const TOOLS: [string, string][] = [['list_calls', 'Paginated call list with filters (date, agent, sentiment, quality scores)'], ['get_call', 'Full call detail with transcript, highlights, action items, and quality scores'], ['get_call_insights', 'AI-generated insights only: sentiment, scores, keywords, topics'], ['get_dashboard_stats', 'Aggregate stats: total calls, talk time, average quality, agent performance'], ['search_calls', 'Free-text search across agent name, contact name, and phone number'], ['get_agent_performance', 'Per-agent breakdown of call count, talk time, and quality scores']];
const STEPS: Record<string, string[]> = {
  Claude: ['Open Settings → Connectors in Claude (desktop or claude.ai).', 'Click Add → Add custom connector.', 'Paste the server URL above and click Add.', 'Click Connect and authorize.'],
  'Claude Code': ['Run: claude mcp add --transport http voice-insights <server URL>', 'Start Claude Code and run /mcp.', 'Authorize when prompted.'],
  'Cursor / VS Code': ['Open MCP settings and add a new remote server.', 'Paste the server URL.', 'Authorize when prompted.'],
  'Anything else': ['Use any MCP client that supports remote HTTP servers with OAuth.', 'Paste the server URL and complete sign-in.'],
};

/** Informational page. The reference product exposes a read-only MCP server; this build does NOT implement one (the spec says MCP is optional). */
export default function McpSetupPage() {
  const [tab, setTab] = useState('Claude'); const url = `${location.origin}/mcp`;
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex items-center gap-2"><h2 className="text-lg font-semibold">MCP & integrations</h2><Badge tone="primary">Beta</Badge></div>
      <div role="status" className="rounded-md border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-700 dark:text-amber-300">Not implemented yet: this page shows how the setup will look. The MCP server is an optional future extension and the URL below does not respond.</div>
      <Card><CardBody className="space-y-3 pt-5"><p className="font-medium">Your MCP server URL</p><div className="flex items-center gap-2"><code className="flex-1 truncate rounded-md border bg-muted px-3 py-2 font-mono text-xs">{url}</code><Button variant="outline" onClick={() => { void navigator.clipboard.writeText(url); toast.success('Copied'); }}><Copy className="size-4" />Copy</Button></div>
        <div className="flex flex-wrap gap-4 text-xs text-muted-foreground"><span className="flex items-center gap-1"><Lock className="size-3.5" />OAuth sign-in, no API key</span><span className="flex items-center gap-1"><Eye className="size-3.5" />Read-only access</span><span className="flex items-center gap-1"><ShieldCheck className="size-3.5" />Revocable any time</span></div></CardBody></Card>
      <Card><CardHeader><CardTitle>How to connect</CardTitle></CardHeader><CardBody><div role="tablist" className="mb-4 inline-flex flex-wrap rounded-lg border p-0.5">{Object.keys(STEPS).map((t) => <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={cn('rounded-md px-3 py-1.5 text-xs cursor-pointer', tab === t && 'bg-primary text-primary-foreground')}>{t}</button>)}</div>
        <ol className="space-y-2 text-sm">{STEPS[tab].map((s, i) => <li key={s} className="flex gap-3"><span className="grid size-5 shrink-0 place-items-center rounded-full bg-primary/10 text-xs text-primary">{i + 1}</span>{s}</li>)}</ol></CardBody></Card>
      <Card><CardHeader><CardTitle>Connected clients</CardTitle></CardHeader><CardBody><p className="text-sm text-muted-foreground">Nothing connected yet.</p></CardBody></Card>
      <Card><CardHeader><CardTitle>What the assistant could do</CardTitle></CardHeader><CardBody className="space-y-2">{TOOLS.map(([n, d]) => <div key={n} className="flex gap-3 text-sm"><code className="w-44 shrink-0 font-mono text-xs text-primary">{n}</code><span className="text-muted-foreground">{d}</span></div>)}<p className="pt-2 text-xs text-muted-foreground">All tools would be read-only and scoped to your workspace.</p></CardBody></Card>
    </div>
  );
}
