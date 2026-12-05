import { describe, expect, it, vi } from 'vitest';
import { exportDoctorPatients } from '@/lib/patients/exportDoctorPatients';

describe('doctor patient export', () => {
  it('fails closed without a clinic', async () => {
    const rpc = vi.fn();
    await expect(exportDoctorPatients({ rpc }, '')).rejects.toThrow('Select a clinic');
    expect(rpc).not.toHaveBeenCalled();
  });
  it('reads all pages with the same clinic and selected branch', async () => {
    const rpc = vi.fn().mockResolvedValueOnce({ data: { rows: Array.from({ length: 100 }, (_, i) => ({ patient: { full_name: `Patient ${i}` } })), total: 101 } })
      .mockResolvedValueOnce({ data: { rows: [{ clinic_patient_id: 'P101', patient: { full_name: 'Last patient' } }], total: 101 } });
    const rows = await exportDoctorPatients({ rpc }, 'clinic-A', 'branch-A');
    expect(rows).toHaveLength(101);
    expect(rows[100]['Patient ID']).toBe('P101');
    expect(rpc.mock.calls.map(call => call[1])).toEqual([
      expect.objectContaining({ p_clinic_id: 'clinic-A', p_branch_id: 'branch-A', p_offset: 0 }),
      expect.objectContaining({ p_clinic_id: 'clinic-A', p_branch_id: 'branch-A', p_offset: 100 }),
    ]);
  });
  it('does not return a partial export after a read failure', async () => {
    const rpc = vi.fn().mockResolvedValue({ error: new Error('Access denied') });
    await expect(exportDoctorPatients({ rpc }, 'clinic-A')).rejects.toThrow('Access denied');
  });
});