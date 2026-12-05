import { lazy, Suspense, useMemo, useState } from 'react';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { dayLabel } from '@/clinic-admin/components/procedure-bulk/ProcedureContentBulkDialog';
import { ProcedureContentBulkDialog } from '@/clinic-admin/components/procedure-bulk/ProcedureContentBulkDialog';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Loader2, ChevronDown, ChevronRight, Wand2, Upload } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useClinicAdminAuth } from '@/clinic-admin/hooks/useClinicAdminAuth';
import { CareDeliveriesList } from '@/clinic-admin/components/care/CareDeliveriesList';
import { CareMessageSwitches } from '@/clinic-admin/components/care/CareMessageSwitches';

const MasterPostCareProtocols = lazy(() => import('./MasterPostCareProtocols'));
const PostCareManagement = lazy(() => import('./PostCareManagement'));
const db = supabase as any;

/** Single place for pre/post care: per-procedure message overview, sent log, feedback forms and responses. */
type Step = { procedure_id: string; phase: 'pre' | 'post'; offset_days: number; message: string; source: string; is_active: boolean };
const PAGE = 10;

function Timeline({ phase, steps }: { phase: 'pre' | 'post'; steps: Step[] }) {
  return (
    <div className="space-y-2">
      <div className="text-body-sm font-semibold">{phase === 'pre' ? 'Before the visit' : 'After the procedure'}</div>
      {steps.length === 0 ? <div className="rounded-lg border border-dashed border-border p-3 text-body-xs text-muted-foreground">No messages set</div> :
        steps.map((s, i) => (
          <div key={i} className="rounded-lg border border-border bg-muted/40 p-3">
            <div className="mb-1 flex items-center gap-2">
              <Badge variant="secondary">{dayLabel(phase, s.offset_days)}</Badge>
              {s.source === 'ai' && <Badge variant="outline">AI</Badge>}
            </div>
            <div className="whitespace-pre-wrap text-body-xs text-foreground">{s.message}</div>
          </div>))}
    </div>
  );
}

