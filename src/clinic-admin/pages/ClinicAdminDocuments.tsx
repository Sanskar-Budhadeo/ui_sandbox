import { useDeferredValue, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { FileText, Upload, Search, Download, Eye, Loader2, ScanLine, RefreshCw } from 'lucide-react';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import { useLookupValues } from '@/hooks/useLookupValues';
import { openDocumentInNewTab } from '@/lib/storage/viewDocument';
import { resolveStorageUrl } from '@/lib/storage/resolveStorageUrl';
import { searchClinicPatients } from '@/lib/patients/searchClinicPatients';
import PatientDocumentUploadDialog from '@/components/patient-profile/PatientDocumentUploadDialog';
import { DocumentOcrProvider, DocumentOcrAction, OcrBatchStatus } from '@/components/patient-profile/components/DocumentOcr';
import { TabPager } from '@/components/patient-profile/components/TabListControls';
import { toast } from 'sonner';
import { z } from 'zod';

const Page = z.object({ total: z.number(), rows: z.array(z.object({
  id: z.string(), patient_id: z.string(), document_name: z.string(), document_type: z.string().nullable(), document_category: z.string().nullable(),
  file_url: z.string().nullable(), mime_type: z.string().nullable(), created_at: z.string(), patient_name: z.string().nullable(), doctor_name: z.string().nullable(), extraction_status: z.string(),
})) });
export default function ClinicAdminDocuments() {
  const { clinicId } = useClinicAdminAuth();
  const client = useQueryClient();
  const { data: categories = [] } = useLookupValues('document_category');
  const [search, setSearch] = useState('');
  const searchValue = useDeferredValue(search);
  const [type, setType] = useState('all');
  const [category, setCategory] = useState('all');
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);
  const [pickPatient, setPickPatient] = useState(false);
  const [patientSearch, setPatientSearch] = useState('');
  const [patientId, setPatientId] = useState<string | null>(null);
  const [downloading, setDownloading] = useState<string | null>(null);
  const documents = useQuery({ queryKey: ['clinic-admin-documents', clinicId, searchValue, type, category, status, page], enabled: !!clinicId,
    queryFn: async () => {
      if (!clinicId) return { total: 0, rows: [] };
      const { data, error } = await supabase.rpc('patient_documents_ocr_page', { p_clinic_id: clinicId, p_search: searchValue.trim(), p_type: type, p_category: category, p_status: status, p_page: page });
      if (error) throw error;
      return Page.parse(data);
    },
  });
  const patients = useQuery({ queryKey: ['document-upload-patients', clinicId, patientSearch], enabled: !!clinicId && pickPatient,
    queryFn: () => clinicId ? searchClinicPatients(clinicId, patientSearch, 20) : Promise.resolve([]),
  });
  const rows = documents.data?.rows ?? [];
  const refresh = () => { void documents.refetch(); void client.invalidateQueries({ queryKey: ['ocr-overview'] }); void client.invalidateQueries({ queryKey: ['document-ocr'] }); };
  const download = async (doc: typeof rows[number]) => {
    setDownloading(doc.id);
    try {
      const url = await resolveStorageUrl(doc.file_url);
      if (!url) throw new Error('File unavailable.');
      const response = await fetch(url);
      if (!response.ok) throw new Error('Download unavailable.');
      const blobUrl = URL.createObjectURL(await response.blob());
      const link = document.createElement('a'); link.href = blobUrl; link.download = doc.document_name; link.click();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
    } catch { toast.error('Could not download document.'); }
    finally { setDownloading(null); }
  };
  return <DocumentOcrProvider clinicId={clinicId ?? undefined} documentIds={rows.map(doc => doc.id)}><div className="space-y-4">
    <div className="flex flex-wrap justify-between items-center gap-3 rounded-xl border border-stone-200 bg-[#FEFEFD] px-4 py-3"><h2 className="text-base font-semibold text-slate-900">Patient documents</h2><div className="flex flex-wrap items-center gap-2">
      <Button variant="outline" size="sm" className="border-stone-200 bg-white" asChild><Link to="/clinic-admin/documents/casesheet-scan"><ScanLine className="h-4 w-4 mr-2" />Scan case sheet</Link></Button>
      <Button size="sm" className="bg-slate-900 hover:bg-slate-800 text-white" disabled={!clinicId} onClick={() => setPickPatient(true)}><Upload className="h-4 w-4 mr-2" />Upload documents</Button>
      <Button variant="ghost" size="icon" title="Refresh documents" aria-label="Refresh documents" onClick={refresh}><RefreshCw className="h-4 w-4" /></Button>
    </div></div>
    <OcrBatchStatus clinicId={clinicId ?? undefined} admin />
    <div className="flex flex-wrap gap-2.5 rounded-xl border border-stone-200 bg-[#FCFCFB] p-3">
      <div className="relative flex-1 min-w-[180px]"><Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" /><Input aria-label="Search patient documents" maxLength={200} placeholder="Document, patient or doctor…" value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} className="pl-9" /></div>
      <Select value={type} onValueChange={v => { setType(v); setPage(1); }}><SelectTrigger aria-label="Document type" className="w-36"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All types</SelectItem><SelectItem value="pdf">PDF</SelectItem><SelectItem value="image">Image</SelectItem><SelectItem value="document">Document</SelectItem></SelectContent></Select>
      <Select value={category} onValueChange={v => { setCategory(v); setPage(1); }}><SelectTrigger aria-label="Document category" className="w-44"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All categories</SelectItem>{categories.map(c => <SelectItem key={c.value_code} value={c.value_code}>{c.value_label}</SelectItem>)}</SelectContent></Select>
      <Select value={status} onValueChange={v => { setStatus(v); setPage(1); }}><SelectTrigger aria-label="OCR status" className="w-44"><SelectValue /></SelectTrigger><SelectContent>{[['all','All OCR statuses'],['not_started','Not scanned'],['pending','Queued'],['processing','Extracting'],['completed','OCR ready'],['failed','Failed'],['uncertain','Needs review'],['skipped','Unreadable']].map(([value,label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent></Select>
    </div>
    {!clinicId ? <p>Select a clinic to view documents.</p> : documents.isLoading ? <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin" /></div> : documents.error ? <div role="alert" className="text-destructive">Patient documents could not be loaded. <Button variant="outline" onClick={() => documents.refetch()}>Retry</Button></div> : !rows.length ? <p className="py-8 text-center text-muted-foreground">No documents found.</p> : <div className="space-y-2">{rows.map(doc => <Card key={doc.id} className="card-minimal"><CardContent className="flex flex-wrap items-center gap-3 p-3">
      <FileText className="h-4 w-4 shrink-0 text-muted-foreground" /><div className="flex-1 min-w-[150px]"><p className="text-sm font-medium break-all">{doc.document_name}</p><p className="text-xs text-muted-foreground break-words">{doc.patient_name || 'Patient'}{doc.doctor_name ? ` · Dr. ${doc.doctor_name}` : ''} · {format(new Date(doc.created_at), 'dd MMM yyyy')}</p></div>
      <Badge variant="outline" className="capitalize">{doc.document_category?.replace(/_/g,' ') || 'Document'}</Badge><div className="flex items-center gap-1">
        {(doc.document_type === 'pdf' || doc.document_type === 'image' || doc.mime_type === 'application/pdf' || doc.mime_type?.startsWith('image/')) && <DocumentOcrAction clinicId={clinicId} documentId={doc.id} name={doc.document_name} />}
        <Button aria-label={`View ${doc.document_name}`} title="View original document" variant="ghost" size="icon" disabled={!doc.file_url} onClick={() => { const win = window.open('about:blank','_blank'); void openDocumentInNewTab(doc, win); }}><Eye className="h-4 w-4" /></Button>
        <Button aria-label={`Download ${doc.document_name}`} title="Download original document" variant="ghost" size="icon" disabled={!doc.file_url || downloading===doc.id} onClick={() => download(doc)}>{downloading===doc.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}</Button>
      </div>
    </CardContent></Card>)}</div>}
    <TabPager currentPage={page} pageSize={20} totalItems={documents.data?.total ?? 0} onPageChange={setPage} />
    <Dialog open={pickPatient} onOpenChange={setPickPatient}><DialogContent><DialogHeader><DialogTitle>Choose patient</DialogTitle></DialogHeader><Input aria-label="Search clinic patients" placeholder="Patient name, phone or clinic ID…" value={patientSearch} onChange={e => setPatientSearch(e.target.value)} />{patients.isLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : patients.error ? <p role="alert">Patients could not be loaded. <Button variant="outline" onClick={() => patients.refetch()}>Retry</Button></p> : <div className="max-h-72 overflow-auto">{patients.data?.map(patient => <Button key={patient.id} variant="ghost" className="w-full justify-start h-auto py-3 whitespace-normal text-left" onClick={() => { setPatientId(patient.id); setPickPatient(false); }}>{patient.full_name}{patient.clinic_patient_id ? ` · ${patient.clinic_patient_id}` : ''}</Button>)}{!patients.data?.length && <p className="text-sm text-muted-foreground py-4">No matching patients.</p>}</div>}</DialogContent></Dialog>
    {clinicId && patientId && <PatientDocumentUploadDialog open onOpenChange={open => { if (!open) setPatientId(null); }} patientId={patientId} clinicId={clinicId} onSaved={refresh} />}
  </div></DocumentOcrProvider>;
}
