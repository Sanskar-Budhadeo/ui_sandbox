import { supabase } from '@/integrations/supabase/client';

export async function queueDocumentOcr(clinicId: string, documentIds: string[]) {
  if (!documentIds.length) return null;
  const { data, error } = await supabase.rpc('start_patient_ocr_batch', { p_clinic_id: clinicId, p_document_ids: documentIds });
  if (error) throw error;
  return data;
}