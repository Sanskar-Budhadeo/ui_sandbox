import { supabase } from '@/integrations/supabase/client';

/**
 * Onboarding history helpers.
 *
 * Every meaningful action taken inside a clinic setup session is appended to
 * `clinic_setup_events`, and every uploaded file is recorded in
 * `clinic_setup_files`. Logging must never break the setup flow, so all calls
 * swallow their own errors.
 */

export type SetupEventStatus = 'success' | 'skipped' | 'failed' | 'info';

export interface SetupEventInput {
  sessionId: string | null | undefined;
  clinicId?: string | null;
  stepNumber?: number | null;
  stepKey?: string | null;
  action: string;
  status?: SetupEventStatus;
  message?: string | null;
  error?: unknown;
  payload?: Record<string, unknown> | null;
}

const serializeError = (error: unknown): Record<string, unknown> | null => {
  if (!error) return null;
  if (typeof error === 'string') return { message: error };
  const anyError = error as any;
  return {
    message: anyError.message ?? String(error),
    code: anyError.code ?? null,
    details: anyError.details ?? null,
    hint: anyError.hint ?? null,
  };
};

export async function logSetupEvent(input: SetupEventInput): Promise<void> {
  if (!input.sessionId) return;
  try {
    const { data: auth } = await supabase.auth.getUser();
    await supabase.from('clinic_setup_events').insert({
      session_id: input.sessionId,
      clinic_id: input.clinicId ?? null,
      step_number: input.stepNumber ?? null,
      step_key: input.stepKey ?? null,
      action: input.action,
      status: input.status ?? 'success',
      message: input.message ?? null,
      error_details: serializeError(input.error) as any,
      payload: (input.payload ?? null) as any,
      created_by: auth?.user?.id ?? null,
    });
  } catch (err) {
    console.warn('[setupLog] could not record event', input.action, err);
  }
}

export type SetupFilePurpose = 'logo' | 'patients' | 'masters' | 'staff' | 'doctors' | 'other';
export type SetupFileStatus = 'uploaded' | 'processing' | 'imported' | 'partial' | 'failed';

export interface RecordSetupFileInput {
  sessionId: string | null | undefined;
  clinicId?: string | null;
  purpose: SetupFilePurpose;
  file: File;
  rowCount?: number | null;
  importStatus?: SetupFileStatus;
  error?: unknown;
}

const sanitizeName = (name: string) => name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-120);

/**
 * Uploads an onboarding file to the private `clinic-onboarding` bucket under the
 * session and records it in the onboarding history. Returns the stored path, or
 * null when the upload could not be completed.
 */
export async function recordSetupFile(input: RecordSetupFileInput): Promise<string | null> {
  if (!input.sessionId) return null;
  const path = `sessions/${input.sessionId}/${input.purpose}/${Date.now()}-${sanitizeName(input.file.name)}`;
  try {
    const { error: uploadError } = await supabase.storage
      .from('clinic-onboarding')
      .upload(path, input.file, { upsert: false, contentType: input.file.type || undefined });
    if (uploadError) throw uploadError;

    const { data: auth } = await supabase.auth.getUser();
    await supabase.from('clinic_setup_files').insert({
      session_id: input.sessionId,
      clinic_id: input.clinicId ?? null,
      purpose: input.purpose,
      original_file_name: input.file.name,
      storage_path: path,
      mime_type: input.file.type || null,
      file_size: input.file.size,
      row_count: input.rowCount ?? null,
      import_status: input.importStatus ?? 'uploaded',
      error_details: serializeError(input.error) as any,
      created_by: auth?.user?.id ?? null,
    });

    await logSetupEvent({
      sessionId: input.sessionId,
      clinicId: input.clinicId,
      stepKey: input.purpose,
      action: 'file_uploaded',
      status: input.importStatus === 'failed' ? 'failed' : 'success',
      message: `${input.file.name} stored for ${input.purpose}`,
      payload: { storage_path: path, row_count: input.rowCount ?? null },
    });

    return path;
  } catch (err) {
    await logSetupEvent({
      sessionId: input.sessionId,
      clinicId: input.clinicId,
      stepKey: input.purpose,
      action: 'file_upload_failed',
      status: 'failed',
      message: `Could not store ${input.file.name}`,
      error: err,
    });
    return null;
  }
}

/** Updates the import outcome of an already-stored onboarding file. */
export async function updateSetupFileStatus(
  storagePath: string,
  importStatus: SetupFileStatus,
  rowCount?: number | null,
  error?: unknown,
): Promise<void> {
  try {
    await supabase
      .from('clinic_setup_files')
      .update({
        import_status: importStatus,
        row_count: rowCount ?? null,
        error_details: serializeError(error) as any,
      })
      .eq('storage_path', storagePath);
  } catch (err) {
    console.warn('[setupLog] could not update file status', err);
  }
}
