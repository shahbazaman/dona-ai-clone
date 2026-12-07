import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ArrowDownLeft, ArrowUpRight, ChevronLeft, ChevronRight, Filter, Languages, RefreshCw, Search } from 'lucide-react';
import { api } from '@/lib/api';
import { fmtDate, fmtDuration } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Badge, Card, EmptyState, ErrorNote, Input, PageLoader, Select, SentimentBadge, StatusBadge, Table, Td, Th } from '@/components/ui/primitives';

export interface CallRow { _id: string; filename?: string; agentName?: string; contactName?: string; phoneNumber?: string; direction: 'in' | 'out'; duration?: number; callDate: string; status: string; language?: string; sentiment?: string; scores?: { professional?: number; happiness?: number; service?: number } }
interface List { items: CallRow[]; total: number; page: number; pageSize: number }
const PAGE = 25;
const TH = 'px-2 py-2 text-[10px] sm:text-[11px] xl:px-3';
const TD = 'px-2 py-2 text-xs sm:text-[13px] xl:px-3 xl:text-sm';

export default function CallsPage() {
  const nav = useNavigate();
  const [f, setF] = useState({ q: '', agent: '', status: '', sentiment: '', direction: '', from: '', to: '' });
  const [open, setOpen] = useState(false); const [page, setPage] = useState(1);
  const [sort, setSort] = useState<{ key: 'callDate' | 'duration'; order: 'asc' | 'desc' }>({ key: 'callDate', order: 'desc' });
  const { data, isLoading, error, isFetching, refetch } = useQuery({
    queryKey: ['calls', f, page, sort], placeholderData: keepPreviousData,
    queryFn: () => api<List>('/recordings', { query: { ...f, from: f.from ? new Date(f.from) : undefined, to: f.to ? new Date(f.to + 'T23:59:59') : undefined, page, pageSize: PAGE, sort: sort.key, order: sort.order } }),
    refetchInterval: (q) => (q.state.data?.items.some((i) => !['completed', 'failed'].includes(i.status)) ? 4000 : 8000),
    refetchIntervalInBackground: false,
  });
  const set = (k: keyof typeof f, v: string) => { setF((s) => ({ ...s, [k]: v })); setPage(1); };
  const toggleSort = (key: 'callDate' | 'duration') => setSort((s) => ({ key, order: s.key === key && s.order === 'desc' ? 'asc' : 'desc' }));
  const pages = Math.max(1, Math.ceil((data?.total ?? 0) / PAGE));
  const Arrow = ({ k }: { k: string }) => sort.key === k ? <span aria-hidden>{sort.order === 'desc' ? ' ↓' : ' ↑'}</span> : null;
  return (
    <div className="mx-auto max-w-7xl space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="outline" onClick={() => setOpen((o) => !o)} aria-expanded={open}><Filter className="size-4" />Filters</Button>
        <div className="relative w-full max-w-xs"><Search className="absolute top-2.5 left-3 size-4 text-muted-foreground" aria-hidden /><Input aria-label="Search calls" className="pl-9" placeholder="Search agent, contact or phone" value={f.q} onChange={(e) => set('q', e.target.value)} /></div>
        <span className="ml-auto flex items-center gap-2 text-sm text-muted-foreground">
          <span>{data ? `${data.total} calls` : ''}</span>
          <span className="hidden text-xs sm:inline">{isFetching ? '· syncing…' : '· auto-sync'}</span>
          <Button variant="outline" size="sm" aria-label="Sync call log" onClick={() => void refetch()} disabled={isFetching}>
            <RefreshCw className={isFetching ? 'size-4 animate-spin' : 'size-4'} />
            <span>{isFetching ? 'Syncing…' : 'Sync'}</span>
          </Button>
        </span>
      </div>
      {open && (
        <Card className="grid gap-3 p-4 sm:grid-cols-3 lg:grid-cols-6">
          <Input aria-label="Agent" placeholder="Agent name" value={f.agent} onChange={(e) => set('agent', e.target.value)} />
          <Select aria-label="Status" value={f.status} onChange={(e) => set('status', e.target.value)}><option value="">Any status</option>{['pending', 'processing', 'completed', 'failed'].map((s) => <option key={s}>{s}</option>)}</Select>
          <Select aria-label="Sentiment" value={f.sentiment} onChange={(e) => set('sentiment', e.target.value)}><option value="">Any sentiment</option>{['positive', 'neutral', 'negative'].map((s) => <option key={s}>{s}</option>)}</Select>
          <Select aria-label="Direction" value={f.direction} onChange={(e) => set('direction', e.target.value)}><option value="">In and out</option><option value="in">Incoming</option><option value="out">Outgoing</option></Select>
          <Input aria-label="From date" type="date" value={f.from} onChange={(e) => set('from', e.target.value)} /><Input aria-label="To date" type="date" value={f.to} onChange={(e) => set('to', e.target.value)} />
        </Card>
      )}
      <ErrorNote error={error} />
      <Card>
        {isLoading ? <PageLoader /> : !data?.items.length ? <EmptyState title="No calls found" hint="Upload a recording or sync an Android device to get started." action={<Link to="/upload"><Button>Upload recording</Button></Link>} /> : (
          <Table className="table-auto"><thead><tr>
            <Th className={TH}>Call / Agent</Th>
            <Th className={`${TH} hidden sm:table-cell`}>Contact</Th>
            <Th className={`${TH} hidden md:table-cell`}>Type</Th>
            <Th className={TH}><button className="cursor-pointer uppercase" onClick={() => toggleSort('duration')}>Dur.<Arrow k="duration" /></button></Th>
            <Th className={`${TH} hidden md:table-cell`}><button className="cursor-pointer uppercase" onClick={() => toggleSort('callDate')}>Date<Arrow k="callDate" /></button></Th>
            <Th className={TH}>Status</Th>
            <Th className={`${TH} hidden sm:table-cell`}>Sentiment</Th>
            <Th className={`${TH} hidden lg:table-cell`}>Scores (P / H / S)</Th>
            <Th className={`${TH} hidden sm:table-cell`}>Translate</Th>
            <Th className={`${TH} w-7`}><span className="sr-only">Open</span></Th>
          </tr></thead>
            <tbody>{data.items.map((c) => {
              const label = c.agentName || c.contactName || c.filename || 'View call';
              const dateParts = fmtDate(c.callDate).split(' ');
              const sc = c.scores;
              const hasScores = sc && (sc.professional != null || sc.happiness != null || sc.service != null);
              const canTranslate = c.status === 'completed';
              const goTranslate = (e: React.MouseEvent, target: 'en' | 'ml') => { e.stopPropagation(); nav(`/calls/${c._id}?lang=${target}`); };
              return (
                <tr key={c._id} onClick={() => nav(`/calls/${c._id}`)} className="cursor-pointer hover:bg-accent/50">
                  <Td className={`${TD} max-w-[140px] sm:max-w-[180px] lg:max-w-[210px]`}>
                    <Link className="block truncate font-medium text-primary hover:underline" to={`/calls/${c._id}`} onClick={(e) => e.stopPropagation()}>{label}</Link>
                    <div className="mt-0.5 truncate text-[11px] text-muted-foreground sm:hidden">
                      {[c.contactName || c.phoneNumber, dateParts[0], c.sentiment].filter(Boolean).join(' · ') || 'Tap to open'}
                    </div>
                    {canTranslate && (
                      <div className="mt-1 flex items-center gap-1 sm:hidden">
                        <button type="button" onClick={(e) => goTranslate(e, 'en')} className="rounded border px-1.5 py-0.5 text-[10px] font-medium hover:bg-primary/10 hover:text-primary cursor-pointer">EN</button>
                        <button type="button" onClick={(e) => goTranslate(e, 'ml')} className="rounded border px-1.5 py-0.5 text-[10px] font-medium hover:bg-primary/10 hover:text-primary cursor-pointer">ML</button>
                      </div>
                    )}
                  </Td>
                  <Td className={`${TD} hidden sm:table-cell max-w-[140px]`}>
                    <div className="truncate">{c.contactName ?? '—'}</div>
                    {c.phoneNumber && <div className="truncate font-mono text-[11px] text-muted-foreground">{c.phoneNumber}</div>}
                  </Td>
                  <Td className={`${TD} hidden md:table-cell`}>
                    <Badge tone="info">{c.direction === 'in' ? <ArrowDownLeft className="size-3" /> : <ArrowUpRight className="size-3" />}{c.direction === 'in' ? 'In' : 'Out'}</Badge>
                  </Td>
                  <Td className={`${TD} whitespace-nowrap tabular-nums`}>{fmtDuration(c.duration)}</Td>
                  <Td className={`${TD} hidden md:table-cell whitespace-nowrap`}>
                    <div>{dateParts[0]}</div>
                    <div className="text-[11px] text-muted-foreground">{dateParts[1]}</div>
                  </Td>
                  <Td className={TD}><StatusBadge status={c.status} /></Td>
                  <Td className={`${TD} hidden sm:table-cell`}><SentimentBadge value={c.sentiment} /></Td>
                  <Td className={`${TD} hidden lg:table-cell whitespace-nowrap font-mono text-[11px] tabular-nums`}>
                    {hasScores ? `${sc.professional ?? '—'} / ${sc.happiness ?? '—'} / ${sc.service ?? '—'}` : <span className="text-muted-foreground">—</span>}
                  </Td>
                  <Td className={`${TD} hidden sm:table-cell whitespace-nowrap`}>
                    {canTranslate ? (
                      <div className="inline-flex items-center gap-1" title="Translate transcript">
                        <Languages className="size-3.5 text-muted-foreground" aria-hidden />
                        <button type="button" aria-label={`Translate ${label} to English`} onClick={(e) => goTranslate(e, 'en')}
                          className="rounded border px-1.5 py-0.5 text-[10px] font-medium hover:bg-primary/10 hover:text-primary cursor-pointer">English</button>
                        <button type="button" aria-label={`Translate ${label} to Malayalam`} onClick={(e) => goTranslate(e, 'ml')}
                          className="rounded border px-1.5 py-0.5 text-[10px] font-medium hover:bg-primary/10 hover:text-primary cursor-pointer">Malayalam</button>
                      </div>
                    ) : <span className="text-muted-foreground">—</span>}
                  </Td>
                  <Td className={`${TD} text-right text-muted-foreground`}>
                    <ChevronRight className="inline size-4" aria-hidden />
                  </Td>
                </tr>
              );
            })}</tbody></Table>
        )}
      </Card>
      <div className="flex items-center justify-end gap-2 text-sm">
        <Button variant="outline" size="icon" aria-label="Previous page" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}><ChevronLeft className="size-4" /></Button>
        <span>Page {page} of {pages}</span>
        <Button variant="outline" size="icon" aria-label="Next page" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}><ChevronRight className="size-4" /></Button>
      </div>
    </div>
  );
}
