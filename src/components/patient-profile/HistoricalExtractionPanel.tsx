import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table';
import { Info, Send, Check, Eye, ChevronLeft, ChevronRight } from 'lucide-react';
import { toast } from 'sonner';
import { extractionAllowed } from '@/lib/patients/extractionPolicy';

export function HistoricalExtractionPanel({ clinicId, batchId, admin = false, onChanged }: { clinicId?: string; batchId?: string; admin?: boolean; onChanged?: () => void }) {
  const [page, setPage] = useState(0);
  const [filter, setFilter] = useState('all');
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<{ clinic_id: string; batch_id: string } | null>(null);
  const [filePage, setFilePage] = useState(0);
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [preview, setPreview] = useState('');
  const requests = useQuery({ queryKey: ['historical-extraction', clinicId, batchId, page, filter], enabled: admin || !!batchId, queryFn: async () => {
    let query = supabase.from('historical_extraction_requests').select('*,clinics(clinic_name)', { count: 'exact' }).order('created_at', { ascending: false }).order('id');
    if (clinicId) query = query.eq('clinic_id', clinicId);
    if (batchId) query = query.eq('batch_id', batchId);
    if (filter !== 'all') query = query.eq('status', filter);
    const { data, count, error } = await query.range(page * 20, page * 20 + 19);
    if (error) throw error;
    return { data, count };
  } });
  const invoke = async (body: Record<string, unknown>) => {
    const { data, error } = await supabase.functions.invoke('historical-extraction', { body });
    if (error) {
      const context = 'context' in error ? error.context as Response : null;
      const details = context ? await context.json().catch(() => null) : null;
      throw new Error(details?.error || error.message);
    }
    if (data?.error) throw new Error(data.error);
    return data;
  };
  const files = useQuery({ queryKey: ['extraction-request-files', selected, filePage], enabled: !!selected, queryFn: () => invoke({ action: 'files', ...selected, page: filePage }) });
  const act = async (action: string, clinic: string, batch: string, extra = {}) => {
    setBusy(true);
    try {
      const result = await invoke({ action, clinic_id: clinic, batch_id: batch, ...extra });
      toast.success(action === 'request' ? 'Extraction request sent' : action === 'quote' ? 'Quotation saved' : 'Extraction approved');
      if (result.warnings?.length) toast.warning(result.warnings.join('; '));
      await requests.refetch();
      onChanged?.();
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Request failed'); }
    finally { setBusy(false); }
  };
  const status = requests.data?.data?.[0]?.status;
  return <section className="space-y-3">
    <div className="flex flex-wrap items-center gap-2">
      <h2 className="font-semibold">{admin ? 'Paid extraction requests' : 'Historical PDF extraction'}</h2>
      <span tabIndex={0} title="Extraction is a paid service. Send a request to the team for a quotation and approval." aria-label="Extraction is paid; send a request to the team"><Info className="h-4 w-4 text-muted-foreground" /></span>
      {!admin && <>
        <Button disabled variant="outline">{extractionAllowed(status) ? 'Extraction approved' : 'Extract PDFs'}</Button>
        <Button disabled={busy || !batchId || !!status || requests.isLoading || !!requests.error} onClick={() => clinicId && batchId && void act('request', clinicId, batchId)}><Send className="mr-2 h-4 w-4" />Request extraction</Button>
        {status && <Badge variant="secondary">{status}</Badge>}
      </>}
      {admin && <select aria-label="Extraction status" className="h-10 rounded-md border border-input bg-background px-3 text-sm" value={filter} onChange={e => { setFilter(e.target.value); setPage(0); }}><option value="all">All requests</option><option value="requested">Requested</option><option value="quoted">Quoted</option><option value="approved">Approved</option></select>}
    </div>
    {requests.error && <div role="alert" className="text-sm text-destructive">Could not load extraction requests. <Button variant="ghost" onClick={() => void requests.refetch()}>Retry</Button></div>}
    {admin && <>
      <Table><TableHeader><TableRow><TableHead>Clinic / batch</TableHead><TableHead>PDFs / size</TableHead><TableHead>Tentative tokens</TableHead><TableHead>Status</TableHead><TableHead>Quotation (INR)</TableHead><TableHead>Actions</TableHead></TableRow></TableHeader><TableBody>
        {requests.data?.data?.map(r => <TableRow key={r.id}>
          <TableCell>{r.clinics?.clinic_name}<div className="max-w-48 break-all text-xs text-muted-foreground">{r.batch_id}</div></TableCell>
          <TableCell>{r.pdf_count} PDFs<div className="text-xs text-muted-foreground">{(r.total_bytes / 1048576).toFixed(2)} MB</div></TableCell>
          <TableCell>{r.estimated_tokens.toLocaleString()}<div className="text-xs text-muted-foreground">Estimate only · 2,000/PDF</div></TableCell>
          <TableCell><Badge variant="secondary">{r.status}</Badge></TableCell>
          <TableCell className="min-w-40"><Input aria-label={`Quotation for ${r.batch_id}`} type="number" min="0" step="0.01" disabled={r.status !== 'requested'} value={amounts[r.id] ?? String(r.quote_amount ?? '')} onChange={e => setAmounts(p => ({ ...p, [r.id]: e.target.value }))} /><Textarea aria-label={`Quotation notes for ${r.batch_id}`} disabled={r.status !== 'requested'} value={notes[r.id] ?? r.quote_notes ?? ''} onChange={e => setNotes(p => ({ ...p, [r.id]: e.target.value }))} /></TableCell>
          <TableCell><div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => { setSelected(r); setFilePage(0); }}><Eye className="mr-1 h-4 w-4" />PDF queue</Button>
            <Button size="sm" disabled={busy || r.status !== 'requested' || !amounts[r.id]?.trim()} onClick={() => void act('quote', r.clinic_id, r.batch_id, { quote_amount: Number(amounts[r.id]), quote_notes: notes[r.id] ?? '' })}><Send className="mr-1 h-4 w-4" />Send quotation email</Button>
            <Button size="sm" disabled={busy || r.status !== 'quoted'} onClick={() => void act('approve', r.clinic_id, r.batch_id)}><Check className="mr-1 h-4 w-4" />Approve extraction</Button>
          </div></TableCell>
        </TableRow>)}
        {!requests.isLoading && !requests.error && !requests.data?.data?.length && <TableRow><TableCell colSpan={6}>No extraction requests</TableCell></TableRow>}
      </TableBody></Table>
      <div className="flex items-center justify-end gap-2"><span className="text-sm">Page {page + 1}</span><Button size="icon" variant="outline" aria-label="Previous request page" disabled={!page} onClick={() => setPage(p => p - 1)}><ChevronLeft /></Button><Button size="icon" variant="outline" aria-label="Next request page" disabled={(page + 1) * 20 >= (requests.data?.count ?? 0)} onClick={() => setPage(p => p + 1)}><ChevronRight /></Button></div>
    </>}
    <Dialog open={!!selected} onOpenChange={open => !open && setSelected(null)}><DialogContent className="max-w-3xl"><DialogHeader><DialogTitle>Batch PDF queue</DialogTitle></DialogHeader>
      {files.error && <p role="alert" className="text-destructive">Could not load PDFs</p>}
      <div className="max-h-96 overflow-auto"><Table><TableHeader><TableRow><TableHead>PDF</TableHead><TableHead>Patient ID</TableHead><TableHead>Size</TableHead><TableHead>Link</TableHead></TableRow></TableHeader><TableBody>{files.data?.files?.map((f: { id: string; file_name: string; patient_code: string; file_size_bytes: number; patient_id: string | null }) => <TableRow key={f.id}><TableCell><Button variant="link" onClick={() => void invoke({ action: 'preview', ...selected, file_id: f.id }).then(x => setPreview(x.url)).catch(e => toast.error(e.message))}>{f.file_name}</Button></TableCell><TableCell>{f.patient_code}</TableCell><TableCell>{(f.file_size_bytes / 1048576).toFixed(2)} MB</TableCell><TableCell>{f.patient_id ? 'Linked' : 'Needs match'}</TableCell></TableRow>)}</TableBody></Table></div>
      <div className="flex justify-end gap-2"><Button variant="outline" disabled={!filePage} onClick={() => setFilePage(p => p - 1)}>Previous</Button><Button variant="outline" disabled={(filePage + 1) * 50 >= (files.data?.count ?? 0)} onClick={() => setFilePage(p => p + 1)}>Next</Button></div>
    </DialogContent></Dialog>
    <Dialog open={!!preview} onOpenChange={open => !open && setPreview('')}><DialogContent className="max-w-5xl"><DialogHeader><DialogTitle>Historical PDF</DialogTitle></DialogHeader><iframe title="Historical PDF preview" src={preview} className="h-[70vh] w-full border-0" /></DialogContent></Dialog>
  </section>;
}