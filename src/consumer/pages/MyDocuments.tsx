import { useFamily } from '@/consumer/context/FamilyContext';
import React, { useState, useEffect, useRef } from 'react';
import { FileText, Image, File, Download, Eye, Calendar, Search, FolderOpen, Upload, X, Loader2, Pill, ClipboardList } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
// Dialog primitives no longer needed; using ConsumerSheet for both upload + preview
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { format, formatDistanceToNowStrict } from 'date-fns';
import { motion, AnimatePresence } from 'framer-motion';
import { MobileCard, MobileEmptyState } from '@/components/ui/mobile-card';
import { MobilePageTemplate, MobilePageSkeleton } from '@/components/mobile/MobilePageTemplate';
import { PullToRefresh } from '@/components/mobile/PullToRefresh';
import { AnimatedListItem } from '@/components/mobile/AnimatedListItem';
import { ExpandableText } from '@/components/ui/expandable-text';
import { SafeHtml } from '@/components/ui/SafeMarkdown';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { v4 as uuidv4 } from 'uuid';
import { UploadDocumentSheet } from '@/consumer/components/UploadDocumentSheet';
import { ConsumerSheet } from '@/consumer/components/ConsumerSheet';

interface PatientDocument {
  id: string;
  document_name: string;
  document_type: string;
  document_category: string;
  file_url: string | null;
  created_at: string | null;
  description: string | null;
  is_external?: boolean;
  // For inline content (prescriptions/reports)
  _source?: 'patient_documents' | 'prescriptions' | 'clinical_reports';
  _html_content?: string | null;
}

const categoryLabels: Record<string, string> = {
  general: 'General',
  prescription: 'Prescriptions',
  external_report: 'Reports',
  clinical_report: 'Clinical Reports',
  clinical_photo: 'Photos',
  consent: 'Consent',
  lab_result: 'Lab Results',
  imaging: 'Imaging'
};

const categoryIcons: Record<string, React.ReactNode> = {
  prescription: <Pill className="h-4 w-4" />,
  clinical_report: <ClipboardList className="h-4 w-4" />,
  clinical_photo: <Image className="h-4 w-4" />,
  lab_result: <FileText className="h-4 w-4" />,
  imaging: <Image className="h-4 w-4" />,
  general: <File className="h-4 w-4" />,
  external_report: <FileText className="h-4 w-4" />,
  consent: <FileText className="h-4 w-4" />
};

const categoryColors: Record<string, string> = {
  prescription: 'bg-category-medicine/10 text-category-medicine',
  clinical_report: 'bg-category-cosmetic/10 text-category-cosmetic',
  clinical_photo: 'bg-category-skin/10 text-category-skin',
  lab_result: 'bg-scoring-excellent/10 text-scoring-excellent',
  imaging: 'bg-category-cosmetic/10 text-category-cosmetic',
  general: 'bg-muted text-muted-foreground',
  external_report: 'bg-scoring-average/10 text-scoring-average',
  consent: 'bg-category-hair/10 text-category-hair'
};

// Upload categories for consumer
const uploadCategories = [
  { value: 'lab_result', label: 'Lab Results' },
  { value: 'external_report', label: 'External Reports' },
  { value: 'imaging', label: 'Imaging (X-Ray, MRI, CT)' },
  { value: 'general', label: 'General' }
];

const allowedMimeTypes = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp'
];

const maxFileSize = 10 * 1024 * 1024; // 10MB

