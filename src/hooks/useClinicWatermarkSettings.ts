import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { invalidateClinicState } from '@/lib/clinicStateInvalidation';

export interface DocumentWatermarkTypes {
  invoices: boolean;
  prescriptions: boolean;
  consents: boolean;
  patient_intake_forms: boolean;
  diagnostic_reports: boolean;
  dermatoscope_reports: boolean;
  hair_trichoscopy_reports: boolean;
  case_sheets: boolean;
}

export interface DocumentWatermarkSettings {
  enabled: boolean;
  source: 'logo' | 'custom_image' | 'text';
  custom_text?: string;
  custom_image_url?: string | null;
  opacity: number; // 4 to 12 (percentage)
  angle: number; // typically -45 or 45
  layout_mode?: 'repeating' | 'centered';
  document_types: DocumentWatermarkTypes;
}

export const DEFAULT_DOCUMENT_WATERMARK_TYPES: DocumentWatermarkTypes = {
  invoices: true,
  prescriptions: true,
  consents: true,
  patient_intake_forms: true,
  diagnostic_reports: true,
  dermatoscope_reports: true,
  hair_trichoscopy_reports: true,
  case_sheets: true,
};

export const DEFAULT_WATERMARK_SETTINGS: DocumentWatermarkSettings = {
  enabled: false,
  source: 'logo',
  custom_text: '',
  custom_image_url: null,
  opacity: 7,
  angle: 45,
  layout_mode: 'repeating',
  document_types: { ...DEFAULT_DOCUMENT_WATERMARK_TYPES },
};

export interface DocumentTypeOption {
  key: keyof DocumentWatermarkTypes;
  label: string;
  description: string;
}

export const WATERMARK_DOCUMENT_TYPES: DocumentTypeOption[] = [
  { key: 'invoices', label: 'Tax Invoices & Receipts', description: 'Patient invoices, payment receipts and billing summaries' },
  { key: 'prescriptions', label: 'Prescriptions (Rx)', description: 'Digital prescription slips and printed medication plans' },
  { key: 'consents', label: 'Consent Forms', description: 'Procedure and treatment consent documentation' },
  { key: 'patient_intake_forms', label: 'Patient Intake Forms', description: 'New patient registration and intake history records' },
  { key: 'diagnostic_reports', label: 'Diagnostic Reports', description: 'General diagnostic and clinical laboratory reports' },
  { key: 'dermatoscope_reports', label: 'Dermatoscope Reports', description: 'Dermatoscope skin scan and lesion analysis reports' },
  { key: 'hair_trichoscopy_reports', label: 'Hair Trichoscopy Reports', description: 'Trichoscopy and follicle density examination reports' },
  { key: 'case_sheets', label: 'Case Sheets', description: 'DermaSheet clinical notes and consultation sheets' },
];

export function resolveWatermarkSettings(raw: unknown): DocumentWatermarkSettings {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_WATERMARK_SETTINGS };
  }
  const s = raw as Record<string, any>;
  const rawTypes = (s.document_types as Record<string, any>) || {};

  const resolvedTypes: DocumentWatermarkTypes = {
    invoices: rawTypes.invoices ?? DEFAULT_DOCUMENT_WATERMARK_TYPES.invoices,
    prescriptions: rawTypes.prescriptions ?? DEFAULT_DOCUMENT_WATERMARK_TYPES.prescriptions,
    consents: rawTypes.consents ?? DEFAULT_DOCUMENT_WATERMARK_TYPES.consents,
    patient_intake_forms: rawTypes.patient_intake_forms ?? DEFAULT_DOCUMENT_WATERMARK_TYPES.patient_intake_forms,
    diagnostic_reports: rawTypes.diagnostic_reports ?? DEFAULT_DOCUMENT_WATERMARK_TYPES.diagnostic_reports,
    dermatoscope_reports: rawTypes.dermatoscope_reports ?? DEFAULT_DOCUMENT_WATERMARK_TYPES.dermatoscope_reports,
    hair_trichoscopy_reports: rawTypes.hair_trichoscopy_reports ?? DEFAULT_DOCUMENT_WATERMARK_TYPES.hair_trichoscopy_reports,
    case_sheets: rawTypes.case_sheets ?? DEFAULT_DOCUMENT_WATERMARK_TYPES.case_sheets,
  };

  const opacityRaw = Number(s.opacity);
  const opacity = Number.isFinite(opacityRaw)
    ? Math.max(4, Math.min(12, Math.round(opacityRaw)))
    : DEFAULT_WATERMARK_SETTINGS.opacity;

  return {
    enabled: s.enabled === true,
    source: s.source === 'custom_image' ? 'custom_image' : s.source === 'text' ? 'text' : 'logo',
    custom_text: typeof s.custom_text === 'string' ? s.custom_text : '',
    custom_image_url: typeof s.custom_image_url === 'string' ? s.custom_image_url : null,
    opacity,
    angle: Number.isFinite(Number(s.angle)) ? Number(s.angle) : DEFAULT_WATERMARK_SETTINGS.angle,
    layout_mode: s.layout_mode === 'centered' ? 'centered' : 'repeating',
    document_types: resolvedTypes,
  };
}

