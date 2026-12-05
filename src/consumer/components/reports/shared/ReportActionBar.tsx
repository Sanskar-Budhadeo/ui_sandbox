import React from 'react';
import { Button } from '@/components/ui/button';
import { Loader2, RefreshCw, Sparkles, Share2, Download } from 'lucide-react';
import { renderPrintElement } from '@/utils/renderPrintElement';
import { generatePdfBlob, generateFilename } from '@/utils/pdfGenerator';
import { sharePdfBlob, describePdfShare, savePdfBlob, describePdfSave } from '@/lib/reports/savePdfFile';
import { buildConsumerProductReportPdf, type ConsumerProductCategory } from '@/lib/reports/pdf/consumerReportPdf';
import { useToast } from '@/hooks/use-toast';
import { AskMediknoButton } from '@/components/reports/medicine/AskAIButton';
import { useReportAnalyzer } from '@/hooks/useReportAnalyzer';
import { ReportExplanationDialog } from '@/components/reports/ReportExplanationDialog';
import { useState } from 'react';

interface ReportActionBarProps {
  reportId: string;
  category: 'medicine' | 'cosmetic' | 'skin' | 'hair' | 'hair_product';
  patientId?: string;
  reportName: string;
  analysisData?: any;
  onDownloadPDF?: () => Promise<void>;
  // Ask Medikno props
  showAskMedikno?: boolean;
  medicineAnalysisId?: string;
  cosmeticAnalysisId?: string;
  skinAnalysisId?: string;
  hairAnalysisId?: string;
  medicineContext?: {
    ingredients?: string[];
    warnings?: string[];
    dosageForm?: string;
    safetyScore?: number;
    hasInteractions?: boolean;
    hasGenerics?: boolean;
  };
  cosmeticContext?: {
    ingredients?: string[];
    warnings?: string[];
    skinSafetyIndex?: number;
    comedogenicRating?: number;
  };
  skinContext?: {
    overallHealthScore?: number;
    skinType?: string;
    hydrationLevel?: number;
    concerns?: string[];
    biologicalAge?: number;
  };
  hairContext?: {
    overallHealthScore?: number;
    hairType?: string;
    scalpCondition?: string;
    concerns?: string[];
  };
  // Regenerate props
  onRegenerate?: () => Promise<void>;
  isRegenerating?: boolean;
  /** Print element for client-side PDF generation */
  printElement?: React.ReactElement | null;
  /** DOM id captured for the PDF when no dedicated print element exists */
  captureTargetId?: string;
  /** Product/scan image printed in the native PDF banner. */
  imageUrl?: string | null;
  /** Patient name printed on the native PDF. */
  patientName?: string;
}