const MyDocuments: React.FC = () => {
  const { user } = useAuth();
  const { activePatientId } = useFamily();
  const viewId = activePatientId || user?.id;
  const [documents, setDocuments] = useState<PatientDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [previewDocument, setPreviewDocument] = useState<PatientDocument | null>(null);
  const PAGE_SIZE = 10;
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  
  // Upload state
  const [showUploadDialog, setShowUploadDialog] = useState(false);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadCategory, setUploadCategory] = useState('lab_result');
  const [uploadDescription, setUploadDescription] = useState('');
  const [isUploading, setIsUploading] = useState(false);

  useEffect(() => {
    if (user?.id) {
      loadDocuments();
    }
  }, [user?.id, viewId]);

  const loadDocuments = async () => {
    if (!user?.id) return;

    try {
      setLoading(true);

      // Fetch from all three sources in parallel
      const [docsResult, rxResult, reportsResult] = await Promise.all([
        // 1. Patient documents (self-uploaded + doctor-uploaded)
        supabase
          .from('patient_documents')
          .select('id, document_name, document_type, document_category, file_url, created_at, description, is_external')
          .eq('patient_id', viewId!)
          .eq('is_active', true)
          .order('created_at', { ascending: false }),

        // 2. Prescriptions
        supabase
          .from('prescriptions')
          .select('id, prescription_number, created_at, prescription_html')
          .eq('patient_id', viewId!)
          .order('created_at', { ascending: false }),

        // 3. Clinical reports
        supabase
          .from('clinical_reports')
          .select('id, created_at, report_html, report_metadata')
          .eq('patient_id', viewId!)
          .eq('is_active', true)
          .order('created_at', { ascending: false }),
      ]);

      // Map patient_documents
      const docs: PatientDocument[] = (docsResult.data || []).map(d => ({
        ...d,
        _source: 'patient_documents' as const,
      }));

      // Map prescriptions
      const rxDocs: PatientDocument[] = (rxResult.data || []).map(rx => ({
        id: rx.id,
        document_name: rx.prescription_number || `Prescription - ${format(new Date(rx.created_at!), 'MMM d, yyyy')}`,
        document_type: 'prescription',
        document_category: 'prescription',
        file_url: null,
        created_at: rx.created_at,
        description: null,
        _source: 'prescriptions' as const,
        _html_content: rx.prescription_html || null,
      }));

      // Map clinical reports
      const reportDocs: PatientDocument[] = (reportsResult.data || []).map(r => ({
        id: r.id,
        document_name: `Clinical Report - ${format(new Date(r.created_at), 'MMM d, yyyy')}`,
        document_type: 'report',
        document_category: 'clinical_report',
        file_url: null,
        created_at: r.created_at,
        description: null,
        _source: 'clinical_reports' as const,
        _html_content: r.report_html || null,
      }));

      // Merge and sort by date descending
      const merged = [...docs, ...rxDocs, ...reportDocs].sort((a, b) => {
        const dateA = a.created_at ? new Date(a.created_at).getTime() : 0;
        const dateB = b.created_at ? new Date(b.created_at).getTime() : 0;
        return dateB - dateA;
      });

      setDocuments(merged);
    } catch (error) {
      console.error('Error loading documents:', error);
      toast.error('Failed to load documents');
    } finally {
      setLoading(false);
    }
  };

  const filteredDocuments = documents.filter(doc => {
    const matchesSearch = doc.document_name.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategory === 'all' || doc.document_category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const hasMore = filteredDocuments.length > visibleCount;
  const visibleDocuments = filteredDocuments.slice(0, visibleCount);

  // Reset visible window when filters/search/dataset change
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [searchQuery, selectedCategory, documents.length]);

  // Lazy auto-load via IntersectionObserver
  useEffect(() => {
    if (!hasMore) return;
    const el = sentinelRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisibleCount((c) => Math.min(c + PAGE_SIZE, filteredDocuments.length));
        }
      },
      { rootMargin: '200px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [hasMore, filteredDocuments.length]);

  const categories = ['all', ...new Set(documents.map(d => d.document_category))];
  const categoryOptions = categories.map(cat => ({
    value: cat,
    label: cat === 'all' ? 'All' : categoryLabels[cat] || cat,
    emoji: cat === 'all' ? '📁' : undefined
  }));

  const getDocumentIcon = (doc: PatientDocument) => {
    const icon = categoryIcons[doc.document_category];
    if (icon) return icon;
    if (doc.document_type === 'image') return <Image className="h-5 w-5" />;
    if (doc.document_type === 'pdf') return <FileText className="h-5 w-5" />;
    return <File className="h-5 w-5" />;
  };

  const handleDownload = async (doc: PatientDocument) => {
    if (!doc.file_url) return;
    window.open(doc.file_url, '_blank');
  };

  const handlePreview = (doc: PatientDocument) => {
    // For inline content (prescriptions/reports), always open preview
    if (doc._source === 'prescriptions' || doc._source === 'clinical_reports') {
      setPreviewDocument(doc);
      return;
    }
    if (doc.document_type === 'image' || doc.document_type === 'pdf') {
      setPreviewDocument(doc);
    } else if (doc.file_url) {
      handleDownload(doc);
    }
  };

  // Upload handlers
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!allowedMimeTypes.includes(file.type)) {
      toast.error('Invalid file type. Please upload PDF, JPG, PNG, or WebP files.');
      return;
    }

    if (file.size > maxFileSize) {
      toast.error('File too large. Maximum size is 10MB.');
      return;
    }

    setUploadFile(file);
  };

  const resetUploadState = () => {
    setUploadFile(null);
    setUploadCategory('lab_result');
    setUploadDescription('');
    setShowUploadDialog(false);
  };

  const handleUpload = async () => {
    if (!uploadFile || !user?.id) return;

    setIsUploading(true);

    try {
      const fileExt = uploadFile.name.split('.').pop()?.toLowerCase() || 'pdf';
      const documentId = uuidv4();
      const filePath = `patient-documents/${user.id}/${documentId}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from('scans')
        .upload(filePath, uploadFile, {
          cacheControl: '3600',
          upsert: false,
          contentType: uploadFile.type
        });

      if (uploadError) {
        throw new Error(`Upload failed: ${uploadError.message}`);
      }

      const { data: urlData } = supabase.storage
        .from('scans')
        .getPublicUrl(filePath);

      if (!urlData?.publicUrl) {
        throw new Error('Failed to get file URL');
      }

      let documentType = 'other';
      if (uploadFile.type.startsWith('image/')) {
        documentType = 'image';
      } else if (uploadFile.type === 'application/pdf') {
        documentType = 'pdf';
      }

      const { error: dbError } = await supabase
        .from('patient_documents')
        .insert({
          id: documentId,
          patient_id: viewId,
          doctor_id: null,
          document_name: uploadFile.name,
          document_type: documentType,
          document_category: uploadCategory,
          file_url: urlData.publicUrl,
          file_size: uploadFile.size,
          mime_type: uploadFile.type,
          description: uploadDescription || null,
          is_external: true,
          is_active: true
        });

      if (dbError) {
        throw new Error(`Database error: ${dbError.message}`);
      }

      toast.success('Document uploaded successfully!');
      resetUploadState();
      loadDocuments();
    } catch (error: any) {
      console.error('Upload error:', error);
      toast.error(error.message || 'Failed to upload document');
    } finally {
      setIsUploading(false);
    }
  };

  // Stats calculations
  const prescriptionCount = documents.filter(d => d.document_category === 'prescription').length;
  const reportCount = documents.filter(d => d.document_category === 'clinical_report').length;
  const labResultCount = documents.filter(d => d.document_category === 'lab_result').length;
  const otherCount = Math.max(documents.length - prescriptionCount - reportCount - labResultCount, 0);

  const lastDateFor = (predicate: (d: PatientDocument) => boolean) => {
    const found = documents.find(d => predicate(d) && !!d.created_at);
    return found?.created_at
      ? formatDistanceToNowStrict(new Date(found.created_at), { addSuffix: false })
      : null;
  };

  const folders = [
    {
      key: 'prescription',
      label: 'Prescriptions',
      count: prescriptionCount,
      lastAt: lastDateFor(d => d.document_category === 'prescription'),
      icon: <Pill className="h-5 w-5" />,
      accentClass: 'bg-category-medicine-light text-category-medicine',
    },
    {
      key: 'clinical_report',
      label: 'Reports',
      count: reportCount,
      lastAt: lastDateFor(d => d.document_category === 'clinical_report'),
      icon: <ClipboardList className="h-5 w-5" />,
      accentClass: 'bg-category-cosmetic-light text-category-cosmetic',
    },
    {
      key: 'lab_result',
      label: 'Lab Results',
      count: labResultCount,
      lastAt: lastDateFor(d => d.document_category === 'lab_result'),
      icon: <FileText className="h-5 w-5" />,
      accentClass: 'bg-category-skin-light text-category-skin',
    },
    {
      key: 'other',
      label: 'Other',
      count: otherCount,
      lastAt: lastDateFor(d => !['prescription', 'clinical_report', 'lab_result'].includes(d.document_category)),
      icon: <FolderOpen className="h-5 w-5" />,
      accentClass: 'bg-category-hair-light text-category-hair',
    },
  ];

  const isFolderActive = (key: string) =>
    key === 'other'
      ? !['all', 'prescription', 'clinical_report', 'lab_result'].includes(selectedCategory)
      : selectedCategory === key;

  const handleFolderTap = (key: string) => {
    if (key === 'other') {
      // Cycle through remaining categories or back to all
      const otherCats = Array.from(new Set(documents.map(d => d.document_category)))
        .filter(c => !['prescription', 'clinical_report', 'lab_result'].includes(c));
      if (otherCats.length === 0) return;
      const currentIdx = otherCats.indexOf(selectedCategory);
      const next = currentIdx === -1 ? otherCats[0] : (currentIdx + 1 < otherCats.length ? otherCats[currentIdx + 1] : 'all');
      setSelectedCategory(next);
      return;
    }
    setSelectedCategory(prev => (prev === key ? 'all' : key));
  };

  return (
    <MobilePageTemplate loading={false} animateContent={false}>
      <PullToRefresh onRefresh={async () => { await loadDocuments(); }}>
      {/* Search */}
      <motion.div 
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative mb-4"
      >
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search documents..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-10 h-11 rounded-xl border-border/50 bg-muted/40"
        />
      </motion.div>

      {/* Folder Grid (2x2) — also acts as category filter */}
      <motion.div 
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.05 }}
        className="grid grid-cols-2 gap-2.5 sm:gap-3 mb-5"
      >
        {folders.map((f) => {
          const active = isFolderActive(f.key);
          return (
            <motion.button
              key={f.key}
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={() => handleFolderTap(f.key)}
              aria-pressed={active}
              aria-label={`${f.label} (${f.count})`}
              className={cn(
                "text-left rounded-2xl border bg-card p-3.5 sm:p-4 transition-all",
                "min-h-[112px] touch-manipulation select-none",
                "border-border hover:border-foreground/20",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/60",
                active && "ring-2 ring-foreground/80 border-transparent shadow-sm"
              )}
            >
              <div className="flex items-center justify-between mb-2">
                <div className={cn(
                  "w-11 h-11 rounded-xl flex items-center justify-center shrink-0",
                  f.accentClass
                )}>
                  {f.icon}
                </div>
                <span className="text-2xl font-bold text-foreground leading-none tabular-nums">{f.count}</span>
              </div>
              <div className="text-sm font-semibold text-foreground truncate">{f.label}</div>
              <div className="text-[11px] text-muted-foreground mt-0.5 truncate">
                {f.lastAt ? `Last: ${f.lastAt} ago` : 'No items yet'}
              </div>
            </motion.button>
          );
        })}
      </motion.div>

      {/* Recent header */}
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-sm font-semibold text-foreground">
          {selectedCategory === 'all' ? 'Recent' : (categoryLabels[selectedCategory] || 'Documents')}
        </h2>
        <span className="text-xs text-muted-foreground">
          {filteredDocuments.length} of {documents.length}
        </span>
      </div>

      {/* Documents List */}
      {loading ? (
        <MobilePageSkeleton rows={3} />
      ) : filteredDocuments.length === 0 ? (
        <MobileEmptyState
          icon={<File className="h-12 w-12" />}
          title={searchQuery || selectedCategory !== 'all'
            ? 'No documents match your search'
            : 'No documents yet'}
          description="Upload your lab reports, X-rays, and other health documents. Prescriptions and clinical reports from your doctor visits will also appear here."
          action={
            <Button onClick={() => setShowUploadDialog(true)} className="mt-4">
              <Upload className="h-4 w-4 mr-2" />
              Upload Document
            </Button>
          }
        />
      ) : (
        <motion.div 
          className="space-y-3 pb-24"
          initial="hidden"
          animate="visible"
          variants={{
            hidden: { opacity: 0 },
            visible: { opacity: 1, transition: { staggerChildren: 0.05 } }
          }}
        >
          {visibleDocuments.map((doc, index) => (
            <AnimatedListItem key={`${doc._source || 'doc'}-${doc.id}`} index={index}>
              <MobileCard variant="interactive" onClick={() => handlePreview(doc)}>
                <div className="flex items-center gap-3">
                  <div className={cn(
                    "w-11 h-11 rounded-xl flex items-center justify-center shrink-0",
                    categoryColors[doc.document_category] || 'bg-muted text-muted-foreground'
                  )}>
                    {getDocumentIcon(doc)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <ExpandableText 
                      text={doc.document_name}
                      maxLines={1}
                      textClassName="font-medium text-foreground text-sm"
                    />
                    <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                      <Badge 
                        variant="secondary" 
                        className={cn(
                          "text-xs h-5 border-0",
                          categoryColors[doc.document_category] || 'bg-muted'
                        )}
                      >
                        {categoryLabels[doc.document_category] || doc.document_category}
                      </Badge>
                      {doc.is_external && (
                        <Badge variant="outline" className="text-xs h-5">
                          Uploaded
                        </Badge>
                      )}
                      {doc.created_at && (
                        <span className="text-xs text-muted-foreground flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          {format(new Date(doc.created_at), 'MMM d')}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex gap-1.5 shrink-0">
                    <motion.div whileTap={{ scale: 0.9 }}>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Preview document"
                        className="h-10 w-10 rounded-xl touch-manipulation"
                        onClick={(e) => { e.stopPropagation(); handlePreview(doc); }}
                      >
                        <Eye className="h-4 w-4 text-muted-foreground" />
                      </Button>
                    </motion.div>
                    {doc.file_url && (
                      <motion.div whileTap={{ scale: 0.9 }}>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label="Download document"
                          className="h-10 w-10 rounded-xl touch-manipulation"
                          onClick={(e) => { e.stopPropagation(); handleDownload(doc); }}
                        >
                          <Download className="h-4 w-4 text-muted-foreground" />
                        </Button>
                      </motion.div>
                    )}
                  </div>
                </div>
              </MobileCard>
            </AnimatedListItem>
          ))}

          {hasMore && (
            <div ref={sentinelRef} className="pt-2 flex flex-col items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  setVisibleCount((c) => Math.min(c + PAGE_SIZE, filteredDocuments.length))
                }
                className="rounded-xl"
              >
                <Loader2 className="h-3.5 w-3.5 mr-2 animate-spin opacity-60" />
                Load more
              </Button>
              <span className="text-[11px] text-muted-foreground">
                Showing {Math.min(visibleCount, filteredDocuments.length)} of {filteredDocuments.length}
              </span>
            </div>
          )}
        </motion.div>
      )}
      </PullToRefresh>

      {/* Preview Sheet */}
      <ConsumerSheet
        open={!!previewDocument}
        onOpenChange={(o) => !o && setPreviewDocument(null)}
        title={previewDocument?.document_name}
        desktopMaxWidth="sm:max-w-4xl"
        bodyClassName="!p-0"
      >
        {/* Inline HTML content for prescriptions/reports */}
        {previewDocument?._html_content && (
          <SafeHtml
            content={previewDocument._html_content}
            className="prose prose-sm max-w-none p-4 overflow-x-auto"
          />
        )}
        {/* Image preview */}
        {previewDocument?.document_type === 'image' && previewDocument.file_url && (
          <img
            src={previewDocument.file_url}
            alt={previewDocument.document_name}
            className="w-full h-auto"
          />
        )}
        {/* PDF preview */}
        {previewDocument?.document_type === 'pdf' && previewDocument.file_url && (
          <iframe
            src={previewDocument.file_url}
            className="w-full h-[72dvh] min-h-[480px] border-0"
            title={previewDocument.document_name}
          />
        )}
        {/* No content fallback */}
        {!previewDocument?._html_content && !previewDocument?.file_url && (
          <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
            <FileText className="h-12 w-12 mb-3" />
            <p className="text-sm">No preview available for this document.</p>
          </div>
        )}
      </ConsumerSheet>

      {/* Upload Sheet (mobile bottom sheet / desktop dialog) */}
      <UploadDocumentSheet
        open={showUploadDialog}
        onOpenChange={(open) => {
          if (!open) resetUploadState();
          setShowUploadDialog(open);
        }}
        file={uploadFile}
        category={uploadCategory}
        description={uploadDescription}
        isUploading={isUploading}
        categories={uploadCategories}
        onFileSelect={handleFileSelect}
        onClearFile={() => setUploadFile(null)}
        onCategoryChange={setUploadCategory}
        onDescriptionChange={setUploadDescription}
        onUpload={handleUpload}
        onCancel={resetUploadState}
      />

      {/* Floating Upload Button */}
      <motion.button
        type="button"
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 1, scale: 1 }}
        whileTap={{ scale: 0.92 }}
        onClick={() => setShowUploadDialog(true)}
        aria-label="Upload document"
        aria-haspopup="dialog"
        style={{ bottom: 'calc(5rem + env(safe-area-inset-bottom))' }}
        className="fixed right-4 z-40 w-14 h-14 rounded-full bg-foreground text-background shadow-xl shadow-foreground/20 flex items-center justify-center touch-manipulation active:scale-95 transition-transform lg:hidden"
      >
        <Upload className="h-5 w-5" />
      </motion.button>
    </MobilePageTemplate>
  );
};

export default MyDocuments;
