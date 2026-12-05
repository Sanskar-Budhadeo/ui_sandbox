import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { queueDocumentOcr } from '@/lib/patients/documentOcr';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ScanText, Loader2, Copy, AlertTriangle, Play, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { z } from 'zod';

type OcrRow = { document_id: string; status: string; extraction_error: string | null };
const Context = createContext<{ rows: OcrRow[]; failed: boolean; refresh: () => void }>({ rows: [], failed: false, refresh: () => {} });
export function DocumentOcrProvider({ clinicId, documentIds, children }: { clinicId?: string; documentIds: string[]; children: ReactNode }) {
  const ids = [...documentIds].sort();
  const query = useQuery({ queryKey: ['document-ocr', clinicId, ids], enabled: !!clinicId && ids.length > 0,
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase.from('patient_document_ocr').select('document_id,status,extraction_error').eq('clinic_id', clinicId).in('document_id', ids);
      if (error) throw error;
      return data ?? [];
    }, refetchInterval: query => query.state.data?.some(r => ['pending', 'processing'].includes(r.status)) ? 5000 : false,
  });
  return <Context.Provider value={{ rows: query.data ?? [], failed: !!query.error, refresh: () => { void query.refetch(); } }}>{children}</Context.Provider>;
}

export function DocumentOcrAction({ clinicId, documentId, name }: { clinicId?: string; documentId: string; name: string }) {
  const context = useContext(Context);
  const row = context.rows.find(r => r.document_id === documentId);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const client = useQueryClient();
  useEffect(() => { setOpen(false); }, [clinicId, documentId]);
  const text = useQuery({ queryKey: ['document-ocr-text', clinicId, documentId], enabled: open && !!clinicId && row?.status === 'completed',
    queryFn: async () => {
      if (!clinicId) throw new Error('Select a clinic.');
      const { data, error } = await supabase.from('patient_document_ocr').select('extracted_text,extracted_at').eq('clinic_id', clinicId).eq('document_id', documentId).eq('status', 'completed').single();
      if (error) throw error;
      return data;
    },
  });
  const pending = row && ['pending', 'processing'].includes(row.status);
  const start = async () => {
    if (!clinicId) return;
    setBusy(true);
    try { await queueDocumentOcr(clinicId, [documentId]); await client.invalidateQueries({ queryKey: ['document-ocr'] }); await client.invalidateQueries({ queryKey: ['ocr-overview'] }); setOpen(false); toast.success('Text extraction queued.'); }
    catch (error) { toast.error(error instanceof Error ? error.message : 'Could not queue this document.'); }
    finally { setBusy(false); }
  };
  return <>
    <Button variant="ghost" size="icon" className={`h-8 w-8 shrink-0 ${row?.status === 'completed' ? 'text-scoring-excellent' : row && !pending ? 'text-scoring-average' : 'text-muted-foreground'}`} disabled={!clinicId || !!pending || context.failed} aria-label={`${pending ? 'Extracting text' : row?.status === 'completed' ? 'View OCR text' : 'Extract text'}: ${name}`} title={context.failed ? 'OCR status unavailable' : pending ? 'Text extraction queued / running' : row?.status === 'completed' ? 'View OCR text' : row ? 'Review scan / retry' : 'Extract text'} onClick={event => { event.stopPropagation(); setOpen(true); }}>
      {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : row && row.status !== 'completed' ? <AlertTriangle className="h-4 w-4" /> : <ScanText className="h-4 w-4" />}
    </Button>
    <Dialog open={open} onOpenChange={setOpen}><DialogContent className="max-w-3xl max-h-[85vh] flex flex-col" onClick={event => event.stopPropagation()}>
      <DialogHeader><DialogTitle className="break-all">OCR · {name}</DialogTitle></DialogHeader>
      {row?.status === 'completed' ? <>
        <p className="text-xs text-muted-foreground">OCR transcription · Verify clinical details against the original file.</p>
        {text.isLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : text.error ? <div role="alert">Text could not be loaded. <Button variant="outline" onClick={() => text.refetch()}>Retry</Button></div> : <pre className="whitespace-pre-wrap break-words overflow-auto text-sm border-y border-border py-4 max-h-[55vh]">{text.data?.extracted_text}</pre>}
        <Button variant="outline" className="self-end gap-2" disabled={!text.data?.extracted_text} onClick={async () => { try { await navigator.clipboard.writeText(text.data?.extracted_text ?? ''); toast.success('OCR text copied'); } catch { toast.error('Could not copy text.'); } }}><Copy className="h-4 w-4" />Copy text</Button>
      </> : <>
        <p className="text-sm">{row?.extraction_error || 'Extract text from this file in the background. The original document is kept unchanged.'}</p>
        <p className="text-xs text-muted-foreground">Uses AI credits. An uncertain or failed scan is repeated only when you request it.</p>
        <Button disabled={busy} onClick={start} className="self-end gap-2">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ScanText className="h-4 w-4" />}{row ? 'Retry extraction' : 'Extract text'}</Button>
      </>}
    </DialogContent></Dialog>
  </>;
}

