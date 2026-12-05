import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

export const useAutoConsentGeneration = () => {
  const { toast } = useToast();

  const generateConsents = async (procedureId: string, patientId: string, bookingId: string, doctorId: string) => {
    try {
      // Find all consent templates linked to this procedure
      const { data: templates, error: tErr } = await supabase
        .from('consent_templates')
        .select('id, template_name, template_content')
        .eq('procedure_id', procedureId)
        .eq('is_active', true);

      if (tErr) throw tErr;
      if (!templates || templates.length === 0) return [];

      // Check which consents already exist for this patient + template combo
      const templateIds = templates.map(t => t.id);
      const { data: existing } = await supabase
        .from('patient_consents')
        .select('template_id')
        .eq('patient_id', patientId)
        .in('template_id', templateIds);

      const existingSet = new Set((existing || []).map((e: any) => e.template_id));
      const toCreate = templates.filter(t => !existingSet.has(t.id));

      if (toCreate.length === 0) return templates; // all already exist

      // Create pending consent records
      const inserts = toCreate.map(t => ({
        patient_id: patientId,
        template_id: t.id,
        doctor_id: doctorId,
        procedure_session_id: bookingId,
        consent_status: 'pending' as const,
        consent_content: t.template_content,
        signature_data: '',
      }));

      const { error: iErr } = await supabase.from('patient_consents').insert(inserts);
      if (iErr) throw iErr;

      toast({
        title: `${toCreate.length} Consent Form(s) Generated`,
        description: 'Pending consent forms created. Share QR codes with the patient.',
      });

      return templates;
    } catch (err: any) {
      toast({ title: 'Error generating consents', description: err.message, variant: 'destructive' });
      return [];
    }
  };

  return { generateConsents };
};
