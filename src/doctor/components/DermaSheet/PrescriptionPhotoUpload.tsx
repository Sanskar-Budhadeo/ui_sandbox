import React, { useState, useRef } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Loader2, Camera, Upload, FileImage, Check, Pencil, Trash2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { v4 as uuidv4 } from 'uuid';
import { DocumentCaptureDialog } from './DocumentCaptureDialog';

interface PrescriptionPhotoUploadProps {
  open: boolean;
  onClose: () => void;
  patientId: string;
  doctorId: string;
  sessionId?: string;
  caseSheetId?: string;
  onPrescriptionCreated?: () => void;
}

interface ExtractedMedication {
  name: string;
  dosage: string;
  frequency: string;
  duration: string;
  quantity: string;
  instructions: string;
}

interface ExtractedData {
  medications: ExtractedMedication[];
  diagnosis: string;
  doctor_name: string;
  special_instructions: string;
  confidence: number;
}

export const PrescriptionPhotoUpload: React.FC<PrescriptionPhotoUploadProps> = ({
  open,
  onClose,
  patientId,
  doctorId,
  sessionId,
  caseSheetId,
  onPrescriptionCreated
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<'upload' | 'extracting' | 'review' | 'saving'>('upload');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [extractedData, setExtractedData] = useState<ExtractedData | null>(null);
  const [showCamera, setShowCamera] = useState(false);

  const resetState = () => {
    setStep('upload');
    setImageFile(null);
    setImagePreview(null);
    setExtractedData(null);
  };

  const handleClose = () => {
    resetState();
    onClose();
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processFile(file);
  };

  const handleCameraCapture = (file: File) => {
    processFile(file);
  };

  const processFile = async (file: File) => {
    setImageFile(file);
    
    // Create preview
    const reader = new FileReader();
    reader.onload = (e) => setImagePreview(e.target?.result as string);
    reader.readAsDataURL(file);

    // Extract data via AI
    setStep('extracting');
    try {
      const base64 = await fileToBase64(file);
      
      const { data: fnData, error: fnError } = await supabase.functions.invoke('parse-prescription-image', {
        body: { image_base64: base64 }
      });

      if (fnError) throw fnError;
      if (!fnData?.success) throw new Error(fnData?.error || 'Extraction failed');

      setExtractedData(fnData.data);
      setStep('review');
    } catch (error: any) {
      console.error('AI extraction error:', error);
      toast.error(error.message || 'Failed to extract prescription data');
      setStep('upload');
    }
  };

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result as string;
        resolve(result.split(',')[1]); // Remove data:... prefix
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  const updateMedication = (index: number, field: keyof ExtractedMedication, value: string) => {
    if (!extractedData) return;
    const updated = [...extractedData.medications];
    updated[index] = { ...updated[index], [field]: value };
    setExtractedData({ ...extractedData, medications: updated });
  };

  const removeMedication = (index: number) => {
    if (!extractedData) return;
    setExtractedData({
      ...extractedData,
      medications: extractedData.medications.filter((_, i) => i !== index)
    });
  };

  const handleSave = async () => {
    if (!extractedData || !imageFile) return;
    setStep('saving');

    try {
      // 1. Upload image to storage
      const fileExt = imageFile.name.split('.').pop() || 'jpg';
      const docId = uuidv4();
      const filePath = `prescription-photos/${patientId}/${docId}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from('scans')
        .upload(filePath, imageFile, { contentType: imageFile.type });

      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage.from('scans').getPublicUrl(filePath);

      // 2. Save as patient document
      await supabase.from('patient_documents').insert({
        id: docId,
        patient_id: patientId,
        doctor_id: doctorId,
        session_id: sessionId || null,
        case_sheet_id: caseSheetId || null,
        document_name: `Prescription Photo - ${new Date().toLocaleDateString()}`,
        document_type: 'image',
        document_category: 'prescription',
        file_url: urlData?.publicUrl || '',
        file_size: imageFile.size,
        mime_type: imageFile.type,
        is_active: true
      });

      // 3. Create digital prescription — map to real prescriptions schema (jsonb columns)
      const medications = extractedData.medications.map(med => ({
        medicine_name: med.name,
        dosage: med.dosage || '',
        frequency: med.frequency || '',
        duration: med.duration || '',
        quantity: med.quantity || '',
        instructions: med.instructions || ''
      }));

      // Resolve clinic_id from doctor profile (required for RLS / multi-tenant scoping)
      const { data: doctorProfile } = await supabase
        .from('doctor_profiles')
        .select('clinic_id')
        .eq('user_id', doctorId)
        .maybeSingle();

      const { error: rxError } = await supabase.from('prescriptions').insert({
        patient_id: patientId,
        doctor_id: doctorId,
        clinic_id: (doctorProfile as any)?.clinic_id || null,
        session_id: sessionId || null,
        medications,
        procedures: [],
        prescription_metadata: {
          diagnosis: extractedData.diagnosis || null,
          special_instructions: extractedData.special_instructions || null,
          source: 'photo_scan',
        },
        source_type: 'photo_scan',
        is_active: true,
      } as any);

      if (rxError) throw rxError;

      toast.success('Prescription saved from photo');
      onPrescriptionCreated?.();
      handleClose();
    } catch (error: any) {
      console.error('Save error:', error);
      toast.error(error.message || 'Failed to save prescription');
      setStep('review');
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={(isOpen) => !isOpen && handleClose()}>
        <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileImage className="h-5 w-5" />
              Scan Prescription
            </DialogTitle>
          </DialogHeader>

          {step === 'upload' && (
            <div className="space-y-4 py-4">
              {imagePreview && (
                <div className="rounded-lg overflow-hidden border max-h-48">
                  <img src={imagePreview} alt="Preview" className="w-full object-contain" />
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <Button variant="outline" className="h-24 flex-col gap-2" onClick={() => setShowCamera(true)}>
                  <Camera className="h-8 w-8" />
                  <span className="text-sm">Take Photo</span>
                </Button>
                <Button variant="outline" className="h-24 flex-col gap-2" onClick={() => fileInputRef.current?.click()}>
                  <Upload className="h-8 w-8" />
                  <span className="text-sm">Upload Image</span>
                </Button>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleFileSelect}
              />
            </div>
          )}

          {step === 'extracting' && (
            <div className="py-12 text-center">
              <Loader2 className="h-12 w-12 animate-spin mx-auto text-primary mb-4" />
              <p className="text-lg font-medium">Analyzing prescription...</p>
              <p className="text-sm text-muted-foreground mt-2">AI is extracting medication details</p>
            </div>
          )}

          {step === 'review' && extractedData && (
            <ScrollArea className="flex-1 max-h-[60vh]">
              <div className="space-y-4 p-1">
                {/* Confidence */}
                {extractedData.confidence && (
                  <div className="flex items-center gap-2">
                    <Badge variant={extractedData.confidence > 70 ? 'default' : 'secondary'}>
                      {extractedData.confidence}% confidence
                    </Badge>
                  </div>
                )}

                {/* Diagnosis */}
                {extractedData.diagnosis && (
                  <div>
                    <Label className="text-xs text-muted-foreground">Diagnosis</Label>
                    <Input
                      value={extractedData.diagnosis}
                      onChange={(e) => setExtractedData({ ...extractedData, diagnosis: e.target.value })}
                      className="mt-1"
                    />
                  </div>
                )}

                {/* Medications */}
                <div>
                  <Label className="text-sm font-semibold">Medications ({extractedData.medications.length})</Label>
                  <div className="space-y-3 mt-2">
                    {extractedData.medications.map((med, index) => (
                      <div key={index} className="border rounded-lg p-3 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="font-medium text-sm">{med.name}</span>
                          <Button variant="ghost" size="icon-sm" onClick={() => removeMedication(index)}>
                            <Trash2 className="h-3 w-3 text-destructive" />
                          </Button>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <Label className="text-xs">Dosage</Label>
                            <Input value={med.dosage} onChange={(e) => updateMedication(index, 'dosage', e.target.value)} className="h-8 text-xs" />
                          </div>
                          <div>
                            <Label className="text-xs">Frequency</Label>
                            <Input value={med.frequency} onChange={(e) => updateMedication(index, 'frequency', e.target.value)} className="h-8 text-xs" />
                          </div>
                          <div>
                            <Label className="text-xs">Duration</Label>
                            <Input value={med.duration} onChange={(e) => updateMedication(index, 'duration', e.target.value)} className="h-8 text-xs" />
                          </div>
                          <div>
                            <Label className="text-xs">Instructions</Label>
                            <Input value={med.instructions} onChange={(e) => updateMedication(index, 'instructions', e.target.value)} className="h-8 text-xs" />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Preview image */}
                {imagePreview && (
                  <div className="rounded-lg overflow-hidden border">
                    <img src={imagePreview} alt="Prescription" className="w-full max-h-32 object-contain" />
                  </div>
                )}
              </div>
            </ScrollArea>
          )}

          {step === 'saving' && (
            <div className="py-12 text-center">
              <Loader2 className="h-12 w-12 animate-spin mx-auto text-primary mb-4" />
              <p className="text-lg font-medium">Saving prescription...</p>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={handleClose}>Cancel</Button>
            {step === 'review' && (
              <Button onClick={handleSave} disabled={!extractedData?.medications?.length}>
                <Check className="h-4 w-4 mr-2" />
                Save Prescription
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <DocumentCaptureDialog
        open={showCamera}
        onClose={() => setShowCamera(false)}
        onCapture={handleCameraCapture}
        title="Capture Prescription"
      />
    </>
  );
};