const Overview = z.object({ total: z.number(), completed: z.number(), pending: z.number(), failed: z.number(), job: z.object({
  id: z.string(), status: z.string(), total: z.number(), finished: z.number(), completed: z.number(), pause_reason: z.string().nullable(), lease_until: z.string().nullable(),
}).nullable() });
export function OcrBatchStatus({ clinicId, admin = false }: { clinicId?: string; admin?: boolean }) {
  const client = useQueryClient();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const previous = useRef<{ id: string; status: string } | null>(null);
  useEffect(() => { previous.current = null; }, [clinicId]);
  const query = useQuery({ queryKey: ['ocr-overview', clinicId], enabled: !!clinicId,
    queryFn: async () => {
      if (!clinicId) throw new Error('Select a clinic.');
      const { data, error } = await supabase.rpc('patient_ocr_overview', { p_clinic_id: clinicId });
      if (error) throw error;
      return Overview.parse(data);
    }, refetchInterval: query => ['queued', 'running', 'waiting'].includes(query.state.data?.job?.status ?? '') ? 5000 : false,
  });
  const job = query.data?.job;
  useEffect(() => {
    if (job && previous.current?.id === job.id && previous.current.status !== job.status) {
      if (job.status === 'completed') toast.success(`OCR finished: ${job.completed} extracted; ${job.total - job.completed} need review.`);
      if (job.status === 'paused') toast.error(job.pause_reason || 'OCR batch paused.');
      void client.invalidateQueries({ queryKey: ['document-ocr'] });
      void client.invalidateQueries({ queryKey: ['clinic-admin-documents'] });
    }
    previous.current = job ? { id: job.id, status: job.status } : null;
  }, [job?.id, job?.status, job?.completed, job?.total, job?.pause_reason, client]);
  const start = async (resume = false) => {
    if (!clinicId) return;
    setBusy(true);
    try {
      const result = resume && job ? await supabase.rpc('resume_patient_ocr', { p_job_id: job.id }) : await supabase.rpc('start_patient_ocr_batch', { p_clinic_id: clinicId });
      if (result.error) throw result.error;
      setConfirm(false); await query.refetch(); toast.success(resume ? 'Remaining files queued; uncertain files are not repeated.' : 'Patient file extraction queued.');
      void client.invalidateQueries({ queryKey: ['document-ocr'] });
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Could not start OCR.'); }
    finally { setBusy(false); }
  };
  if (!clinicId) return null;
  if (query.error) return <p role="alert" className="text-sm text-destructive">OCR progress unavailable. <Button variant="ghost" onClick={() => query.refetch()}><RefreshCw className="h-4 w-4 mr-2" />Retry</Button></p>;
  if (!admin && !job) return null;
  const stalled = job?.status === 'running' && !!job.lease_until && new Date(job.lease_until).getTime() < Date.now();
  return <section className="border-y border-border py-4 space-y-3">
    <div className="flex flex-wrap justify-between items-center gap-3"><div><h3 className="font-medium">Patient file OCR</h3>{admin && query.data && <p className="text-sm text-muted-foreground">{query.data.total} files · {query.data.completed} extracted · {query.data.pending} not scanned · {query.data.failed} need review</p>}</div>
      {admin && <Button variant="outline" disabled={busy || !query.data?.pending || !!job && ['queued', 'running', 'paused', 'waiting'].includes(job.status)} onClick={() => setConfirm(true)} className="gap-2"><ScanText className="h-4 w-4" />Scan existing files</Button>}
    </div>
    {job && <div className="space-y-2"><p className="text-sm">{job.status === 'completed' ? `Finished · ${job.completed} extracted · ${job.total - job.completed} need review` : `${stalled ? 'Scan interrupted' : job.status === 'paused' ? 'Paused' : job.status === 'waiting' ? 'Waiting for current batch' : 'Extracting'} · ${job.finished} / ${job.total} files`}</p><Progress value={job.total ? job.finished / job.total * 100 : 100} className="h-1.5" />{job.pause_reason && <p role="alert" className="text-sm text-destructive">{job.pause_reason}</p>}{(job.status === 'paused' || stalled) && <Button variant="outline" disabled={busy} onClick={() => start(true)} className="gap-2"><Play className="h-4 w-4" />Resume remaining files</Button>}</div>}
    <Dialog open={confirm} onOpenChange={setConfirm}><DialogContent><DialogHeader><DialogTitle>Scan existing patient files?</DialogTitle></DialogHeader><p className="text-sm">Up to 200 unscanned PDFs and images will be processed in this batch. Original files remain unchanged. Scanning uses AI credits.</p><Button disabled={busy} onClick={() => start()} className="gap-2">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ScanText className="h-4 w-4" />}Start batch OCR</Button></DialogContent></Dialog>
  </section>;
}