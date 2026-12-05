/**
 * Professional credential documents (licences, degree certificates, ID proofs)
 * for doctors and clinic staff. Files live in private storage buckets; metadata
 * lives in `professional_credentials`.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { logClinicSettingsChange } from '@/lib/audit/clinicSettingsAudit';

export type CredentialSubjectType = 'doctor' | 'staff';

export const CREDENTIAL_BUCKETS: Record<CredentialSubjectType, string> = {
  doctor: 'doctor-verification',
  staff: 'staff-credentials',
};

export interface ProfessionalCredential {
  id: string;
  clinic_id: string;
  subject_type: string;
  subject_id: string;
  document_type: string;
  document_name: string | null;
  bucket_id: string;
  file_path: string;
  file_name: string;
  file_type: string | null;
  file_size: number | null;
  issuing_authority: string | null;
  reference_number: string | null;
  issued_on: string | null;
  expires_on: string | null;
  notes: string | null;
  is_verified: boolean;
  uploaded_by: string | null;
  created_at: string;
  updated_at: string;
}

export const DOCTOR_DOCUMENT_TYPES = [
  { value: 'medical_license', label: 'Medical Licence Copy' },
  { value: 'registration_certificate', label: 'Council Registration Certificate' },
  { value: 'degree_certificate', label: 'Degree / Qualification Certificate' },
  { value: 'specialisation_certificate', label: 'Specialisation Certificate' },
  { value: 'id_proof', label: 'Government ID Proof' },
  { value: 'indemnity_insurance', label: 'Indemnity Insurance' },
  { value: 'other', label: 'Other Document' },
] as const;

export const STAFF_DOCUMENT_TYPES = [
  { value: 'professional_certificate', label: 'Professional / Therapy Certificate' },
  { value: 'nursing_registration', label: 'Nursing / Council Registration' },
  { value: 'training_certificate', label: 'Training Certificate' },
  { value: 'degree_certificate', label: 'Degree / Diploma' },
  { value: 'id_proof', label: 'Government ID Proof' },
  { value: 'employment_contract', label: 'Employment Contract' },
  { value: 'other', label: 'Other Document' },
] as const;

export function documentTypesFor(subjectType: CredentialSubjectType) {
  return subjectType === 'doctor' ? DOCTOR_DOCUMENT_TYPES : STAFF_DOCUMENT_TYPES;
}

export function documentTypeLabel(subjectType: CredentialSubjectType, value: string) {
  const match = documentTypesFor(subjectType).find((t) => t.value === value);
  return match?.label ?? value.replace(/_/g, ' ');
}

/** days until expiry — negative when already expired, null when no expiry set */
export function daysUntilExpiry(expiresOn: string | null): number | null {
  if (!expiresOn) return null;
  const diff = new Date(expiresOn).getTime() - Date.now();
  return Math.ceil(diff / 86_400_000);
}

export interface CredentialDraft {
  documentType: string;
  documentName?: string;
  issuingAuthority?: string;
  referenceNumber?: string;
  issuedOn?: string;
  expiresOn?: string;
  notes?: string;
  file: File;
}

function sanitize(name: string) {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_');
}

/**
 * Uploads one credential file and records its metadata. Safe to call outside a
 * React component (used by the onboarding wizard after the doctor is created).
 */
export async function saveCredential(params: {
  clinicId: string;
  subjectType: CredentialSubjectType;
  subjectId: string;
  draft: CredentialDraft;
}): Promise<ProfessionalCredential> {
  const { clinicId, subjectType, subjectId, draft } = params;
  const bucket = CREDENTIAL_BUCKETS[subjectType];
  const path = `${clinicId}/${subjectType}/${subjectId}/${Date.now()}-${sanitize(draft.file.name)}`;

  const { error: uploadError } = await supabase.storage
    .from(bucket)
    .upload(path, draft.file, { upsert: false, contentType: draft.file.type || undefined });
  if (uploadError) throw uploadError;

  const { data, error } = await supabase
    .from('professional_credentials')
    .insert({
      clinic_id: clinicId,
      subject_type: subjectType,
      subject_id: subjectId,
      document_type: draft.documentType,
      document_name: draft.documentName || null,
      bucket_id: bucket,
      file_path: path,
      file_name: draft.file.name,
      file_type: draft.file.type || null,
      file_size: draft.file.size ?? null,
      issuing_authority: draft.issuingAuthority || null,
      reference_number: draft.referenceNumber || null,
      issued_on: draft.issuedOn || null,
      expires_on: draft.expiresOn || null,
      notes: draft.notes || null,
      uploaded_by: (await supabase.auth.getUser()).data.user?.id ?? null,
    })
    .select()
    .single();

  if (error) {
    // don't leave an orphan file behind
    await supabase.storage.from(bucket).remove([path]);
    throw error;
  }

  await logClinicSettingsChange({
    clinicId,
    area: 'credentials',
    action: 'uploaded',
    targetTable: 'professional_credentials',
    targetId: data.id,
    summary: `${subjectType === 'doctor' ? 'Doctor' : 'Staff'} document uploaded: ${documentTypeLabel(subjectType, draft.documentType)}`,
    after: { document_type: draft.documentType, file_name: draft.file.name, expires_on: draft.expiresOn || null },
  });

  return data as unknown as ProfessionalCredential;
}

export async function getCredentialUrl(credential: ProfessionalCredential): Promise<string | null> {
  const { data, error } = await supabase.storage
    .from(credential.bucket_id)
    .createSignedUrl(credential.file_path, 300);
  if (error) {
    console.error('[credentials] signed url failed', error);
    return null;
  }
  return data?.signedUrl ?? null;
}

export function useProfessionalCredentials(
  subjectType: CredentialSubjectType,
  subjectId: string | null | undefined,
) {
  return useQuery({
    queryKey: ['professional-credentials', subjectType, subjectId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('professional_credentials')
        .select('*')
        .eq('subject_type', subjectType)
        .eq('subject_id', subjectId as string)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as ProfessionalCredential[];
    },
    enabled: !!subjectId,
  });
}

export function useCredentialMutations(
  subjectType: CredentialSubjectType,
  subjectId: string | null | undefined,
  clinicId: string | null | undefined,
) {
  const queryClient = useQueryClient();
  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ['professional-credentials', subjectType, subjectId] });

  const upload = useMutation({
    mutationFn: async (draft: CredentialDraft) => {
      if (!clinicId || !subjectId) throw new Error('Missing clinic or record reference');
      return saveCredential({ clinicId, subjectType, subjectId, draft });
    },
    onSuccess: () => {
      toast.success('Document uploaded');
      invalidate();
    },
    onError: (err: any) => toast.error(err?.message || 'Upload failed'),
  });

  const remove = useMutation({
    mutationFn: async (credential: ProfessionalCredential) => {
      await supabase.storage.from(credential.bucket_id).remove([credential.file_path]);
      const { error } = await supabase
        .from('professional_credentials')
        .delete()
        .eq('id', credential.id);
      if (error) throw error;
      await logClinicSettingsChange({
        clinicId: credential.clinic_id,
        area: 'credentials',
        action: 'deleted',
        targetTable: 'professional_credentials',
        targetId: credential.id,
        summary: `Document removed: ${documentTypeLabel(subjectType, credential.document_type)}`,
        before: { document_type: credential.document_type, file_name: credential.file_name },
      });
    },
    onSuccess: () => {
      toast.success('Document removed');
      invalidate();
    },
    onError: (err: any) => toast.error(err?.message || 'Could not remove document'),
  });

  return { upload, remove };
}