/** Single place for pre/post care: per-procedure message overview, sent log, feedback forms and responses. */
export default function PostCareHub() {
  const { clinicId } = useClinicAdminAuth();
  const [bulk, setBulk] = useState(false);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('all');
  const [cat, setCat] = useState('all');
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState<string | null>(null);
  const { data = [], isLoading } = useQuery({
    queryKey: ['care-overview', clinicId], enabled: !!clinicId,
    queryFn: async () => {
      const [p, m] = await Promise.all([
        supabase.from('clinic_procedures').select('id,procedure_name,procedure_category').eq('clinic_id', clinicId).eq('is_active', true).order('procedure_name'),
        db.from('procedure_care_messages').select('procedure_id,phase,offset_days,message,source,is_active').eq('clinic_id', clinicId).eq('is_active', true),
      ]);
      const steps = (m.data ?? []) as Step[];
      return (p.data ?? []).map((proc: any) => {
        const mine = steps.filter((s) => s.procedure_id === proc.id);
        return { ...proc, pre: mine.filter((s) => s.phase === 'pre').sort((a, b) => b.offset_days - a.offset_days), post: mine.filter((s) => s.phase === 'post').sort((a, b) => a.offset_days - b.offset_days) };
      });
    },
  });
  const cats = useMemo(() => [...new Set(data.map((p: any) => p.procedure_category).filter(Boolean))].sort() as string[], [data]);
  const filtered = useMemo(() => data.filter((p: any) => {
    if (q && !p.procedure_name.toLowerCase().includes(q.toLowerCase())) return false;
    if (cat !== 'all' && p.procedure_category !== cat) return false;
    if (status === 'complete') return p.pre.length && p.post.length;
    if (status === 'no_pre') return !p.pre.length;
    if (status === 'no_post') return !p.post.length;
    if (status === 'none') return !p.pre.length && !p.post.length;
    return true;
  }), [data, q, cat, status]);
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE));
  const pg = Math.min(page, pages - 1);
  const done = data.filter((p: any) => p.pre.length && p.post.length).length;
  const fallback = <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />;
  return (
    <Tabs defaultValue="messages" className="space-y-4">
      <TabsList className="w-full justify-start overflow-x-auto">
        <TabsTrigger value="messages">Care messages</TabsTrigger>
        <TabsTrigger value="sent">Sent & scheduled</TabsTrigger>
        <TabsTrigger value="forms">Feedback check-ins</TabsTrigger>
        <TabsTrigger value="responses">Patient responses</TabsTrigger>
      </TabsList>
      <TabsContent value="messages" className="space-y-4">
        {clinicId && <Card className="card-minimal"><CardContent className="pt-6"><CareMessageSwitches clinicId={clinicId} /></CardContent></Card>}
        <ProcedureContentBulkDialog open={bulk} onClose={() => setBulk(false)} clinicId={clinicId ?? null} kinds={['pre', 'post']} title="Pre & post care messages: upload or generate with AI" />
        <Card className="card-minimal"><CardContent className="pt-6 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="mr-auto text-body-sm text-muted-foreground">{done} of {data.length} procedures have both pre and post care</div>
            <Button size="sm" variant="outline" onClick={() => setBulk(true)}><Upload className="h-4 w-4 mr-1" />Excel upload</Button>
            <Button size="sm" onClick={() => setBulk(true)}><Wand2 className="h-4 w-4 mr-1" />Generate missing with AI</Button>
          </div>
          <div className="grid gap-2 md:grid-cols-3">
            <Input placeholder="Search procedure" value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} />
            <Select value={status} onValueChange={(v) => { setStatus(v); setPage(0); }}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All procedures</SelectItem>
                <SelectItem value="complete">Pre and post set</SelectItem>
                <SelectItem value="no_pre">Missing pre-care</SelectItem>
                <SelectItem value="no_post">Missing post-care</SelectItem>
                <SelectItem value="none">Nothing set</SelectItem>
              </SelectContent>
            </Select>
            <Select value={cat} onValueChange={(v) => { setCat(v); setPage(0); }}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All categories</SelectItem>
                {cats.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          {isLoading ? fallback : filtered.length === 0 ? <div className="py-8 text-center text-body-sm text-muted-foreground">No procedures match these filters</div> :
            filtered.slice(pg * PAGE, pg * PAGE + PAGE).map((p: any) => {
              const isOpen = open === p.id;
              return (
                <div key={p.id} className="rounded-2xl border border-border">
                  <button type="button" className="flex w-full flex-wrap items-center gap-2 px-4 py-3 text-left" onClick={() => setOpen(isOpen ? null : p.id)}>
                    {isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                    <span className="font-medium text-body-sm">{p.procedure_name}</span>
                    {p.procedure_category && <span className="text-body-xs text-muted-foreground">{p.procedure_category}</span>}
                    <span className="ml-auto flex gap-2">
                      <Badge variant={p.pre.length ? 'secondary' : 'outline'}>Pre: {p.pre.length || 'none'}</Badge>
                      <Badge variant={p.post.length ? 'secondary' : 'outline'}>Post: {p.post.length || 'none'}</Badge>
                    </span>
                  </button>
                  {isOpen && (
                    <div className="border-t border-border p-4 space-y-3">
                      <div className="grid gap-4 md:grid-cols-2"><Timeline phase="pre" steps={p.pre} /><Timeline phase="post" steps={p.post} /></div>
                      <div className="flex justify-end"><Button asChild size="sm" variant="outline"><Link to="/clinic-admin/treatments">Edit messages</Link></Button></div>
                    </div>)}
                </div>);
            })}
          {pages > 1 && (
            <div className="flex items-center justify-end gap-2 text-body-sm">
              <Button size="sm" variant="outline" disabled={pg === 0} onClick={() => setPage(pg - 1)}>Previous</Button>
              <span>Page {pg + 1} of {pages}</span>
              <Button size="sm" variant="outline" disabled={pg >= pages - 1} onClick={() => setPage(pg + 1)}>Next</Button>
            </div>)}
        </CardContent></Card>
      </TabsContent>
      <TabsContent value="sent"><Card className="card-minimal"><CardContent className="pt-6">{clinicId && <CareDeliveriesList clinicId={clinicId} limit={200} />}</CardContent></Card></TabsContent>
      <TabsContent value="forms"><Suspense fallback={fallback}><MasterPostCareProtocols /></Suspense></TabsContent>
      <TabsContent value="responses"><Suspense fallback={fallback}><PostCareManagement /></Suspense></TabsContent>
    </Tabs>
  );
}
