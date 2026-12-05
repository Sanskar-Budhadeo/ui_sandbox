import { useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { v4 as uuidv4 } from 'uuid';
import { queueDocumentOcr } from '@/lib/patients/documentOcr';

interface UploadOptions {
  patientId: string;
  doctorId: string;
  sessionId?: string;
  caseSheetId?: string;
  clinicId?: string;
}

interface DocumentUploadResult {
  id: string;
  document_name: string;
  document_type: string;
  document_category: string;
  file_url: string;
  created_at: string;
}

export const useDocumentUpload = () => {
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  const uploadDocument = useCallback(async (
    file: File,
    options: UploadOptions,
    category: string = 'general'
  ): Promise<DocumentUploadResult | null> => {
    const { patientId, doctorId, sessionId, caseSheetId, clinicId } = options;
    
    if (!clinicId) { toast.error('Select a clinic before uploading patient files.'); return null; }
    if (!file) {
      toast.error('No file selected');
      return null;
    }

    // Validate file size (max 10MB)
    const maxSize = 10 * 1024 * 1024;
    if (file.size > maxSize) {
      toast.error('File size exceeds 10MB limit');
      return null;
    }

    // Validate file type
    const allowedTypes = [
      'application/pdf',
      'image/jpeg',
      'image/png',
      'image/webp',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ];
    
    if (!allowedTypes.includes(file.type)) {
      toast.error('Invalid file type. Allowed: PDF, images, Word documents');
      return null;
    }

    setIsUploading(true);
    setUploadProgress(0);

    let uploadedPath: string | null = null;
    let linked = false;
    try {
      // Generate unique file path
      const fileExt = file.name.split('.').pop()?.toLowerCase() || 'pdf';
      const documentId = uuidv4();
      const filePath = `${clinicId}/${patientId}/${documentId}.${fileExt}`;

      setUploadProgress(20);

      // Upload to Supabase storage
      const { error: uploadError } = await supabase.storage
        .from('historical-records')
        .upload(filePath, file, {
          cacheControl: '3600',
          upsert: false,
          contentType: file.type
        });

      if (uploadError) {
        throw new Error(`Upload failed: ${uploadError.message}`);
      }

      setUploadProgress(60);

      uploadedPath = filePath;
      const fileRef = `historical-records/${filePath}`;

      setUploadProgress(80);

      // Determine document type from mime type
      let documentType = 'other';
      if (file.type.startsWith('image/')) {
        documentType = 'image';
      } else if (file.type === 'application/pdf') {
        documentType = 'pdf';
      } else if (file.type.includes('word')) {
        documentType = 'document';
      }

      // Insert into patient_documents table
      const { data: docData, error: dbError } = await supabase
        .from('patient_documents')
        .insert({
          id: documentId,
          patient_id: patientId,
          doctor_id: doctorId,
          clinic_id: clinicId || null,
          session_id: sessionId || null,
          case_sheet_id: caseSheetId || null,
          document_name: file.name,
          document_type: documentType,
          document_category: category,
          file_url: fileRef,
          file_size: file.size,
          mime_type: file.type,
          is_active: true
        })
        .select()
        .single();

      if (dbError) {
        throw new Error(`Database error: ${dbError.message}`);
      }

      linked = true;
      setUploadProgress(100);
      if (documentType === 'pdf' || documentType === 'image') {
        try { await queueDocumentOcr(clinicId, [documentId]); toast.success('Document uploaded. OCR queued in the background.'); }
        catch { toast.warning('Document saved; text extraction could not be queued. Retry using the OCR icon.'); }
      } else toast.success('Document uploaded successfully');

      return {
        id: docData.id,
        document_name: docData.document_name,
        document_type: docData.document_type,
        document_category: docData.document_category,
        file_url: docData.file_url || '',
        created_at: docData.created_at
      };

    } catch (error: any) {
      if (uploadedPath && !linked) await supabase.storage.from('historical-records').remove([uploadedPath]);
      console.error('Document upload error:', error);
      toast.error(error.message || 'Failed to upload document');
      return null;
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
    }
  }, []);

  return {
    uploadDocument,
    isUploading,
    uploadProgress
  };
};