export async function fetchClinicWatermarkSettings(clinicId?: string | null): Promise<{
  settings: DocumentWatermarkSettings;
  clinicName: string;
  clinicLogoUrl: string | null;
}> {
  try {
    let cid = clinicId;
    if (!cid) {
      const { resolveCurrentClinicId } = await import('@/utils/clinicLetterhead');
      cid = await resolveCurrentClinicId();
    }
    if (!cid) {
      return {
        settings: { ...DEFAULT_WATERMARK_SETTINGS },
        clinicName: '',
        clinicLogoUrl: null,
      };
    }

    const { data, error } = await supabase
      .from('clinics')
      .select('settings, clinic_name, clinic_logo_url')
      .eq('id', cid)
      .maybeSingle();

    if (error || !data) {
      return {
        settings: { ...DEFAULT_WATERMARK_SETTINGS },
        clinicName: '',
        clinicLogoUrl: null,
      };
    }

    const watermarkData = (data?.settings as Record<string, any>)?.watermark;
    return {
      settings: resolveWatermarkSettings(watermarkData),
      clinicName: data.clinic_name || '',
      clinicLogoUrl: data.clinic_logo_url || null,
    };
  } catch (err) {
    console.warn('Failed to fetch clinic watermark settings:', err);
    return {
      settings: { ...DEFAULT_WATERMARK_SETTINGS },
      clinicName: '',
      clinicLogoUrl: null,
    };
  }
}

export function useClinicWatermarkSettings(clinicId: string | null | undefined) {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['clinic-watermark-settings', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      if (!clinicId) return { ...DEFAULT_WATERMARK_SETTINGS };
      const { data, error } = await supabase
        .from('clinics')
        .select('settings, clinic_name, clinic_logo_url')
        .eq('id', clinicId)
        .single();

      if (error) throw error;
      const watermarkData = (data?.settings as Record<string, any>)?.watermark;
      return {
        settings: resolveWatermarkSettings(watermarkData),
        clinicName: data.clinic_name || '',
        clinicLogoUrl: data.clinic_logo_url || null,
      };
    },
  });

  const mutation = useMutation({
    mutationFn: async (updated: DocumentWatermarkSettings) => {
      if (!clinicId) throw new Error('Clinic ID is missing');

      // Clamping opacity between 4% and 12%
      const safeOpacity = Math.max(4, Math.min(12, Math.round(updated.opacity)));
      const payload: DocumentWatermarkSettings = {
        ...updated,
        opacity: safeOpacity,
        source: updated.source === 'custom_image' ? 'custom_image' : updated.source === 'text' ? 'text' : 'logo',
      };

      // Call secure server RPC
      const { data, error } = await supabase.rpc('set_clinic_watermark_settings' as any, {
        p_clinic_id: clinicId,
        p_settings: payload as any,
      });

      if (error) {
        // Fallback to direct clinics update if RPC is pending migration sync
        const { data: clinicData, error: fetchErr } = await supabase
          .from('clinics')
          .select('settings')
          .eq('id', clinicId)
          .single();
        if (fetchErr) throw error;

        const mergedSettings = {
          ...((clinicData?.settings as Record<string, any>) || {}),
          watermark: payload,
        };

        const { error: directErr } = await supabase
          .from('clinics')
          .update({
            settings: mergedSettings,
            updated_at: new Date().toISOString(),
          } as any)
          .eq('id', clinicId);

        if (directErr) throw directErr;
      }

      return payload;
    },
    onSuccess: (saved) => {
      void queryClient.invalidateQueries({ queryKey: ['clinic-watermark-settings', clinicId] });
      void invalidateClinicState(queryClient, clinicId);
      toast.success('Document watermark settings saved successfully');
    },
    onError: (err: any) => {
      toast.error('Failed to save watermark settings', {
        description: err.message || 'Please check your connection and permissions.',
      });
    },
  });

  return {
    settings: query.data?.settings ?? { ...DEFAULT_WATERMARK_SETTINGS },
    data: query.data?.settings ?? { ...DEFAULT_WATERMARK_SETTINGS },
    watermarkSettings: query.data?.settings ?? { ...DEFAULT_WATERMARK_SETTINGS },
    clinicName: query.data?.clinicName ?? '',
    clinicLogoUrl: query.data?.clinicLogoUrl ?? null,
    isLoading: query.isLoading,
    isSaving: mutation.isPending,
    saveSettings: mutation.mutateAsync,
  };
}
