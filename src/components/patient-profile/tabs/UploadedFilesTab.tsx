import { DocumentOcrProvider, DocumentOcrAction, OcrBatchStatus } from '../components/DocumentOcr';
import { useClinic } from '@/hooks/useClinic';
import { resolveStorageUrl } from '@/lib/storage/resolveStorageUrl';
import { isHtmlDocument, openDocumentInNewTab, fetchDocumentHtml } from '@/lib/storage/viewDocument';
/**
 * Patient profile → Documents → "Uploads".
 *
 * Lists everything stored against the patient in `patient_documents`, including
 * the scanned historical case sheets created by the bulk OCR importer. Private
 * files (stored as a bucket path) are opened through a short-lived signed URL.
 * HTML documents (such as submitted intake forms) are parsed and rendered cleanly.
 */
import { useState, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { TabPager } from '../components/TabListControls';
import HistoricalImportUploadDialog from '../HistoricalImportUploadDialog';
import PatientDocumentUploadDialog from '../PatientDocumentUploadDialog';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { supabase } from '@/integrations/supabase/client';
import { Eye, ExternalLink, FileText, Image as ImageIcon, Loader2, Printer, RefreshCw, ScanLine, Download, Upload } from 'lucide-react';

interface Props {
  patientId: string;
}

interface DocumentRow {
  id: string;
  document_name: string;
  document_type: string | null;
  document_category: string | null;
  file_url: string | null;
  mime_type: string | null;
  description: string | null;
  source: string | null;
  created_at: string;
}

const CATEGORY_LABEL: Record<string, string> = {
  historical_case_sheet: 'Historical case sheet',
  general: 'General',
  lab: 'Lab report',
  prescription: 'Prescription',
  prior_prescription: 'Prior prescription',
  consent: 'Consent',
  intake_form: 'Intake form',
};

interface PreviewDocState {
  id: string;
  document_name: string;
  document_category?: string | null;
  created_at: string;
  signedUrl: string;
  isHtml: boolean;
  htmlContent?: string;
  isImage: boolean;
  isPdf: boolean;
}

export default function UploadedFilesTab({ patientId }: Props) {
  const [openingTab, setOpeningTab] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState<string | null>(null);
  const [previewDoc, setPreviewDoc] = useState<PreviewDocState | null>(null);
  const { clinic } = useClinic();
  const clinicId = clinic?.id;
  const [opening, setOpening] = useState<string | null>(null);
  const [showScanDialog, setShowScanDialog] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);
  const pageSize = 10;
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const { data, error, isLoading, refetch, isFetching } = useQuery({
    queryKey: ['patientUploadedDocuments', patientId, clinicId, search, category, from, to, sort, page],
    enabled: !!patientId && !!clinicId,
    queryFn: async (): Promise<{ rows: DocumentRow[]; total: number }> => {
      if (!clinicId) return { rows: [], total: 0 };
      let query = supabase.from('patient_documents')
        .select(
          'id, document_name, document_type, document_category, file_url, mime_type, description, source, created_at',
          { count: 'exact' },
        )
        .eq('patient_id', patientId).eq('clinic_id', clinicId)
        .eq('is_active', true);
      if (category !== 'all') query = query.eq('document_category', category);
      if (search.trim()) query = query.ilike('document_name', `%${search.trim().replace(/[%_\\]/g, '\\$&')}%`);
      if (from) query = query.gte('created_at', new Date(`${from}T00:00:00`).toISOString());
      if (to) {
        const end = new Date(`${to}T00:00:00`);
        end.setDate(end.getDate() + 1);
        query = query.lt('created_at', end.toISOString());
      }
      const { data, count, error } = await query
        .order('created_at', { ascending: sort === 'oldest' })
        .order('id', { ascending: true })
        .range((page - 1) * pageSize, page * pageSize - 1);
      if (error) throw error;
      return { rows: (data ?? []) as DocumentRow[], total: count ?? 0 };
    },
  });

  const rows = data?.rows ?? [];
  const total = data?.total ?? 0;

  const handleDownload = async (row: DocumentRow) => {
    setOpening(row.id);
    try {
      const url = await resolveStorageUrl(row.file_url);
      if (!url) throw new Error('File unavailable');
      const response = await fetch(url);
      if (!response.ok) throw new Error('Download unavailable');
      const blobUrl = URL.createObjectURL(await response.blob());
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = row.document_name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
    } catch {
      toast.error('Could not download document. Please try again.');
    } finally {
      setOpening(null);
    }
  };

  const handlePreview = async (row: DocumentRow) => {
    if (!row.file_url) return;
    setPreviewLoading(row.id);
    try {
      const signedUrl = await resolveStorageUrl(row.file_url);
      if (!signedUrl) {
        toast.error('This file could not be found in storage.');
        return;
      }
      const isHtml = isHtmlDocument(row);
      const isImage = (row.mime_type ?? '').startsWith('image/') || row.document_type === 'image';
      const isPdf =
        row.mime_type === 'application/pdf' ||
        row.document_type === 'pdf' ||
        (row.file_url || '').toLowerCase().includes('.pdf');

      let htmlContent: string | undefined;
      if (isHtml) {
        try {
          htmlContent = await fetchDocumentHtml(signedUrl, row.document_name);
        } catch (fetchErr) {
          console.error('Failed to load document content:', fetchErr);
        }
      }

      setPreviewDoc({
        id: row.id,
        document_name: row.document_name,
        document_category: row.document_category,
        created_at: row.created_at,
        signedUrl,
        isHtml,
        htmlContent,
        isImage,
        isPdf,
      });
    } catch (err) {
      console.error('Failed to preview document', err);
      toast.error('Could not preview document.');
    } finally {
      setPreviewLoading(null);
    }
  };

  const handleOpenInNewTab = async (row: DocumentRow) => {
    if (!row.file_url) return;
    const win = window.open('about:blank', '_blank');
    setOpeningTab(row.id);
    try {
      await openDocumentInNewTab(row, win);
    } finally {
      setOpeningTab(null);
    }
  };

  const handlePrintPreview = () => {
    if (previewDoc?.isHtml && iframeRef.current?.contentWindow) {
      iframeRef.current.contentWindow.focus();
      iframeRef.current.contentWindow.print();
    } else if (previewDoc?.signedUrl) {
      window.open(previewDoc.signedUrl, '_blank');
    }
  };

  return (
    <DocumentOcrProvider clinicId={clinicId} documentIds={rows.map(row => row.id)}>
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-body-sm text-muted-foreground">
          {total} uploaded record{total === 1 ? '' : 's'}
        </p>
        <div className="flex items-center gap-2">
          <Button size="sm" className="gap-1.5" disabled={!clinicId} onClick={() => setUploadOpen(true)}><Upload className="h-3.5 w-3.5" />Upload file / photo</Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowScanDialog(true)}
            disabled={!clinicId}
            className="gap-1.5 text-xs"
          >
            <Upload className="h-3.5 w-3.5" />
            Upload historical files
          </Button>
          <Button variant="ghost" size="sm" onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </div>

      <OcrBatchStatus clinicId={clinicId} />
      <div className="flex flex-wrap items-end gap-2 border-b border-border pb-4">
        <Input aria-label="Search documents" placeholder="Search document name…" value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} className="w-full sm:w-60" />
        <Select value={category} onValueChange={v => { setCategory(v); setPage(1); }}>
          <SelectTrigger aria-label="Document category" className="w-full sm:w-48"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="all">All categories</SelectItem>{Object.entries(CATEGORY_LABEL).map(([key, label]) => <SelectItem key={key} value={key}>{label}</SelectItem>)}</SelectContent>
        </Select>
        <label className="text-xs text-muted-foreground space-y-1">Uploaded from<Input aria-label="Uploaded from" type="date" value={from} max={to || undefined} onChange={e => { setFrom(e.target.value); setPage(1); }} /></label>
        <label className="text-xs text-muted-foreground space-y-1">Uploaded to<Input aria-label="Uploaded to" type="date" value={to} min={from || undefined} onChange={e => { setTo(e.target.value); setPage(1); }} /></label>
        <Select value={sort} onValueChange={v => { setSort(v); setPage(1); }}><SelectTrigger aria-label="Document order" className="w-40"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="newest">Newest first</SelectItem><SelectItem value="oldest">Oldest first</SelectItem></SelectContent></Select>
      </div>
      {!clinicId && <p className="py-6 text-sm text-muted-foreground">Select a clinic to view this patient's documents.</p>}
      {isLoading && clinicId && <div role="status" aria-label="Loading documents" className="flex h-40 items-center justify-center"><Loader2 className="h-5 w-5 animate-spin text-primary" /></div>}
      {error && <div role="alert" className="py-6 text-sm text-destructive">Documents could not be loaded. <Button variant="outline" size="sm" onClick={() => refetch()}>Retry</Button></div>}
      {clinicId && !isLoading && !error && !rows.length && <p className="py-8 text-center text-sm text-muted-foreground">No uploaded records found{search || category !== 'all' || from || to ? ' for these filters' : ' for this patient'}.</p>}

      <div className="space-y-2">
        {rows.map((row) => {
          const isImage = (row.mime_type ?? '').startsWith('image/') || row.document_type === 'image';
          const isScan = row.source === 'casesheet_scan' || row.document_category === 'historical_case_sheet';
          return (
            <Card key={row.id} className="card-minimal">
              <CardContent className="flex flex-wrap items-center justify-between gap-3 p-3">
                <div className="flex min-w-0 items-center gap-3">
                  {isScan ? (
                    <ScanLine className="h-4 w-4 shrink-0 text-primary" />
                  ) : isImage ? (
                    <ImageIcon className="h-4 w-4 shrink-0 text-muted-foreground" />
                  ) : (
                    <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
                  )}
                  <div className="min-w-0">
                    <p className="break-all text-body-sm font-medium">{row.document_name}</p>
                    <p className="truncate text-body-xs text-muted-foreground">
                      {new Date(row.created_at).toLocaleDateString()}
                      {row.description ? ` · ${row.description}` : ''}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {(isImage || row.document_type === 'pdf' || row.mime_type === 'application/pdf') && <DocumentOcrAction clinicId={clinicId} documentId={row.id} name={row.document_name} />}
                  <Badge variant="outline" className="text-body-xs">
                    {CATEGORY_LABEL[row.document_category ?? ''] ?? row.document_category ?? 'Document'}
                  </Badge>
                  <Button
                    variant="outline"
                    size="sm"
                    title="Preview document"
                    disabled={!row.file_url || previewLoading === row.id}
                    onClick={() => handlePreview(row)}
                    className="h-8 gap-1.5 text-xs px-2.5"
                  >
                    {previewLoading === row.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <>
                        <Eye className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">Preview</span>
                      </>
                    )}
                  </Button>
                  <Button variant="ghost" size="icon" className="h-8 w-8" title="Download document" aria-label={`Download ${row.document_name}`} disabled={!row.file_url || opening === row.id} onClick={() => handleDownload(row)}>{opening === row.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}</Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    title="Open in new window"
                    disabled={!row.file_url || openingTab === row.id}
                    onClick={() => handleOpenInNewTab(row)}
                    className="h-8 w-8 p-0"
                  >
                    {openingTab === row.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <ExternalLink className="h-3.5 w-3.5" />
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
      <TabPager currentPage={page} pageSize={pageSize} totalItems={total} onPageChange={setPage} />

      <Dialog open={!!previewDoc} onOpenChange={(open) => { if (!open) setPreviewDoc(null); }}>
        <DialogContent className="max-w-4xl max-h-[92vh] flex flex-col p-4 sm:p-6">
          <DialogHeader className="pb-3 border-b flex flex-row items-center justify-between gap-4">
            <div className="min-w-0">
              <DialogTitle className="text-base sm:text-lg font-semibold truncate">
                {previewDoc?.document_name}
              </DialogTitle>
              <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground">
                {previewDoc?.created_at && (
                  <span>Uploaded {new Date(previewDoc.created_at).toLocaleDateString()}</span>
                )}
                {previewDoc?.document_category && (
                  <Badge variant="outline" className="text-[10px]">
                    {CATEGORY_LABEL[previewDoc.document_category] ?? previewDoc.document_category}
                  </Badge>
                )}
              </div>
            </div>
          </DialogHeader>

          <div className="flex-1 overflow-auto min-h-[420px] max-h-[68vh] my-2 bg-muted/20 rounded-md border flex items-center justify-center">
            {previewDoc?.isHtml ? (
              <iframe
                ref={iframeRef}
                srcDoc={previewDoc.htmlContent || '<p style="padding:20px;color:#666;">No content available</p>'}
                title={previewDoc.document_name}
                className="w-full h-full min-h-[500px] border-0 rounded bg-background shadow-sm"
                sandbox="allow-same-origin allow-popups"
              />
            ) : previewDoc?.isImage ? (
              <img
                src={previewDoc.signedUrl}
                alt={previewDoc.document_name}
                className="max-h-[65vh] max-w-full object-contain rounded p-2"
              />
            ) : (
              <iframe
                src={previewDoc?.signedUrl}
                title={previewDoc?.document_name}
                className="w-full h-full min-h-[500px] border-0 rounded bg-background"
              />
            )}
          </div>

          <DialogFooter className="pt-2 border-t flex items-center justify-between sm:justify-between w-full">
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handlePrintPreview}
                className="gap-1.5 text-xs"
              >
                <Printer className="h-3.5 w-3.5" />
                Print / Save PDF
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  if (previewDoc) {
                    const win = window.open('about:blank', '_blank');
                    openDocumentInNewTab({
                      file_url: previewDoc.signedUrl,
                      document_name: previewDoc.document_name,
                      mime_type: previewDoc.isHtml ? 'text/html' : undefined,
                      document_category: previewDoc.document_category,
                    }, win);
                  }
                }}
                className="gap-1.5 text-xs"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Open in New Tab
              </Button>
            </div>
            <Button variant="secondary" size="sm" onClick={() => setPreviewDoc(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <HistoricalImportUploadDialog
        open={showScanDialog}
        onOpenChange={setShowScanDialog}
        patientId={patientId}
        clinicId={clinicId}
        onSubmitted={() => { setPage(1); refetch(); }}
      />
      {clinicId && <PatientDocumentUploadDialog open={uploadOpen} onOpenChange={setUploadOpen} patientId={patientId} clinicId={clinicId} onSaved={() => { setPage(1); refetch(); }} />}
    </div>
    </DocumentOcrProvider>
  );
}
