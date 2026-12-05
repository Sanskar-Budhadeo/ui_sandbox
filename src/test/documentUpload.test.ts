import { act, renderHook } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { useDocumentUpload } from '@/shared/hooks/useDocumentUpload';

const mocks = vi.hoisted(() => ({ upload: vi.fn(), insert: vi.fn(), queue: vi.fn(), error: vi.fn() }));
vi.mock('@/lib/patients/documentOcr', () => ({ queueDocumentOcr: mocks.queue }));
vi.mock('sonner', () => ({ toast: { error: mocks.error, success: vi.fn(), warning: vi.fn() } }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {
  storage: { from: () => ({ upload: mocks.upload, remove: vi.fn() }) },
  from: () => ({ insert: (row: Record<string, unknown>) => {
    mocks.insert(row);
    return { select: () => ({ single: async () => ({ data: row, error: null }) }) };
  } }),
} }));

beforeEach(() => { vi.clearAllMocks(); mocks.upload.mockResolvedValue({ error: null }); mocks.queue.mockResolvedValue(undefined); });

it('saves doctor uploads in the supplied clinic and queues the saved document', async () => {
  const { result } = renderHook(() => useDocumentUpload());
  const file = new File(['report'], 'report.pdf', { type: 'application/pdf' });
  await act(async () => { await result.current.uploadDocument(file, { patientId: 'patient', doctorId: 'doctor', clinicId: 'clinic' }); });
  const row = mocks.insert.mock.calls[0]?.[0];
  expect(row).toMatchObject({ clinic_id: 'clinic', patient_id: 'patient', doctor_id: 'doctor' });
  expect(row.file_url).toBe(`historical-records/clinic/patient/${row.id}.pdf`);
  expect(mocks.queue).toHaveBeenCalledWith('clinic', [row.id]);
});

it('still blocks uploads when clinic context is unknown', async () => {
  const { result } = renderHook(() => useDocumentUpload());
  await act(async () => { expect(await result.current.uploadDocument(new File(['report'], 'report.pdf'), { patientId: 'patient', doctorId: 'doctor' })).toBeNull(); });
  expect(mocks.upload).not.toHaveBeenCalled();
  expect(mocks.insert).not.toHaveBeenCalled();
});