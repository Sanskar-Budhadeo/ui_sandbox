/**
 * Clinic-specific questionnaire sections rendered as extra DermaSheet blocks,
 * optionally bound to an uploaded questionnaire template document.
 */
import { useCallback } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

export type QuestionnaireFieldType = 'text' | 'textarea' | 'number' | 'select' | 'checkbox' | 'date';

export interface QuestionnaireField {
  key: string;
  label: string;
  type: QuestionnaireFieldType;
  options?: string[];
  required?: boolean;
}

export interface ClinicQuestionnaireSection {
  id: string;
  clinic_id: string;
  template_id: string | null;
  procedure_id: string | null;
  section_key: string;
  title: string;
  description: string | null;
  fields: QuestionnaireField[];
  display_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface SectionInput {
  id?: string;
  clinicId: string;
  title: string;
  sectionKey: string;
  description?: string | null;
  templateId?: string | null;
  procedureId?: string | null;
  fields: QuestionnaireField[];
  displayOrder?: number;
  isActive?: boolean;
}

export function useClinicQuestionnaireSections(clinicId?: string | null, activeOnly = false) {
  const queryClient = useQueryClient();

  const sectionsQuery = useQuery({
    queryKey: ['clinicQuestionnaireSections', clinicId, activeOnly],
    enabled: !!clinicId,
    queryFn: async (): Promise<ClinicQuestionnaireSection[]> => {
      let query = (supabase.from('clinic_questionnaire_sections' as any) as any)
        .select('*')
        .eq('clinic_id', clinicId)
        .order('display_order', { ascending: true });
      if (activeOnly) query = query.eq('is_active', true);
      const { data, error } = await query;
      if (error) throw error;
      return ((data ?? []) as any[]).map((row) => ({
        ...row,
        fields: Array.isArray(row.fields) ? row.fields : [],
      })) as ClinicQuestionnaireSection[];
    },
  });

  const invalidate = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['clinicQuestionnaireSections'] });
  }, [queryClient]);

  const saveMutation = useMutation({
    mutationFn: async (input: SectionInput) => {
      const { data: auth } = await supabase.auth.getUser();
      const payload = {
        clinic_id: input.clinicId,
        template_id: input.templateId || null,
        procedure_id: input.procedureId || null,
        section_key: input.sectionKey,
        title: input.title,
        description: input.description || null,
        fields: input.fields as any,
        display_order: input.displayOrder ?? 0,
        is_active: input.isActive ?? true,
        created_by: auth?.user?.id ?? null,
      };
      const table = supabase.from('clinic_questionnaire_sections' as any) as any;
      const { error } = input.id
        ? await table.update(payload).eq('id', input.id)
        : await table.insert(payload);
      if (error) throw error;
    },
    onSuccess: () => {
      invalidate();
      toast.success('Questionnaire section saved.');
    },
    onError: (error: Error) => toast.error(error.message || 'Could not save the section.'),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await (supabase.from('clinic_questionnaire_sections' as any) as any)
        .delete()
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      invalidate();
      toast.success('Section removed.');
    },
    onError: (error: Error) => toast.error(error.message || 'Could not remove the section.'),
  });

  return {
    sections: sectionsQuery.data ?? [],
    isLoading: sectionsQuery.isLoading,
    saveSection: saveMutation.mutateAsync,
    isSaving: saveMutation.isPending,
    deleteSection: deleteMutation.mutate,
  };
}

/** Answers for the questionnaire sections of one case sheet. */
export function useQuestionnaireResponses(caseSheetId?: string | null) {
  const queryClient = useQueryClient();

  const responsesQuery = useQuery({
    queryKey: ['caseSheetQuestionnaireResponses', caseSheetId],
    enabled: !!caseSheetId,
    queryFn: async (): Promise<Record<string, Record<string, unknown>>> => {
      const { data, error } = await (
        supabase.from('case_sheet_questionnaire_responses' as any) as any
      )
        .select('section_id, answers')
        .eq('case_sheet_id', caseSheetId);
      if (error) throw error;
      const map: Record<string, Record<string, unknown>> = {};
      ((data ?? []) as any[]).forEach((row) => {
        map[row.section_id] = (row.answers ?? {}) as Record<string, unknown>;
      });
      return map;
    },
  });

  const saveMutation = useMutation({
    mutationFn: async (input: {
      clinicId: string;
      caseSheetId: string;
      sectionId: string;
      patientId?: string | null;
      answers: Record<string, unknown>;
    }) => {
      const { data: auth } = await supabase.auth.getUser();
      const { error } = await (
        supabase.from('case_sheet_questionnaire_responses' as any) as any
      ).upsert(
        {
          clinic_id: input.clinicId,
          case_sheet_id: input.caseSheetId,
          section_id: input.sectionId,
          patient_id: input.patientId || null,
          answers: input.answers as any,
          filled_by: auth?.user?.id ?? null,
        },
        { onConflict: 'case_sheet_id,section_id' }
      );
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['caseSheetQuestionnaireResponses'] });
      toast.success('Questionnaire saved.');
    },
    onError: (error: Error) => toast.error(error.message || 'Could not save the answers.'),
  });

  return {
    responses: responsesQuery.data ?? {},
    isLoading: responsesQuery.isLoading,
    saveResponses: saveMutation.mutateAsync,
    isSaving: saveMutation.isPending,
  };
}