export const ReportActionBar: React.FC<ReportActionBarProps> = ({
  reportId,
  category,
  reportName,
  patientId,
  analysisData,
  onDownloadPDF,
  showAskMedikno = false,
  medicineAnalysisId,
  cosmeticAnalysisId,
  skinAnalysisId,
  hairAnalysisId,
  medicineContext,
  cosmeticContext,
  skinContext,
  hairContext,
  onRegenerate,
  isRegenerating = false,
  printElement = null,
  captureTargetId,
  imageUrl,
  patientName,
}) => {
  const { isAnalyzing, analysisResult, existingAnalysis, analyzeReport } = useReportAnalyzer();
  const [showExplanation, setShowExplanation] = useState(false);
  const [isSharing, setIsSharing] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const { toast } = useToast();

  const PRODUCT_CATEGORIES: ConsumerProductCategory[] = ['medicine', 'cosmetic', 'hair_product', 'skin', 'hair'];
  const nativeCategory = PRODUCT_CATEGORIES.includes(category as ConsumerProductCategory)
    ? (category as ConsumerProductCategory)
    : null;
  const canBuildNative = !!nativeCategory && !!analysisData;

  const canShare = !!printElement || !!captureTargetId || canBuildNative;

  /**
   * Produce the PDF for this report.
   *
   * Product scans are typeset natively from the analysis row (fixed A4 layout,
   * real text, measured page breaks) so alignment never depends on the phone's
   * viewport. Screen capture stays as the fallback for reports that only exist
   * as rendered markup.
   */
  const buildPdf = async (): Promise<{ blob: Blob; filename: string }> => {
    const filename = generateFilename(patientName || reportName, 'Report');

    if (canBuildNative) {
      try {
        const native = await buildConsumerProductReportPdf({
          category: nativeCategory!,
          reportName,
          analysis: analysisData,
          imageUrl,
          patientName,
          reportId,
        });
        if (native?.blob) return { blob: native.blob, filename };
      } catch (err) {
        console.error('Native report PDF failed, falling back to capture:', err);
      }
    }

    let cleanup: (() => void) | null = null;
    try {
      let node: HTMLElement | null = null;
      if (printElement) {
        const rendered = await renderPrintElement(printElement);
        node = rendered.container;
        cleanup = rendered.cleanup;
      } else if (captureTargetId) {
        node = document.getElementById(captureTargetId);
      }
      if (!node) throw new Error('Report content is still loading. Please try again.');
      const blob = await generatePdfBlob(node, filename);
      if (!blob) throw new Error('Could not generate the PDF');
      return { blob, filename };
    } finally {
      cleanup?.();
    }
  };

  const handleDownloadPdf = async () => {
    setIsDownloading(true);
    try {
      // Native-typeset PDF first; a custom handler is only a fallback.
      if (onDownloadPDF && !canBuildNative) {
        await onDownloadPDF();
        return;
      }
      const { blob, filename } = await buildPdf();
      const result = await savePdfBlob(blob, filename);
      toast({
        title: result.ok ? 'PDF ready' : 'Download failed',
        description: describePdfSave(result, filename),
        variant: result.ok ? undefined : 'destructive',
      });
    } catch (err: any) {
      toast({
        title: 'Download failed',
        description: err?.message || 'Could not generate this PDF.',
        variant: 'destructive',
      });
    } finally {
      setIsDownloading(false);
    }
  };

  // Share the report as a real PDF through the OS share sheet (WhatsApp, mail,
  // Files...). No server-side WhatsApp send is involved.
  const handleSharePdf = async () => {
    setIsSharing(true);
    try {
      const { blob, filename } = await buildPdf();
      const result = await sharePdfBlob(blob, filename, reportName, `${reportName} — Medikno report`);
      const message = describePdfShare(result, reportName);
      if (message) {
        toast({
          title: message.title,
          description: message.description,
          variant: message.failed ? 'destructive' : undefined,
        });
      }
    } catch (err: any) {
      toast({
        title: 'Share failed',
        description: err?.message || 'Could not share this report.',
        variant: 'destructive',
      });
    } finally {
      setIsSharing(false);
    }
  };

  const handleAnalyze = async () => {
    if (analysisResult || existingAnalysis) {
      setShowExplanation(true);
      return;
    }

    const reportData = {
      id: reportId,
      category,
      name: reportName,
      score: analysisData?.overall_health_score || analysisData?.safety_score || 75,
      createdAt: analysisData?.created_at || new Date().toISOString(),
      ...analysisData
    };

    await analyzeReport(reportData);
    setShowExplanation(true);
  };

  const explanation = analysisResult?.explanation || existingAnalysis?.explanation_text;
  const hasExistingAnalysis = !!(analysisResult || existingAnalysis);

  // Determine which analysis ID to use for Ask Medikno
  const analysisId = medicineAnalysisId || cosmeticAnalysisId || skinAnalysisId || hairAnalysisId;
  const context = medicineContext || cosmeticContext || skinContext || hairContext;

  return (
    <>
      <div
        className="fixed left-0 right-0 bottom-0 z-30 bg-card/95 backdrop-blur-sm border-t border-border px-3 pt-2.5 print:hidden"
        // KAN-67: keep a normal gap below the buttons; the old inline style
        // dropped it to 0 on phones without a notch, so buttons hugged the edge.
        style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
      >
        <div className="flex items-center justify-center max-w-lg mx-auto gap-2">
          {/* Ask Medikno - Icon only */}
          {showAskMedikno && analysisId && (
            <AskMediknoButton
              productName={reportName}
              medicineAnalysisId={medicineAnalysisId}
              cosmeticAnalysisId={cosmeticAnalysisId}
              skinAnalysisId={skinAnalysisId}
              hairAnalysisId={hairAnalysisId}
              category={category}
              context={context}
              iconOnly={true}
            />
          )}
          
          {/* Analyze Report Button with Icon */}
          <Button 
            onClick={handleAnalyze}
            variant="default"
            size="sm"
            disabled={isAnalyzing}
            className="gap-1.5"
          >
            {isAnalyzing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            <span className="hidden xs:inline">
              {isAnalyzing ? 'Analyzing...' : (hasExistingAnalysis ? 'View AI insights' : 'Ask AI')}
            </span>
          </Button>
          
          {/* Icon-only buttons group */}
          <div className="flex gap-1.5">
            {/* Native share as PDF */}
            {canShare && (
              <Button
                onClick={handleSharePdf}
                size="sm"
                variant="outline"
                disabled={isSharing}
                title="Share report as PDF"
                aria-label="Share report as PDF"
                className="px-2.5"
              >
                {isSharing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Share2 className="h-4 w-4" />
                )}
              </Button>
            )}

            {/* Download as PDF */}
            {(canShare || onDownloadPDF) && (
              <Button
                onClick={handleDownloadPdf}
                size="sm"
                variant="outline"
                disabled={isDownloading}
                title="Download report as PDF"
                aria-label="Download report as PDF"
                className="px-2.5"
              >
                {isDownloading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Download className="h-4 w-4" />
                )}
              </Button>
            )}

            {/* Regenerate Button */}
            {onRegenerate && (
              <Button 
                onClick={onRegenerate} 
                size="sm" 
                variant="outline"
                disabled={isRegenerating}
                title="Refresh Analysis"
                className="px-2.5"
              >
                {isRegenerating ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <RefreshCw className="h-4 w-4" />
                )}
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Analysis Explanation Dialog */}
      {explanation && (
        <ReportExplanationDialog
          isOpen={showExplanation}
          onClose={() => setShowExplanation(false)}
          explanation={explanation}
          reportName={reportName}
        />
      )}
    </>
  );
};
