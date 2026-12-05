import { supabase } from '@/integrations/supabase/client';

/** Shared templates are copied, never reassigned to a clinic's service. */
export async function linkClinicConsent(clinicId: string, procedureId: string, doctorId: string, templateId: string) {
  if (!clinicId) throw new Error('Select a clinic');
  const { data: service, error: serviceError } = await supabase.from('clinic_procedures').select('id')
    .eq('id', procedureId).eq('clinic_id', clinicId).maybeSingle();
  if (serviceError || !service) throw new Error('Service unavailable in selected clinic');
  const { data: template, error: readError } = await supabase.from('consent_templates').select('*')
    .eq('id', templateId).or(`clinic_id.eq.${clinicId},clinic_id.is.null`).is('procedure_id', null).single();
  if (readError) throw readError;
  if (template.clinic_id === null) {
    const { id, created_at, updated_at, ...copy } = template;
    const { error } = await supabase.from('consent_templates').insert({
      ...copy, clinic_id: clinicId, doctor_id: doctorId, procedure_id: procedureId,
    });
    if (error) throw error;
  } else {
    const { error } = await supabase.from('consent_templates').update({ procedure_id: procedureId })
      .eq('id', templateId).eq('clinic_id', clinicId).is('procedure_id', null).select('id').single();
    if (error) throw error;
  }
}