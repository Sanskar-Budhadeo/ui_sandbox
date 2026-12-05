import { useState } from 'react';
import { generatePdfBlob, generateFilename } from '@/utils/pdfGenerator';
import { savePdfBlob, describePdfSave } from '@/lib/reports/savePdfFile';
import { toast } from '@/hooks/use-toast';

export const usePdfDownload = () => {
  const [isGenerating, setIsGenerating] = useState(false);

  const downloadPdf = async (
    contentElement: HTMLElement,
    patientName: string,
    reportType: 'Facial' | 'Hair' | 'Targeted_Skin'
  ) => {
    setIsGenerating(true);
    
    try {
      const filename = generateFilename(patientName, reportType);

      const blob = await generatePdfBlob(contentElement, filename);
      if (!blob) throw new Error('Could not generate the PDF');

      // Native apps cannot use the anchor-download trick, so route through
      // the Filesystem-aware saver and report where the file really landed.
      const result = await savePdfBlob(blob, filename);
      toast({
        title: result.ok ? "PDF saved" : "Download failed",
        description: describePdfSave(result, filename),
        variant: result.ok ? undefined : "destructive",
      });
    } catch (error) {
      console.error('Error downloading PDF:', error);
      toast({
        title: "Download Failed",
        description: "There was an error generating the PDF. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  return {
    downloadPdf,
    isGenerating,
  };
};
