import { useEffect, useRef, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Progress } from '@/components/ui/progress';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Switch } from '@/components/ui/switch';
import { HistoricalExtractionPanel } from '@/components/patient-profile/HistoricalExtractionPanel';
import { HistoricalImportReviewDialog } from '@/components/patient-profile/HistoricalImportReviewDialog';
import { loadClinicDoctors } from '@/lib/clinicDoctors';
import { applyUploadOutcomes, historicalPdfPath, runUploadPool, type UploadOutcome } from '@/lib/patients/historicalPdfUpload';
import { parseHistoricalFilename } from '@/lib/patients/historicalPatientMatching';
import { extractHistoricalZip } from '@/lib/patients/extractHistoricalZip';
import { searchClinicPatients } from '@/lib/patients/searchClinicPatients';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { Upload, Play, RefreshCw, Eye, ArrowLeft, ArrowRight, Loader2, Search, CheckCheck } from 'lucide-react';

type PendingFile = { id: string; file: File; uploaded: boolean; error?: string };

export function HistoricalPdfBatchUpload({ clinicId, onSaved }: { clinicId: string; onSaved?: () => void }) {
  const [pdfPreview, setPdfPreview] = useState('');
  const [doctor, setDoctor] = useState('');
  const [batch, setBatch] = useState('');
  const [files, setFiles] = useState<PendingFile[]>([]);
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [approvingAll, setApprovingAll] = useState(false);
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [completed, setCompleted] = useState(0);
  const [page, setPage] = useState(0);
  const [review, setReview] = useState<{ job: string; patient: string } | null>(null);
  const [match, setMatch] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  useEffect(() => { const t = setTimeout(() => setDebouncedSearch(search), 250); return () => clearTimeout(t); }, [search]);
  const [uploadError, setUploadError] = useState('');
  const [preparing, setPreparing] = useState(false);
  const restoreBatch = useRef(true);
  const mounted = useRef(true);

  const doctors = useQuery({ queryKey: ['pdf-import-doctors', clinicId], queryFn: () => loadClinicDoctors(clinicId) });
  const batches = useQuery({
    queryKey: ['pdf-batches', clinicId],
    queryFn: async () => {
      const { data, error } = await supabase.from('historical_pdf_batches').select('id,status,created_at,doctor_id').eq('clinic_id', clinicId).order('created_at', { ascending: false }).limit(30);
      if (error) throw error;
      return data;
    },
  });

  const rows = useQuery({
    queryKey: ['pdf-files', clinicId, batch, page],
    enabled: !!batch,
    refetchInterval: batch ? 10000 : false,
    queryFn: async () => {
      const { data, error, count } = await supabase.from('historical_pdf_files').select('id,file_name,patient_code,file_size_bytes,created_at,storage_path,patient_id,job_id,status,error_message,historical_import_jobs(status,error_message)', { count: 'exact' }).eq('batch_id', batch).order('created_at').order('id').range(page * 50, page * 50 + 49);
      if (error) throw error;
      return { data, count };
    },
  });

  // Count ready_for_review files across all pages in the current batch
  const readyTotal = useQuery({
    queryKey: ['pdf-ready-count', batch],
    enabled: !!batch,
    refetchInterval: batch ? 5000 : false,
    queryFn: async () => {
      if (!batch) return 0;
      const { count, error } = await supabase
        .from('historical_pdf_files')
        .select('id, historical_import_jobs!inner(status)', { count: 'exact', head: true })
        .eq('batch_id', batch)
        .eq('historical_import_jobs.status', 'ready_for_review');
      if (error) {
        const { data: bFiles } = await supabase
          .from('historical_pdf_files')
          .select('job_id, status, historical_import_jobs(status)')
          .eq('batch_id', batch);
        return (bFiles || []).filter(f => (f.historical_import_jobs?.status ?? f.status) === 'ready_for_review').length;
      }
      return count ?? 0;
    },
  });

  const patients = useQuery({ queryKey: ['pdf-match', clinicId, debouncedSearch], enabled: !!match, queryFn: () => searchClinicPatients(clinicId, debouncedSearch, 20) });

  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => { restoreBatch.current = true; setBatch(''); setFiles([]); setPage(0); }, [clinicId]);

  // Restore latest batch on mount if none selected
  useEffect(() => {
    if (!restoreBatch.current || !batches.data) return;
    restoreBatch.current = false;
    const latest = batches.data[0];
    if (latest) {
      setBatch(latest.id);
      if (latest.doctor_id) setDoctor(latest.doctor_id);
    }
  }, [batches.data]);

  // Auto-default doctor if doctors loaded and none currently selected
  useEffect(() => {
    if (!doctor && doctors.data && doctors.data.length > 0) {
      setDoctor(doctors.data[0].user_id);
    }
  }, [doctors.data, doctor]);

  const command = async (action: string, extra: Record<string, unknown> = {}) => {
    const { data, error } = await supabase.functions.invoke('historical-pdf-batch', { body: { action, clinic_id: clinicId, batch_id: batch, ...extra } });
    if (error || data?.error) throw new Error(data?.error || error?.message);
    return data;
  };

  const add = async (list: File[]) => {
    setBusy(true); setPreparing(true); setUploadError('');
    try {
      const expanded: File[] = [];
      for (const f of list) expanded.push(...(/\.zip$/i.test(f.name) ? await extractHistoricalZip(f) : [f]));
      const pdfs = expanded.filter(f => /\.pdf$/i.test(f.name) && f.size > 0 && f.size <= 25 * 1024 * 1024);
      if (pdfs.length !== expanded.length) toast.warning('Only nonempty PDFs up to 25 MB were added');

      // Deduplicate within the newly selected batch
      const nameSet = new Set<string>();
      const uniqueNew: File[] = [];
      for (const p of pdfs) {
        const norm = p.name.trim().toLowerCase();
        if (!nameSet.has(norm)) {
          nameSet.add(norm);
          uniqueNew.push(p);
        }
      }

      let toAdd = uniqueNew;
      // Filter out files already uploaded in this clinic if filter is enabled
      if (skipDuplicates) {
        try {
          const { data: existingRows } = await supabase
            .from('historical_pdf_files')
            .select('file_name,historical_pdf_batches!inner(clinic_id)')
            .eq('historical_pdf_batches.clinic_id',clinicId)
            .limit(1000);
          const existingNames = new Set((existingRows || []).map((r: any) => r.file_name?.trim().toLowerCase()));
          const alreadyQueued = new Set(files.map(f => f.file.name.trim().toLowerCase()));

          const filtered = uniqueNew.filter(f => {
            const norm = f.name.trim().toLowerCase();
            return !existingNames.has(norm) && !alreadyQueued.has(norm);
          });
          const skippedCount = uniqueNew.length - filtered.length;
          if (skippedCount > 0) {
            toast.info(`Filtered out ${skippedCount} file(s) that were already uploaded or queued.`);
          }
          toAdd = filtered;
        } catch (err) {
          console.warn('Could not check existing file names:', err);
          toAdd = uniqueNew;
        }
      }

      setFiles(prev => [...prev, ...toAdd.map(file => ({ id: crypto.randomUUID(), file, uploaded: false }))]);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not open files');
    } finally {
      setBusy(false); setPreparing(false);
    }
  };

  const upload = async () => {
    if (!doctor) {
      toast.warning('Please select an attending doctor before uploading.');
      return;
    }
    if (busy) return;
    setBusy(true); setUploadError(''); setCompleted(files.filter(f => f.uploaded).length);
    let id = batch;
    const outcomes = new Map<string, UploadOutcome>();
    let uploaded = files.filter(f => f.uploaded).length;
    const flush = () => {
      if (!mounted.current || !outcomes.size) return;
      const updates = new Map(outcomes); outcomes.clear();
      setFiles(prev => applyUploadOutcomes(prev, updates)); setCompleted(uploaded);
    };
    const timer = setInterval(flush, 250);
    try {
      if (!id) {
        id = crypto.randomUUID();
        await command('create', { batch_id: id, doctor_id: doctor });
        setBatch(id);
      }
      await runUploadPool(files.filter(f => !f.uploaded), async item => {
        try {
          const path = historicalPdfPath(clinicId, id, item.id);
          const { error } = await supabase.storage.from('historical-records').upload(path, item.file, { contentType: 'application/pdf', upsert: false });
          if (error && !/already exists|duplicate/i.test(error.message)) throw error;
          await command('register', { batch_id: id, files: [{ id: item.id, file_name: item.file.name, storage_path: path, patient_code: parseHistoricalFilename(item.file.name).patientIdCode }] });
          outcomes.set(item.id, { id: item.id, uploaded: true, error: undefined }); uploaded++;
        } catch (e) {
          const message = e instanceof Error ? e.message : 'Upload failed';
          outcomes.set(item.id, { id: item.id, uploaded: false, error: message });
        }
      });
      await batches.refetch(); await rows.refetch(); onSaved?.();
    } catch (e) {
      if (mounted.current) setUploadError(e instanceof Error ? e.message : 'Upload failed');
    } finally {
      clearInterval(timer); flush(); if (mounted.current) setBusy(false);
    }
  };

  const act = async (action: string, extra: Record<string, unknown> = {}) => {
    setBusy(true);
    try {
      await command(action, extra);
      await rows.refetch();
      await batches.refetch();
      if (action === 'start') {
        setFiles([]);
        toast.success('Extraction started for this batch');
      }
      if (['start', 'match'].includes(action)) onSaved?.();
      return true;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Action failed');
      return false;
    } finally {
      setBusy(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    setUploadError('');
    try {
      await Promise.all([
        batches.refetch(),
        doctors.refetch(),
        batch ? rows.refetch() : Promise.resolve(),
      ]);
      toast.success('Imports refreshed');
    } catch (e: any) {
      toast.error('Could not refresh imports');
    } finally {
      setRefreshing(false);
    }
  };

  const handleApproveAll = async () => {
    if (!batch || approvingAll) return;
    setApprovingAll(true);
    try {
      let approved = 0;
      let skipped = 0;

      // Try batch RPC first
      const { data, error } = await supabase.rpc('batch_approve_historical_pdf_batch', {
        p_batch_id: batch,
        p_override_duplicates: false,
      });

      if (!error && data) {
        approved = (data as any)?.approved ?? 0;
        skipped = (data as any)?.skipped_duplicates ?? 0;
      } else {
        // Fallback: Query all ready files across all pages in this batch
        const { data: allBatchFiles } = await supabase
          .from('historical_pdf_files')
          .select('job_id, status, historical_import_jobs(status)')
          .eq('batch_id', batch);

        const readyJobIds = (allBatchFiles || [])
          .filter(f => (f.historical_import_jobs?.status === 'ready_for_review' || f.status === 'ready_for_review') && f.job_id)
          .map(f => f.job_id as string);

        if (readyJobIds.length === 0) {
          toast.info('No ready documents found to approve.');
          return;
        }

        const { data: stagingRows } = await supabase
          .from('historical_case_sheet_staging')
          .select('id, is_duplicate')
          .in('job_id', readyJobIds)
          .is('derma_case_sheet_id', null)
          .eq('review_status', 'pending');

        for (const st of stagingRows || []) {
          if (st.is_duplicate) {
            skipped++;
            continue;
          }
          const { error: commitErr } = await supabase.rpc('commit_historical_case_sheet', {
            p_staging_id: st.id,
            p_extracted_data: null,
            p_visit_date: null,
            p_override_duplicate: false,
          });
          if (!commitErr) {
            approved++;
          }
        }

        await supabase
          .from('historical_import_jobs')
          .update({ status: 'completed', completed_at: new Date().toISOString() })
          .in('id', readyJobIds);
        await supabase
          .from('historical_pdf_files')
          .update({ status: 'completed' })
          .eq('batch_id', batch)
          .in('job_id', readyJobIds);
      }

      toast.success(`Approved ${approved} case sheet(s) across all pages!${skipped ? ` (${skipped} duplicate records preserved)` : ''}`);
      await Promise.all([rows.refetch(), batches.refetch(), readyTotal.refetch()]);
      onSaved?.();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to approve case sheets');
    } finally {
      setApprovingAll(false);
    }
  };

  const status = batches.data?.find(b => b.id === batch)?.status;
  const readyCount = rows.data?.data?.filter(f => {
    const job = f.historical_import_jobs;
    const state = job?.status ?? f.status;
    return state === 'ready_for_review';
  }).length ?? 0;
  const totalReady = (readyTotal.data ?? 0) > 0 ? readyTotal.data! : readyCount;

  return (
    <div className="space-y-4 min-w-0">
      <h2 className="text-lg font-semibold">Historical PDF imports</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Select value={doctor} onValueChange={setDoctor} disabled={busy || !!batch}>
            <SelectTrigger aria-label="Attending doctor" className={cn(!doctor && files.length > 0 && "border-amber-500 ring-1 ring-amber-500")}>
              <SelectValue placeholder="Attending doctor" />
            </SelectTrigger>
            <SelectContent>
              {doctors.data?.map(d => <SelectItem key={d.user_id} value={d.user_id}>{d.full_name}</SelectItem>)}
            </SelectContent>
          </Select>
          {!doctor && files.length > 0 && (
            <p className="text-[11px] text-amber-600 dark:text-amber-400 mt-1">Please select an attending doctor to upload</p>
          )}
        </div>
        <Select
          value={batch}
          onValueChange={v => {
            restoreBatch.current = false;
            setBatch(v);
            const foundDoc = batches.data?.find(b => b.id === v)?.doctor_id;
            if (foundDoc) setDoctor(foundDoc);
            setFiles([]);
            setCompleted(0);
            setPage(0);
          }}
          disabled={busy || files.length > 0}
        >
          <SelectTrigger aria-label="Upload batch"><SelectValue placeholder="Previous uploads" /></SelectTrigger>
          <SelectContent>
            {batches.data?.map(b => <SelectItem key={b.id} value={b.id}>{new Date(b.created_at).toLocaleString()} · {b.status}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      <div className="flex flex-wrap gap-2 items-center">
        <Input
          type="file"
          aria-label="PDF files or ZIP"
          multiple
          accept=".pdf,.zip"
          disabled={busy || (!!batch && status !== 'uploading')}
          className="max-w-md"
          onChange={e => { void add(Array.from(e.target.files ?? [])); e.target.value = ''; }}
        />
        <Button
          disabled={busy || !files.some(f => !f.uploaded)}
          onClick={upload}
        >
          <Upload className="h-4 w-4 mr-2" />Upload PDFs{files.length ? ` (${files.length})` : ''}
        </Button>
        {totalReady > 0 && (
          <Button
            variant="default"
            className="bg-emerald-600 hover:bg-emerald-700 text-white"
            disabled={busy || approvingAll || !batch}
            onClick={handleApproveAll}
          >
            {approvingAll ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <CheckCheck className="h-4 w-4 mr-2" />}
            Approve all ready ({totalReady})
          </Button>
        )}
        <Button
          variant="outline"
          disabled={busy}
          onClick={() => {
            restoreBatch.current = false;
            setFiles([]);
            setBatch('');
            setCompleted(0);
            setPage(0);
            setUploadError('');
          }}
        >
          New batch
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Refresh progress"
          disabled={busy || refreshing}
          onClick={handleRefresh}
          title="Refresh imports"
        >
          <RefreshCw className={cn("h-4 w-4", refreshing && "animate-spin")} />
        </Button>
      </div>

      <HistoricalExtractionPanel clinicId={clinicId} batchId={batch} onChanged={() => { void rows.refetch(); void batches.refetch(); }} />

      {/* Duplicate Filter Toggle */}
      <div className="flex items-center gap-2 text-xs text-muted-foreground pt-1">
        <Switch
          id="skip-duplicates-switch"
          checked={skipDuplicates}
          onCheckedChange={setSkipDuplicates}
          disabled={busy}
        />
        <label htmlFor="skip-duplicates-switch" className="cursor-pointer select-none">
          Skip already uploaded files (prevents duplicate imports for the same patient file)
        </label>
      </div>

      {files.length > 0 && (
        <div className="space-y-2">
          <span className="text-sm">Uploaded {completed} / {files.length}</span>
          <Progress value={(completed / files.length) * 100} />
        </div>
      )}
      {preparing && <p role="status" className="text-sm text-muted-foreground">Preparing PDFs…</p>}
      {batch && <p role="status" className="text-sm text-muted-foreground">{rows.data?.count ?? 0} saved PDFs · {status?.replace(/_/g, ' ') || 'Loading'}</p>}
      {(uploadError || (rows.error && !!batch) || batches.error || doctors.error) && (
        <p role="alert" className="text-sm text-destructive">{uploadError || 'Could not load imports. Refresh to retry.'}</p>
      )}
      {files.some(f => f.error) && (
        <div className="max-h-32 overflow-y-auto text-sm text-destructive">
          {files.filter(f => f.error).slice(0, 20).map(f => <p key={f.id}>{f.file.name}: {f.error}</p>)}
        </div>
      )}
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>PDF</TableHead>
            <TableHead>Patient ID / link</TableHead>
            <TableHead>Size / uploaded</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Action</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.data?.data?.map(f => {
            const job = f.historical_import_jobs;
            const state = job?.status ?? f.status;
            return (
              <TableRow key={f.id}>
                <TableCell className="max-w-64 break-words"><Button variant="link" className="h-auto whitespace-normal text-left" onClick={async () => { const {data,error} = await supabase.storage.from('historical-records').createSignedUrl(f.storage_path,300); if(error) toast.error(error.message); else setPdfPreview(data.signedUrl); }}>{f.file_name}</Button></TableCell>
                <TableCell>{f.patient_code || '—'}<div className="text-xs text-muted-foreground">{f.patient_id ? 'Linked' : 'Needs match'}</div></TableCell>
                <TableCell>{(f.file_size_bytes / 1048576).toFixed(2)} MB<div className="text-xs text-muted-foreground">{new Date(f.created_at).toLocaleDateString('en-IN')}</div></TableCell>
                <TableCell>
                  {state.replace(/_/g, ' ')}
                  {(job?.error_message || f.error_message) && (
                    <p className="max-w-64 text-xs text-destructive">{job?.error_message || f.error_message}</p>
                  )}
                </TableCell>
                <TableCell>
                  {['needs_match', 'uploaded'].includes(state) && (
                    <Button disabled={busy} size="sm" variant="outline" onClick={() => { setMatch(f.id); setSearch(''); }}>Select patient</Button>
                  )}
                  {['queued', 'running'].includes(state) && (
                    <span role="status" className="inline-flex items-center gap-1 text-sm text-muted-foreground">
                      <Loader2 className="h-4 w-4 animate-spin" />{state === 'queued' ? 'Waiting for extraction' : 'Extracting'}
                    </span>
                  )}
                  {state === 'ready_for_review' && f.job_id && f.patient_id && (
                    <Button size="sm" onClick={() => setReview({ job: f.job_id ?? '', patient: f.patient_id ?? '' })}>
                      <Eye className="h-4 w-4 mr-1" />Review
                    </Button>
                  )}
                  {['paused', 'failed'].includes(state) && f.job_id && (
                    <Button variant="outline" size="sm" disabled={busy} onClick={() => act('resume', { job_id: f.job_id })}>
                      Resume
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      {batch && (
        <div className="flex justify-end items-center gap-2 text-sm">
          <span>{rows.data?.count ?? 0} files · Page {page + 1}</span>
          <Button size="icon" variant="outline" aria-label="Previous page" disabled={page === 0} onClick={() => setPage(p => p - 1)}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <Button size="icon" variant="outline" aria-label="Next page" disabled={(page + 1) * 50 >= (rows.data?.count ?? 0)} onClick={() => setPage(p => p + 1)}>
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      )}
<Dialog open={!!pdfPreview} onOpenChange={open => !open && setPdfPreview('')}><DialogContent className="max-w-5xl"><DialogHeader><DialogTitle>Historical PDF</DialogTitle></DialogHeader><iframe title="Historical PDF preview" src={pdfPreview} className="h-[70vh] w-full border-0" /></DialogContent></Dialog>
      <Dialog open={!!match} onOpenChange={o => { if (!o) setMatch(null); }}>
        <DialogContent className="max-w-md sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Select Patient</DialogTitle>
            <DialogDescription>
              Search by name, phone, or clinic ID to match with{' '}
              {rows.data?.data?.find(f => f.id === match)?.file_name ? (
                <span className="font-semibold text-foreground">
                  {rows.data?.data?.find(f => f.id === match)?.file_name}
                </span>
              ) : 'this file'}.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                aria-label="Search patient"
                placeholder="Search by patient name, phone, or clinic ID..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="pl-9 h-9"
                autoFocus
              />
              {patients.isFetching && <Loader2 className="absolute right-3 top-2.5 h-4 w-4 animate-spin text-muted-foreground" />}
            </div>
            <div className="max-h-64 overflow-y-auto rounded-md border divide-y divide-border">
              {patients.isLoading ? (
                <div className="py-8 text-center text-xs text-muted-foreground flex items-center justify-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" /> Loading patients...
                </div>
              ) : patients.data && patients.data.length > 0 ? (
                patients.data.map(p => (
                  <button
                    key={p.id}
                    type="button"
                    disabled={busy}
                    className="w-full text-left p-3 hover:bg-muted/60 transition-colors flex items-center justify-between group cursor-pointer disabled:opacity-50"
                    onClick={async () => {
                      if (await act('match', { file_id: match, patient_id: p.id })) {
                        setMatch(null);
                        await act('start');
                      }
                    }}
                  >
                    <div className="min-w-0 pr-2">
                      <p className="text-sm font-medium text-foreground group-hover:text-primary transition-colors">
                        {p.full_name}
                      </p>
                      <div className="flex items-center gap-2 mt-0.5 text-xs text-muted-foreground">
                        {(p.clinic_patient_id || p.patient_code) && (
                          <span className="font-mono bg-muted px-1.5 py-0.5 rounded text-[11px]">
                            #{p.clinic_patient_id || p.patient_code}
                          </span>
                        )}
                        {p.phone && <span>{p.phone}</span>}
                      </div>
                    </div>
                    <Button size="sm" variant="outline" className="h-7 text-xs shrink-0 pointer-events-none">
                      Select
                    </Button>
                  </button>
                ))
              ) : (
                <div className="py-8 text-center text-xs text-muted-foreground">
                  {search.trim() ? `No patients found matching "${search}"` : 'No patients found'}
                </div>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setMatch(null)}>Cancel</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {review && <HistoricalImportReviewDialog open onOpenChange={o => { if (!o) { setReview(null); onSaved?.(); } }} jobId={review.job} patientId={review.patient} />}
    </div>
  );
}
