/**
 * In-app preview for uploaded (or about-to-be-uploaded) template documents.
 * PDFs render in an embedded viewer; Word files are converted to HTML pages
 * with mammoth so the clinic can check the layout before saving.
 */
import { useCallback, useEffect, useState } from 'react';
import { Download, FileText, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { LetterheadMarginAdjuster } from '@/components/templates/LetterheadMarginAdjuster';

export interface DocumentPreviewSource {
  /** Local file selected in the uploader (preview before saving). */
  file?: File | null;
  /** Already-stored file — resolved to a signed URL. */
  filePath?: string | null;
  fileName: string;
  fileType?: string | null;
}

interface DocumentTemplatePreviewProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  source: DocumentPreviewSource | null;
  /** Resolver for stored files. */
  getSignedUrl?: (filePath: string) => Promise<string | null>;
  title?: string;
  /** Letterhead artwork: show the A4 print-margin adjuster instead of a plain view. */
  letterheadMode?: boolean;
  /** Margins already saved for this letterhead. */
  margins?: { top: number; bottom: number; left: number; right: number } | null;
  /** Persist the adjusted margins (enables the Save button). */
  onSaveMargins?: (margins: {
    top: number;
    bottom: number;
    left: number;
    right: number;
  }) => Promise<unknown> | void;
  savingMargins?: boolean;
}


const isPdf = (name: string, type?: string | null) =>
  /\.pdf$/i.test(name) || type === 'application/pdf';
const isDocx = (name: string) => /\.docx$/i.test(name);
const isImage = (name: string, type?: string | null) =>
  /\.(png|jpe?g|webp|gif|svg)$/i.test(name) || !!type?.startsWith('image/');

export function DocumentTemplatePreview({
  open,
  onOpenChange,
  source,
  getSignedUrl,
  title,
  letterheadMode,
  margins,
  onSaveMargins,
  savingMargins,
}: DocumentTemplatePreviewProps) {
  const [loading, setLoading] = useState(false);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [html, setHtml] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);


  const reset = useCallback(() => {
    setPdfUrl(null);
    setImageUrl(null);
    setHtml(null);
    setError(null);
    setDownloadUrl(null);
  }, []);

  useEffect(() => {
    if (!open || !source) return;
    let objectUrl: string | null = null;
    let cancelled = false;

    const run = async () => {
      reset();
      setLoading(true);
      try {
        const { file, filePath, fileName, fileType } = source;

        if (file) {
          objectUrl = URL.createObjectURL(file);
          if (!cancelled) setDownloadUrl(objectUrl);
          if (isPdf(fileName, fileType || file.type)) {
            if (!cancelled) setPdfUrl(objectUrl);
          } else if (isImage(fileName, fileType || file.type)) {
            if (!cancelled) setImageUrl(objectUrl);
          } else if (isDocx(fileName)) {
            const buffer = await file.arrayBuffer();
            const mammoth = await import('mammoth');
            const result = await mammoth.convertToHtml({ arrayBuffer: buffer });
            if (!cancelled) setHtml(result.value);
          } else if (!cancelled) {
            setError('Legacy .doc files cannot be previewed in the browser — download to review.');
          }
          return;
        }

        if (!filePath || !getSignedUrl) {
          setError('Nothing to preview.');
          return;
        }
        const url = await getSignedUrl(filePath);
        if (!url) {
          setError('Could not open the file.');
          return;
        }
        if (!cancelled) setDownloadUrl(url);
        if (isPdf(fileName, fileType)) {
          if (!cancelled) setPdfUrl(url);
        } else if (isImage(fileName, fileType)) {
          if (!cancelled) setImageUrl(url);
        } else if (isDocx(fileName)) {
          const response = await fetch(url);
          const buffer = await response.arrayBuffer();
          const mammoth = await import('mammoth');
          const result = await mammoth.convertToHtml({ arrayBuffer: buffer });
          if (!cancelled) setHtml(result.value);
        } else if (!cancelled) {
          setError('Legacy .doc files cannot be previewed in the browser — download to review.');
        }

      } catch (e) {
        console.error('Template preview failed', e);
        if (!cancelled) setError('Preview failed. You can still download the document.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    run();
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [open, source, getSignedUrl, reset]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[92vh] w-[96vw] max-w-4xl flex-col overflow-hidden">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-heading-sm">
            <FileText className="h-4 w-4 text-primary" />
            {title || source?.fileName || 'Document preview'}
          </DialogTitle>
          <DialogDescription className="text-body-xs">
            {letterheadMode
              ? 'Adjust the header and footer space until the sample content sits centred inside the letterhead, then test print.'
              : 'Review the pages below before saving or activating this template.'}
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 overflow-auto rounded-xl border border-border bg-muted/30">
          {loading ? (
            <div className="flex h-64 items-center justify-center gap-2 text-body-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Rendering preview…
            </div>
          ) : letterheadMode && (imageUrl || pdfUrl) ? (
            <LetterheadMarginAdjuster
              url={(imageUrl || pdfUrl)!}
              isPdf={!imageUrl && !!pdfUrl}
              templateKey={source?.filePath || source?.fileName}
              initialMargins={margins ?? undefined}
              onSave={onSaveMargins}
              saving={savingMargins}
            />
          ) : imageUrl ? (
            <div className="flex justify-center bg-background p-4">
              <img
                src={imageUrl}
                alt={source?.fileName || 'Template preview'}
                className="max-h-[70vh] w-auto rounded-md border border-border object-contain"
              />
            </div>
          ) : pdfUrl ? (
            <iframe title="Template preview" src={pdfUrl} className="h-[70vh] w-full bg-background" />
          ) : html ? (
            <article
              className="prose prose-sm mx-auto max-w-none bg-background p-6 text-foreground"
              // Rendered from the clinic's own uploaded document
              dangerouslySetInnerHTML={{ __html: html }}
            />
          ) : (
            <div className="flex h-48 items-center justify-center p-6 text-center text-body-sm text-muted-foreground">
              {error || 'No preview available.'}
            </div>
          )}

        </div>

        <div className="flex justify-end gap-2">
          {downloadUrl ? (
            <Button
              variant="outline"
              onClick={() => {
                const a = document.createElement('a');
                a.href = downloadUrl;
                a.download = source?.fileName || 'template';
                a.click();
              }}
            >
              <Download className="mr-1.5 h-4 w-4" /> Download
            </Button>
          ) : null}
          <Button onClick={() => onOpenChange(false)}>Close</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
