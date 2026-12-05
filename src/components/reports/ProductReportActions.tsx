import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Download, Loader2, Share2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import {
  savePdfBlob,
  describePdfSave,
  sharePdfBlob,
  describePdfShare,
} from '@/lib/reports/savePdfFile';

interface ProductReportActionsProps {
  /** DOM id of the element to rasterise into the PDF. */
  targetId?: string;
  /** Used for the generated filename and the share sheet title. */
  title: string;
  className?: string;
}

/**
 * Download / share actions for product (medicine & cosmetic) analysis reports.
 * The PDF is produced client-side from the rendered report so the shared file
 * matches exactly what the user sees on screen.
 */
export const ProductReportActions: React.FC<ProductReportActionsProps> = ({
  targetId = 'analysis-report',
  title,
  className = '',
}) => {
  const [busy, setBusy] = useState<'download' | 'share' | null>(null);
  const { toast } = useToast();

  const safeName = `${(title || 'report').replace(/[^\w\s-]/g, '').replace(/\s+/g, '_')}_analysis.pdf`;

  const buildBlob = async (): Promise<Blob> => {
    const element = document.getElementById(targetId);
    if (!element) throw new Error('Report content is still loading. Please try again.');

    const html2pdf = (await import('html2pdf.js')).default as any;
    return html2pdf()
      .set({
        margin: [8, 8, 8, 8],
        filename: safeName,
        image: { type: 'jpeg', quality: 0.95 },
        html2canvas: { scale: 2, useCORS: true, backgroundColor: '#ffffff' },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
        pagebreak: { mode: ['css', 'legacy'] },
      })
      .from(element)
      .outputPdf('blob');
  };

  const handleDownload = async () => {
    setBusy('download');
    try {
      const blob = await buildBlob();
      const result = await savePdfBlob(blob, safeName);
      toast({
        title: result.ok ? 'Report saved' : 'Download failed',
        description: describePdfSave(result, safeName),
        variant: result.ok ? undefined : 'destructive',
      });
    } catch (e: any) {
      toast({
        title: 'Download failed',
        description: e?.message || 'Could not generate the PDF.',
        variant: 'destructive',
      });
    } finally {
      setBusy(null);
    }
  };

  const handleShare = async () => {
    setBusy('share');
    try {
      const blob = await buildBlob();
      const result = await sharePdfBlob(blob, safeName, title, `${title} — analysis report`);
      const message = describePdfShare(result, safeName);
      if (message) {
        toast({
          title: message.title,
          description: message.description,
          variant: message.failed ? 'destructive' : undefined,
        });
      }
    } catch (e: any) {
      toast({
        title: 'Share failed',
        description: e?.message || 'Could not share the report.',
        variant: 'destructive',
      });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className={`flex items-center gap-2 print:hidden ${className}`}>
      <Button variant="outline" size="sm" onClick={handleDownload} disabled={busy !== null} className="gap-1.5">
        {busy === 'download' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
        Download PDF
      </Button>
      <Button variant="outline" size="sm" onClick={handleShare} disabled={busy !== null} className="gap-1.5">
        {busy === 'share' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Share2 className="h-4 w-4" />}
        Share
      </Button>
    </div>
  );
};

export default ProductReportActions;
