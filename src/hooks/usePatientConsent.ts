import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

export interface PatientConsent {
  id: string;
  template_id: string;
  patient_id: string;
  doctor_id: string;
  procedure_session_id: string | null;
  appointment_id: string | null;
  consent_content: Record<string, unknown>;
  patient_responses: Record<string, boolean>;
  signature_data: string;
  signature_timestamp: string;
  witness_name: string | null;
  witness_signature_data: string | null;
  witness_timestamp: string | null;
  consent_status: 'pending' | 'signed' | 'withdrawn' | 'expired';
  expires_at: string | null;
  recorded_by: string | null;
  recorded_by_role: string | null;
  created_at: string;
}

export interface CreatePatientConsentData {
  template_id: string;
  patient_id: string;
  doctor_id: string;
  procedure_session_id?: string;
  appointment_id?: string;
  consent_content: Record<string, unknown>;
  patient_responses: Record<string, boolean>;
  signature_data: string;
  witness_name?: string;
  witness_signature_data?: string;
  recorded_by?: string;
  recorded_by_role?: string;
}

export const usePatientConsent = (patientId?: string, sessionId?: string) => {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const consentsQuery = useQuery({
    queryKey: ['patientConsents', patientId, sessionId],
    queryFn: async () => {
      if (!patientId) return [];
      
      let query = supabase
        .from('patient_consents')
        .select(`
          *,
          template:consent_templates(template_name, template_description)
        `)
        .eq('patient_id', patientId)
        .order('created_at', { ascending: false });

      if (sessionId) {
        query = query.eq('procedure_session_id', sessionId);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
    enabled: !!patientId,
  });

  const checkConsentMutation = useMutation({
    mutationFn: async ({ 
      patientId, 
      procedureId 
    }: { 
      patientId: string; 
      procedureId: string;
    }) => {
      const { data, error } = await supabase
        .from('patient_consents')
        .select(`
          *,
          template:consent_templates!inner(procedure_id)
        `)
        .eq('patient_id', patientId)
        .eq('consent_status', 'signed')
        .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`);

      if (error) throw error;
      
      const matchingConsent = data?.find(
        (c: { template?: { procedure_id?: string } }) => 
          c.template?.procedure_id === procedureId
      );
      
      return { hasValidConsent: !!matchingConsent, consent: matchingConsent };
    },
  });

  const signConsentMutation = useMutation({
    mutationFn: async (data: CreatePatientConsentData) => {
      const { data: result, error } = await (supabase
        .from('patient_consents') as any)
        .insert({
          template_id: data.template_id,
          patient_id: data.patient_id,
          doctor_id: data.doctor_id,
          procedure_session_id: data.procedure_session_id,
          appointment_id: data.appointment_id,
          consent_content: data.consent_content,
          patient_responses: data.patient_responses,
          signature_data: data.signature_data,
          witness_name: data.witness_name,
          witness_signature_data: data.witness_signature_data,
          witness_timestamp: data.witness_signature_data ? new Date().toISOString() : null,
          recorded_by: data.recorded_by,
          recorded_by_role: data.recorded_by_role,
        })
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['patientConsents'] });
      toast({
        title: "Consent Signed",
        description: "Patient consent has been recorded successfully.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const withdrawConsentMutation = useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason: string }) => {
      const { data, error } = await supabase
        .from('patient_consents')
        .update({
          consent_status: 'withdrawn',
          withdrawn_at: new Date().toISOString(),
          withdrawn_reason: reason,
        })
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['patientConsents'] });
      toast({
        title: "Consent Withdrawn",
        description: "Patient consent has been withdrawn.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  return {
    consents: consentsQuery.data || [],
    isLoading: consentsQuery.isLoading,
    checkConsent: checkConsentMutation.mutateAsync,
    signConsent: signConsentMutation.mutate,
    withdrawConsent: withdrawConsentMutation.mutate,
    isSigning: signConsentMutation.isPending,
    isWithdrawing: withdrawConsentMutation.isPending,
  };
};
