import React, { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { Loader2, FileText, Download, Printer, Edit, Image, Sparkles } from 'lucide-react';

import { UnavailableMedicinesDialog, type UnavailableMedicine } from '@/shared/components/prescriptions/UnavailableMedicinesDialog';
import { usePrescriptionSafetyChecks } from '@/doctor/hooks/usePrescriptionSafetyChecks';
import { PrescriptionSafetyPanel } from '@/doctor/components/prescription/PrescriptionSafetyPanel';
import { extractMedicationsFromPrescriptionHtml } from '@/lib/prescriptions/drugInteractions';

import { safePrint } from '@/lib/print-utils';

interface PrescriptionGeneratorProps {
  treatmentPlanId: string;
  doctorId: string;
  patientId: string;
  sessionId?: string;
  className?: string;
  onPrescriptionGenerated?: (prescription: any) => void;
  buttonText?: string;
  buttonIcon?: React.ReactNode;
  isViewMode?: boolean;
  patientName?: string;
}

export const PrescriptionGenerator: React.FC<PrescriptionGeneratorProps> = ({
  treatmentPlanId,
  doctorId,
  patientId,
  sessionId,
  className,
  onPrescriptionGenerated,
  buttonText,
  buttonIcon,
  isViewMode = false,
  patientName = 'patient'
}) => {
  const [missingMedicines, setMissingMedicines] = useState<UnavailableMedicine[]>([]);
  const [generationClinicId, setGenerationClinicId] = useState<string>();
  const [isGenerating, setIsGenerating] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [prescriptionData, setPrescriptionData] = useState<any>(null);
  const [editableHtml, setEditableHtml] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isGeneratingImages, setIsGeneratingImages] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [procedureImages, setProcedureImages] = useState<Array<{url: string, procedure: string, style: string}>>([]);
  const { toast } = useToast();

  const safetyMeds = useMemo(() => {
    const structured = Array.isArray(prescriptionData?.medications) ? prescriptionData.medications : [];
    if (!isEditing && structured.length > 0) {
      return structured.map((m: any) => ({
        name: m.name || m.brand_name || m.medicine_name,
        generic_name: m.generic_name || m.composition || null,
        strength: m.strength || null,
      }));
    }
    const parsedFromHtml = extractMedicationsFromPrescriptionHtml(editableHtml);
    if (parsedFromHtml.length > 0) return parsedFromHtml;
    return structured.map((m: any) => ({
      name: m.name || m.brand_name || m.medicine_name,
      generic_name: m.generic_name || m.composition || null,
      strength: m.strength || null,
    }));
  }, [prescriptionData, editableHtml, isEditing]);

  const safetyChecks = usePrescriptionSafetyChecks({
    patientId,
    clinicId: generationClinicId || prescriptionData?.clinic_id,
    medications: safetyMeds,
    notifyInteractions: showPreview,
  });

  const loadExistingPrescription = async () => {
    setIsGenerating(true);
    try {
      const { data, error } = await supabase
        .from('prescriptions')
        .select('*')
        .eq('treatment_plan_id', treatmentPlanId)
        .eq('is_active', true)
        .order('created_at', { ascending: false })
        .limit(1);

      if (error) throw error;

      if (data && data.length > 0) {
        const prescription = data[0];
        setPrescriptionData(prescription);
        // Clean HTML by removing markdown code blocks
        const cleanHtml = (prescription.prescription_html || '').replace(/^```html\n?/, '').replace(/\n?```$/, '');
        setEditableHtml(cleanHtml);
        setShowPreview(true);
      } else {
        // No prescription found, clear state
        setPrescriptionData(null);
        setEditableHtml('');
        toast({
          title: "No Prescription Found",
          description: "No active prescription found for this treatment plan.",
          variant: "default",
        });
      }
    } catch (error) {
      console.error('Error loading prescription:', error);
      toast({
        title: "Load Failed",
        description: "Failed to load prescription. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const generatePrescription = async (acceptAvailableOnly = false) => {
    setIsGenerating(true);
    try {
      const { data, error } = await supabase.functions.invoke('generate-prescription', {
        body: {
          treatmentPlanId,
          acceptAvailableOnly,
          doctorId,
          patientId,
          sessionId
        }
      });

      if (error) throw error;

      if (data?.needsReview) {
        setMissingMedicines(data.unavailable_medications || []);
        setGenerationClinicId(data.clinicId);
        return;
      }
      if (data.success) {
        setPrescriptionData(data.prescription);
        // Clean HTML by removing markdown code blocks
        const cleanHtml = data.prescriptionHtml.replace(/^```html\n?/, '').replace(/\n?```$/, '');
        setEditableHtml(cleanHtml);
        setShowPreview(true);
        onPrescriptionGenerated?.(data.prescription);
        
        toast({
          title: "Prescription Generated",
          description: `Prescription ${data.prescription.prescription_number} has been generated successfully.`,
        });
      } else {
        throw new Error(data.error || 'Failed to generate prescription');
      }
    } catch (error) {
      console.error('Error generating prescription:', error);
      toast({
        title: "Generation Failed",
        description: "Failed to generate prescription. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const savePrescriptionChanges = async () => {
    if (!prescriptionData || !editableHtml) return;

    setIsSaving(true);
    try {
      const { error } = await supabase
        .from('prescriptions')
        .update({
          prescription_html: editableHtml,
          updated_at: new Date().toISOString()
        })
        .eq('id', prescriptionData.id);

      if (error) throw error;

      toast({
        title: "Prescription Updated",
        description: "Your changes have been saved successfully.",
      });
      
      setIsEditing(false);
    } catch (error) {
      console.error('Error saving prescription:', error);
      toast({
        title: "Save Failed",
        description: "Failed to save changes. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const printPrescription = async () => {
    const printWindow = window.open('', '_blank');
    if (printWindow) {
      printWindow.document.write(editableHtml);
      printWindow.document.close();
      
      // Import safePrint in the new window context
      const scriptContent = `
        ${waitForImagesToLoad.toString()}
        ${fixCrossOriginImages.toString()}
        ${waitForDocumentReady.toString()}
        ${waitForRenderCompletion.toString()}
        ${safePrint.toString()}
        
        // Auto-trigger print when ready
        (async () => {
          await waitForDocumentReady();
          await waitForRenderCompletion();
          fixCrossOriginImages();
          await waitForImagesToLoad(3000);
          window.print();
        })();
      `;
      
      const script = printWindow.document.createElement('script');
      script.textContent = scriptContent;
      printWindow.document.body.appendChild(script);
    }
  };
  
  // Helper functions for print window
  const waitForImagesToLoad = async (maxWaitTime: number): Promise<void> => {
    const images = Array.from(document.querySelectorAll('img'));
    if (images.length === 0) return;
    
    await Promise.all(images.map(img => {
      if (img.complete) return Promise.resolve();
      return new Promise<void>((resolve) => {
        const timeout = setTimeout(resolve, maxWaitTime);
        img.onload = () => { clearTimeout(timeout); resolve(); };
        img.onerror = () => { clearTimeout(timeout); resolve(); };
      });
    }));
  };
  
  const fixCrossOriginImages = (): void => {
    document.querySelectorAll('img').forEach(img => {
      if (img.src.includes('supabase.co')) img.crossOrigin = 'anonymous';
    });
  };
  
  const waitForDocumentReady = (): Promise<void> => {
    return document.readyState === 'complete' 
      ? Promise.resolve() 
      : new Promise(resolve => window.addEventListener('load', () => resolve()));
  };
  
  const waitForRenderCompletion = (): Promise<void> => {
    return new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 100))));
  };

  const downloadAsPDF = async () => {
    setIsDownloading(true);
    let cleanup: (() => void) | null = null;
    try {
      const [{ renderPrintHtml }, { generatePdfFromElement }] = await Promise.all([
        import('@/utils/renderPrintElement'),
        import('@/utils/pdfGenerator'),
      ]);
      const rendered = await renderPrintHtml(editableHtml || prescriptionData?.prescription_html || '');
      cleanup = rendered.cleanup;

      const safeName = (patientName || 'patient').replace(/\s+/g, '-').toLowerCase();
      await generatePdfFromElement(rendered.container, {
        filename: `prescription-${safeName}-${prescriptionData?.prescription_number || 'unknown'}.pdf`,
      });
      toast({ title: 'Prescription downloaded' });
    } catch (err) {
      console.error('Download error:', err);
      toast({
        title: 'Failed to download prescription',
        description: err instanceof Error ? err.message : 'Please try printing instead.',
        variant: 'destructive',
      });
    } finally {
      cleanup?.();
      setIsDownloading(false);
    }
  };

  const generateProcedureImages = async () => {
    // Extract text content from HTML
    const htmlContent = prescriptionData?.prescription_html || editableHtml;
    if (!htmlContent) {
      toast({
        title: "Error",
        description: "No prescription content available for image generation",
        variant: "destructive",
      });
      return;
    }

    // Convert HTML to plain text for procedure extraction
    const textContent = htmlToText(htmlContent);
    if (!textContent || textContent.trim().length < 50) {
      toast({
        title: "Error",
        description: "Insufficient prescription content for image generation",
        variant: "destructive",
      });
      return;
    }

    setIsGeneratingImages(true);
    try {
      // Extract procedures from prescription content
      const procedures = extractProceduresFromContent(textContent);
      
      if (procedures.length === 0) {
        toast({
          title: "No Procedures Found",
          description: "No specific procedures were detected in the prescription content",
          variant: "destructive",
        });
        return;
      }

      const generatedImages = [];
      
      for (const procedure of procedures.slice(0, 3)) { // Limit to 3 images
        try {
          const { data, error } = await supabase.functions.invoke('generate-procedure-images', {
            body: {
              procedure: procedure,
              style: 'medical_diagram'
            }
          });

          if (error) throw error;

          if (data?.imageData) {
            generatedImages.push({
              url: `data:image/png;base64,${data.imageData}`,
              procedure: procedure,
              style: data.style
            });
          }
        } catch (error) {
          console.error('Error generating image for procedure:', procedure, error);
        }
      }

      setProcedureImages(generatedImages);
      
      if (generatedImages.length > 0) {
        toast({
          title: "Images Generated",
          description: `Generated ${generatedImages.length} procedural diagram(s)`,
        });
      } else {
        toast({
          title: "Generation Failed",
          description: "Failed to generate any procedural images",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error('Error generating procedure images:', error);
      toast({
        title: "Error",
        description: "Failed to generate procedural images",
        variant: "destructive",
      });
    } finally {
      setIsGeneratingImages(false);
    }
  };

  // Convert HTML to plain text
  const htmlToText = (html: string): string => {
    // Create a temporary div to parse HTML
    const div = document.createElement('div');
    div.innerHTML = html;
    
    // Extract text content
    let text = div.textContent || div.innerText || '';
    
    // Clean up extra whitespace
    text = text.replace(/\s+/g, ' ').trim();
    
    return text;
  };

  const extractProceduresFromContent = (content: string): string[] => {
    const procedures = [];
    
    // Look for numbered steps or bullet points
    const stepMatches = content.match(/(\d+\.\s*[^.!?]*[.!?])/g);
    if (stepMatches) {
      procedures.push(...stepMatches.map(step => step.trim()));
    }
    
    // Look for bullet points (•, -, *)
    const bulletMatches = content.match(/[•\-\*]\s*[^.!?\n]*[.!?]/g);
    if (bulletMatches) {
      procedures.push(...bulletMatches.map(bullet => bullet.replace(/^[•\-\*]\s*/, '').trim()));
    }
    
    // Look for instruction keywords in context
    const procedureKeywords = [
      'apply', 'use', 'take', 'administer', 'inject', 'insert', 'remove',
      'clean', 'wash', 'rinse', 'massage', 'exercise', 'therapy', 'treatment',
      'follow', 'repeat', 'continue', 'discontinue', 'avoid', 'maintain'
    ];
    
    // Split by sentences and filter meaningful instructions
    const sentences = content.split(/[.!?]+/).filter(s => s.trim().length > 15);
    for (const sentence of sentences) {
      const lowerSentence = sentence.toLowerCase();
      if (procedureKeywords.some(keyword => lowerSentence.includes(keyword))) {
        // Additional check for instruction patterns
        if (lowerSentence.includes('instruction') || 
            lowerSentence.includes('daily') || 
            lowerSentence.includes('morning') || 
            lowerSentence.includes('evening') ||
            lowerSentence.includes('before') ||
            lowerSentence.includes('after') ||
            /\b(once|twice|thrice|\d+\s*times)\b/.test(lowerSentence)) {
          procedures.push(sentence.trim());
        }
      }
    }
    
    // Look specifically for medication instructions
    const medicationMatches = content.match(/(?:tablet|capsule|drops|cream|ointment|solution)[^.!?]*[.!?]/gi);
    if (medicationMatches) {
      procedures.push(...medicationMatches.map(med => med.trim()));
    }
    
    // Remove duplicates and filter by length
    return [...new Set(procedures)]
      .filter(proc => proc.length > 20 && proc.length < 250)
      .slice(0, 5);
  };

  return (
    <>
      <Button
        onClick={() => void (isViewMode ? loadExistingPrescription() : generatePrescription())}
        disabled={isGenerating}
        className={className}
        variant="outline"
      >
        {isGenerating ? (
          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
        ) : (
          buttonIcon || <FileText className="w-4 h-4 mr-2" />
        )}
        {isGenerating ? (isViewMode ? 'Loading...' : 'Generating...') : (buttonText || 'Generate Prescription')}
      </Button>

      <UnavailableMedicinesDialog medicines={missingMedicines} clinicId={generationClinicId} doctorId={doctorId}
        onClose={() => setMissingMedicines([])} onContinue={() => void generatePrescription(true)} />
      <Dialog open={showPreview} onOpenChange={setShowPreview}>
        <DialogContent className="max-w-6xl max-h-[90vh] overflow-hidden flex flex-col">
          <DialogHeader className="flex-shrink-0">
            <DialogTitle className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5" />
                Prescription Preview
                {prescriptionData && (
                  <span className="text-sm text-muted-foreground">
                    #{prescriptionData.prescription_number}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setIsEditing(!isEditing)}
                >
                  <Edit className="w-4 h-4 mr-1" />
                  {isEditing ? 'Preview' : 'Edit'}
                </Button>
                {isEditing && (
                  <Button
                    size="sm"
                    onClick={savePrescriptionChanges}
                    disabled={isSaving}
                  >
                    {isSaving ? (
                      <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                    ) : null}
                    Save Changes
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="outline"
                  onClick={generateProcedureImages}
                  disabled={isGeneratingImages}
                >
                  {isGeneratingImages ? (
                    <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                  ) : (
                    <Sparkles className="w-4 h-4 mr-1" />
                  )}
                  {isGeneratingImages ? 'Generating...' : 'AI Images'}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={printPrescription}
                >
                  <Printer className="w-4 h-4 mr-1" />
                  Print
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={downloadAsPDF}
                  disabled={isDownloading}
                >
                  {isDownloading ? (
                    <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                  ) : (
                    <Download className="w-4 h-4 mr-1" />
                  )}
                  PDF
                </Button>
              </div>
            </DialogTitle>
          </DialogHeader>

          <PrescriptionSafetyPanel
            findings={safetyChecks.findings}
            loading={safetyChecks.loading}
            checkingInteractions={safetyChecks.checkingInteractions}
            requiresAcknowledgement={safetyChecks.requiresAcknowledgement}
            acknowledged={safetyChecks.acknowledged}
            onAcknowledgeChange={safetyChecks.setAcknowledged}
          />

          <div className="flex-1 overflow-hidden flex gap-4">
            {/* Prescription Content */}
            <div className="flex-1">
              {isEditing ? (
                <div 
                  contentEditable
                  className="w-full border rounded p-6 bg-white focus:outline-2 focus:outline-ring scrollbar-thin scrollbar-thumb-gray-300 scrollbar-track-gray-100"
                  style={{ 
                    scrollBehavior: 'smooth', 
                    height: 'calc(90vh - 120px)',
                    overflowY: 'scroll'
                  }}
                  dangerouslySetInnerHTML={{ __html: editableHtml }}
                  onInput={(e) => setEditableHtml(e.currentTarget.innerHTML)}
                  suppressContentEditableWarning={true}
                />
              ) : (
                <div 
                  className="w-full border rounded p-6 bg-white scrollbar-thin scrollbar-thumb-gray-300 scrollbar-track-gray-100"
                  style={{ 
                    scrollBehavior: 'smooth', 
                    height: 'calc(90vh - 120px)',
                    overflowY: 'scroll'
                  }}
                  dangerouslySetInnerHTML={{ __html: editableHtml }}
                />
              )}
            </div>

            {/* Procedure Images Panel */}
            {procedureImages.length > 0 && (
              <div className="w-80 border-l pl-4">
                <div className="mb-3 flex items-center gap-2">
                  <Image className="w-4 h-4" />
                  <h3 className="font-medium text-sm">Procedure Diagrams</h3>
                </div>
                <div className="space-y-4 overflow-y-auto" style={{ height: 'calc(90vh - 160px)' }}>
                  {procedureImages.map((image, index) => (
                    <div key={index} className="bg-gray-50 rounded-lg p-3">
                      <img 
                        src={image.url} 
                        alt={`Procedure diagram ${index + 1}`}
                        className="w-full h-40 object-contain bg-white rounded border mb-2"
                      />
                      <p className="text-xs text-gray-600 line-clamp-3">
                        {image.procedure}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};