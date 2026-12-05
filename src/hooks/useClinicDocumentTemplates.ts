/**
 * Clinic-uploaded document templates (consent forms, prescription formats,
 * questionnaires) stored in the private `clinic-templates` bucket.
 *
 * Templates move through draft → pending review → approved, and every upload
 * belongs to a version lineage so older versions stay available for rollback.
 */
import { useCallback, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { logClinicSettingsChange } from '@/lib/audit/clinicSettingsAudit';
import { toast } from 'sonner';

export const CLINIC_TEMPLATE_BUCKET = 'clinic-templates';

export type ClinicDocumentCategory =
  | 'consent'
  | 'prescription_format'
  | 'letterhead'
  | 'questionnaire'
  | 'other';

export type ClinicDocumentStatus = 'draft' | 'pending_review' | 'approved' | 'archived';

/**
 * Categories where only one file may be active per clinic (branding-style docs).
 * Consent forms and questionnaires are procedure-specific and can coexist.
 */
export const EXCLUSIVE_ACTIVE_CATEGORIES: ClinicDocumentCategory[] = [
  'letterhead',
  'prescription_format',
];

export const isExclusiveActiveCategory = (category: ClinicDocumentCategory) =>
  EXCLUSIVE_ACTIVE_CATEGORIES.includes(category);


export const CLINIC_DOCUMENT_CATEGORY_LABEL: Record<ClinicDocumentCategory, string> = {
  consent: 'Consent form',
  prescription_format: 'Prescription format',
  letterhead: 'Clinic letterhead',
  questionnaire: 'Questionnaire',
  other: 'Other document',
};

export const CLINIC_DOCUMENT_STATUS_LABEL: Record<ClinicDocumentStatus, string> = {
  draft: 'Draft',
  pending_review: 'Pending review',
  approved: 'Approved',
  archived: 'Archived',
};

/** DermaSheet steps a template can be bound to. */
export const DERMASHEET_STEPS = [
  { value: 'subjective', label: 'Subjective' },
  { value: 'objective', label: 'Objective' },
  { value: 'assessment', label: 'Assessment' },
  { value: 'plan', label: 'Plan' },
  { value: 'rx', label: 'Prescription' },
  { value: 'consent', label: 'Consent' },
  { value: 'procedure', label: 'Procedure' },
  { value: 'counselling', label: 'Counselling' },
  { value: 'templates', label: 'Clinic templates' },
] as const;

export interface ClinicDocumentTemplate {
  id: string;
  clinic_id: string;
  branch_id: string | null;
  doctor_id: string | null;
  category: ClinicDocumentCategory;
  template_name: string;
  description: string | null;
  language: string;
  version: number;
  notes: string | null;
  is_active: boolean;
  status: ClinicDocumentStatus;
  approved_by: string | null;
  approved_at: string | null;
  lineage_id: string;
  replaces_id: string | null;
  file_path: string;
  file_name: string;
  file_type: string | null;
  file_size: number | null;
  uploaded_by: string | null;
  /** Saved A4 print margins (mm) for letterhead / prescription formats. */
  print_margins: TemplatePrintMargins | null;
  created_at: string;
  updated_at: string;
  procedure_ids?: string[];
}

export interface TemplatePrintMargins {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

export const DEFAULT_TEMPLATE_PRINT_MARGINS: TemplatePrintMargins = {
  top: 40,
  bottom: 30,
  left: 15,
  right: 15,
};


export interface UploadTemplateInput {
  file: File;
  clinicId: string;
  category: ClinicDocumentCategory;
  templateName: string;
  description?: string;
  language?: string;
  notes?: string;
  branchId?: string | null;
  doctorId?: string | null;
  procedureIds?: string[];
  /** Replacing an existing template — bumps its version and archives the old row. */
  replacesId?: string;
  /** Upload straight as approved (skips the review step). */
  approveImmediately?: boolean;
}

export const ACCEPTED_TEMPLATE_TYPES =
  '.pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document';

/** Letterheads / scanned formats are often supplied as an image. */
export const ACCEPTED_TEMPLATE_IMAGE_TYPES = '.png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp';

export const IMAGE_FRIENDLY_CATEGORIES: ClinicDocumentCategory[] = [
  'letterhead',
  'prescription_format',
  'other',
];

export function acceptedTypesForCategory(category: ClinicDocumentCategory) {
  return IMAGE_FRIENDLY_CATEGORIES.includes(category)
    ? `${ACCEPTED_TEMPLATE_TYPES},${ACCEPTED_TEMPLATE_IMAGE_TYPES}`
    : ACCEPTED_TEMPLATE_TYPES;
}

const MAX_TEMPLATE_BYTES = 20 * 1024 * 1024;

export interface TemplateVersionGroup {
  lineageId: string;
  current: ClinicDocumentTemplate;
  versions: ClinicDocumentTemplate[];
}

interface UseClinicDocumentTemplatesOptions {
  clinicId?: string | null;
  category?: ClinicDocumentCategory;
  includeInactive?: boolean;
  /** Only approved + active templates (what DermaSheet / onboarding should use). */
  approvedOnly?: boolean;
}

export function useClinicDocumentTemplates({
  clinicId,
  category,
  includeInactive = false,
  approvedOnly = false,
}: UseClinicDocumentTemplatesOptions) {
  const queryClient = useQueryClient();
  const queryKey = [
    'clinicDocumentTemplates',
    clinicId,
    category ?? 'all',
    includeInactive,
    approvedOnly,
  ];

  const templatesQuery = useQuery({
    queryKey,
    enabled: !!clinicId,
    queryFn: async (): Promise<ClinicDocumentTemplate[]> => {
      // Keep the primary template read independent from the optional procedure
      // relationship. A missing relationship grant/schema-cache entry must not
      // make existing uploaded files look like an empty list.
      let query = (supabase.from('clinic_document_templates' as any) as any)
        .select('*')
        .eq('clinic_id', clinicId)
        .order('created_at', { ascending: false });

      if (category) query = query.eq('category', category);
      if (!includeInactive) query = query.eq('is_active', true);
      if (approvedOnly) query = query.eq('status', 'approved');

      const { data, error } = await query;
      if (error) throw error;

      const rows = (data ?? []) as any[];
      if (!rows.length) return [];

      const templateIds = rows.map((row) => row.id);
      const { data: links, error: linksError } = await (
        supabase.from('clinic_document_template_procedures' as any) as any
      )
        .select('template_id, procedure_id')
        .in('template_id', templateIds);

      // Procedure links enhance editing, but are not required to display or
      // preview an uploaded document. Preserve the document rows if this
      // secondary read is unavailable.
      if (linksError) console.warn('Could not load template procedure links', linksError);
      const procedureIdsByTemplate = new Map<string, string[]>();
      for (const link of (links ?? []) as any[]) {
        procedureIdsByTemplate.set(link.template_id, [
          ...(procedureIdsByTemplate.get(link.template_id) ?? []),
          link.procedure_id,
        ]);
      }

      return rows.map((row) => ({
        ...row,
        procedure_ids: procedureIdsByTemplate.get(row.id) ?? [],
      })) as ClinicDocumentTemplate[];
    },
  });

  const invalidate = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['clinicDocumentTemplates'] });
  }, [queryClient]);

  const uploadMutation = useMutation({
    mutationFn: async (input: UploadTemplateInput) => {
      if (input.file.size > MAX_TEMPLATE_BYTES) {
        throw new Error('File is larger than 20 MB.');
      }

      const { data: auth } = await supabase.auth.getUser();
      const ext = input.file.name.split('.').pop()?.toLowerCase() || 'pdf';
      const path = `${input.clinicId}/${input.category}/${crypto.randomUUID()}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from(CLINIC_TEMPLATE_BUCKET)
        .upload(path, input.file, { contentType: input.file.type || undefined, upsert: false });
      if (uploadError) throw uploadError;

      let version = 1;
      let lineageId: string | null = null;
      if (input.replacesId) {
        const { data: prev } = await (supabase.from('clinic_document_templates' as any) as any)
          .select('version, lineage_id')
          .eq('id', input.replacesId)
          .maybeSingle();
        version = ((prev as any)?.version ?? 1) + 1;
        lineageId = (prev as any)?.lineage_id ?? null;
      }

      const approved = !!input.approveImmediately;

      const { data: inserted, error } = await (
        supabase.from('clinic_document_templates' as any) as any
      )
        .insert({
          clinic_id: input.clinicId,
          branch_id: input.branchId || null,
          doctor_id: input.doctorId || null,
          category: input.category,
          template_name: input.templateName,
          description: input.description || null,
          language: input.language || 'en',
          notes: input.notes || null,
          version,
          lineage_id: lineageId,
          replaces_id: input.replacesId || null,
          status: approved ? 'approved' : 'draft',
          approved_by: approved ? auth?.user?.id ?? null : null,
          approved_at: approved ? new Date().toISOString() : null,
          file_path: path,
          file_name: input.file.name,
          file_type: input.file.type || null,
          file_size: input.file.size,
          uploaded_by: auth?.user?.id ?? null,
        })
        .select('id')
        .single();
      if (error) {
        await supabase.storage.from(CLINIC_TEMPLATE_BUCKET).remove([path]);
        throw error;
      }

      // Only branding-style documents (one per clinic) are exclusive. Consent
      // forms and questionnaires are procedure-specific, so many stay active.
      if (isExclusiveActiveCategory(input.category)) {
        await (supabase.from('clinic_document_templates' as any) as any)
          .update({ is_active: false })
          .eq('clinic_id', input.clinicId)
          .eq('category', input.category)
          .neq('id', (inserted as any).id);
      }


      if (input.procedureIds?.length) {

        await (supabase.from('clinic_document_template_procedures' as any) as any).insert(
          input.procedureIds.map((procedure_id) => ({
            template_id: (inserted as any).id,
            procedure_id,
          }))
        );
      }

      if (input.replacesId) {
        await (supabase.from('clinic_document_templates' as any) as any)
          .update({ status: 'archived', is_active: false })
          .eq('id', input.replacesId);
      }

      await logClinicSettingsChange({
        clinicId: input.clinicId,
        branchId: input.branchId || null,
        area: 'document_template',
        itemId: `template_${input.category}`,
        action: input.replacesId ? 'update' : 'create',
        targetTable: 'clinic_document_templates',
        targetId: (inserted as any).id,
        summary: `${input.templateName} (${input.category}) v${version}${approved ? ' · approved' : ' · draft'}`,
        after: { template_name: input.templateName, category: input.category, version, status: approved ? 'approved' : 'draft', file_name: input.file.name },
      });

      return inserted as { id: string };
    },
    onSuccess: () => {
      invalidate();
      toast.success('Template uploaded.');
    },
    onError: (error: Error) => {
      console.error('Template upload failed', error);
      toast.error(error.message || 'Could not upload the template.');
    },
  });

  /**
   * Exactly one template may be active per clinic + category, so activating a
   * template deactivates the clinic's other files in the same category.
   */
  /**
   * Exactly one template may be active per clinic + category (+ branch scope), so activating a
   * template deactivates the clinic's other files in the same category and branch scope.
   */
  const setActiveMutation = useMutation({
    mutationFn: async ({
      id,
      isActive,
      exclusiveCategory,
      clinicIdOverride,
      branchId,
    }: {
      id: string;
      isActive: boolean;
      exclusiveCategory?: ClinicDocumentCategory | null;
      clinicIdOverride?: string | null;
      branchId?: string | null;
    }) => {
      const scopeClinic = clinicIdOverride ?? clinicId;
      if (isActive && exclusiveCategory && scopeClinic) {
        let deactivateQuery = (
          supabase.from('clinic_document_templates' as any) as any
        )
          .update({ is_active: false })
          .eq('clinic_id', scopeClinic)
          .eq('category', exclusiveCategory)
          .neq('id', id);

        if (branchId !== undefined) {
          if (branchId === null) {
            deactivateQuery = deactivateQuery.is('branch_id', null);
          } else {
            deactivateQuery = deactivateQuery.eq('branch_id', branchId);
          }
        }

        const { error: deactivateError } = await deactivateQuery;
        if (deactivateError) throw deactivateError;
      }
      const { error } = await (supabase.from('clinic_document_templates' as any) as any)
        .update({ is_active: isActive })
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      invalidate();
      queryClient.invalidateQueries({ queryKey: ['clinicActiveLetterhead'] });
      queryClient.invalidateQueries({ queryKey: ['clinicLetterheadPreview'] });
      toast.success('Template updated.');
    },
    onError: (error: Error) => toast.error(error.message || 'Could not update the template.'),
  });

  const deactivateAllLetterheads = useCallback(
    async (targetBranchId?: string | null) => {
      if (!clinicId) return;
      let query = (supabase.from('clinic_document_templates' as any) as any)
        .update({ is_active: false })
        .eq('clinic_id', clinicId)
        .eq('category', 'letterhead');

      if (targetBranchId && targetBranchId !== 'all') {
        query = query.eq('branch_id', targetBranchId);
      }

      const { error } = await query;
      if (error) {
        toast.error(error.message || 'Could not disable letterheads');
        return;
      }
      invalidate();
      queryClient.invalidateQueries({ queryKey: ['clinicActiveLetterhead'] });
      queryClient.invalidateQueries({ queryKey: ['clinicLetterheadPreview'] });
      toast.success(
        targetBranchId && targetBranchId !== 'all'
          ? 'Letterhead disabled for this branch.'
          : 'All letterheads disabled. Plain paper / digital branding active.'
      );
    },
    [clinicId, invalidate, queryClient]
  );

  /** Draft → pending review → approved / archived. */
  const setStatusMutation = useMutation({
    mutationFn: async ({
      id,
      status,
      category: itemCategory,
      branchId,
    }: {
      id: string;
      status: ClinicDocumentStatus;
      category?: ClinicDocumentCategory;
      branchId?: string | null;
    }) => {
      const { data: auth } = await supabase.auth.getUser();
      const patch: Record<string, unknown> = { status };
      if (status === 'approved') {
        patch.approved_by = auth?.user?.id ?? null;
        patch.approved_at = new Date().toISOString();
        patch.is_active = true;

        // If approving a letterhead, deactivate others in the same scope so only ONE is active
        if ((itemCategory === 'letterhead' || category === 'letterhead') && clinicId) {
          let deact = (supabase.from('clinic_document_templates' as any) as any)
            .update({ is_active: false })
            .eq('clinic_id', clinicId)
            .eq('category', 'letterhead')
            .neq('id', id);
          if (branchId !== undefined) {
            deact = branchId ? deact.eq('branch_id', branchId) : deact.is('branch_id', null);
          }
          await deact;
        }
      }
      if (status === 'archived') patch.is_active = false;
      const { error } = await (supabase.from('clinic_document_templates' as any) as any)
        .update(patch)
        .eq('id', id);
      if (error) throw error;

      if (clinicId) {
        await logClinicSettingsChange({
          clinicId,
          area: 'document_template',
          action: 'update',
          targetTable: 'clinic_document_templates',
          targetId: id,
          summary: `Template status set to ${status}`,
          after: { status },
        });
      }
    },
    onSuccess: (_data, variables) => {
      invalidate();
      queryClient.invalidateQueries({ queryKey: ['clinicActiveLetterhead'] });
      queryClient.invalidateQueries({ queryKey: ['clinicLetterheadPreview'] });
      toast.success(`Template moved to “${CLINIC_DOCUMENT_STATUS_LABEL[variables.status]}”.`);
    },
    onError: (error: Error) => toast.error(error.message || 'Could not change the status.'),
  });

  /** Make an older version the live one again; newer siblings are archived. */
  const rollbackMutation = useMutation({
    mutationFn: async (template: ClinicDocumentTemplate) => {
      const { data: auth } = await supabase.auth.getUser();
      const { error: archiveError } = await (
        supabase.from('clinic_document_templates' as any) as any
      )
        .update({ status: 'archived', is_active: false })
        .eq('lineage_id', template.lineage_id)
        .neq('id', template.id);
      if (archiveError) throw archiveError;

      const { error } = await (supabase.from('clinic_document_templates' as any) as any)
        .update({
          status: 'approved',
          is_active: true,
          approved_by: auth?.user?.id ?? null,
          approved_at: new Date().toISOString(),
        })
        .eq('id', template.id);
      if (error) throw error;

      await logClinicSettingsChange({
        clinicId: template.clinic_id,
        area: 'document_template',
        action: 'update',
        targetTable: 'clinic_document_templates',
        targetId: template.id,
        summary: `Rolled back “${template.template_name}” to v${template.version}`,
        after: { status: 'approved', version: template.version },
      });
    },
    onSuccess: () => {
      invalidate();
      toast.success('Rolled back to the selected version.');
    },
    onError: (error: Error) => toast.error(error.message || 'Could not roll back.'),
  });

  const deleteMutation = useMutation({
    mutationFn: async (template: ClinicDocumentTemplate) => {
      const { data: gone, error } = await (supabase.from('clinic_document_templates' as any) as any)
        .delete()
        .eq('id', template.id)
        .select('id');
      if (error && (error as any).code !== '23503') throw error;
      if (error || !gone || gone.length === 0) {
        // Still referenced or delete blocked by access rules: archive instead, and never fake success.
        const { data: upd, error: e2 } = await (supabase.from('clinic_document_templates' as any) as any)
          .update({ status: 'archived', is_active: false })
          .eq('id', template.id)
          .select('id');
        if (e2) throw e2;
        if (!upd || upd.length === 0) throw new Error("You don't have permission to remove this form. Ask the clinic owner.");
      } else {
        await supabase.storage.from(CLINIC_TEMPLATE_BUCKET).remove([template.file_path]);
      }

      await logClinicSettingsChange({
        clinicId: template.clinic_id,
        area: 'document_template',
        action: 'delete',
        targetTable: 'clinic_document_templates',
        targetId: template.id,
        summary: `Removed “${template.template_name}” (${template.category})`,
        before: { template_name: template.template_name, category: template.category, version: template.version },
      });
    },
    onSuccess: () => {
      invalidate();
      toast.success('Template removed.');
    },
    onError: (error: Error) => toast.error(error.message || 'Could not remove the template.'),
  });

  /** Persist the A4 print margins used when printing on this letterhead. */
  const saveMarginsMutation = useMutation({
    mutationFn: async ({
      template,
      margins,
    }: {
      template: ClinicDocumentTemplate;
      margins: TemplatePrintMargins;
    }) => {
      const { error } = await (supabase.from('clinic_document_templates' as any) as any)
        .update({ print_margins: margins })
        .eq('id', template.id);
      if (error) throw error;

      await logClinicSettingsChange({
        clinicId: template.clinic_id,
        area: 'document_template',
        action: 'update',
        targetTable: 'clinic_document_templates',
        targetId: template.id,
        summary: `Print margins saved for “${template.template_name}”`,
        before: { print_margins: template.print_margins },
        after: { print_margins: margins },
      });
    },
    onSuccess: () => {
      invalidate();
      toast.success('Print margins saved for this letterhead.');
    },
    onError: (error: Error) => toast.error(error.message || 'Could not save the margins.'),
  });


  const getSignedUrl = useCallback(async (filePath: string) => {
    const { data, error } = await supabase.storage
      .from(CLINIC_TEMPLATE_BUCKET)
      .createSignedUrl(filePath, 3600);
    if (error || !data?.signedUrl) {
      toast.error('Could not open the file.');
      return null;
    }
    return data.signedUrl;
  }, []);

  const templates = templatesQuery.data ?? [];

  /** Latest version per lineage, with the full history attached. */
  const versionGroups = useMemo<TemplateVersionGroup[]>(() => {
    const byLineage = new Map<string, ClinicDocumentTemplate[]>();
    templates.forEach((t) => {
      const key = t.lineage_id ?? t.id;
      byLineage.set(key, [...(byLineage.get(key) ?? []), t]);
    });
    return Array.from(byLineage.entries())
      .map(([lineageId, versions]) => {
        const sorted = [...versions].sort((a, b) => b.version - a.version);
        const current =
          sorted.find((v) => v.status === 'approved' && v.is_active) ?? sorted[0];
        return { lineageId, current, versions: sorted };
      })
      .sort((a, b) => (a.current.created_at < b.current.created_at ? 1 : -1));
  }, [templates]);

  return {
    templates,
    versionGroups,
    isLoading: templatesQuery.isLoading,
    error: templatesQuery.error,
    refetch: templatesQuery.refetch,
    uploadTemplate: uploadMutation.mutateAsync,
    isUploading: uploadMutation.isPending,
    setTemplateActive: setActiveMutation.mutate,
    setTemplateStatus: setStatusMutation.mutate,
    deactivateAllLetterheads,
    rollbackToVersion: rollbackMutation.mutate,
    deleteTemplate: deleteMutation.mutate,
    saveTemplateMargins: saveMarginsMutation.mutateAsync,
    isSavingMargins: saveMarginsMutation.isPending,
    getSignedUrl,
  };
}

