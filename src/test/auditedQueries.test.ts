import { beforeEach, describe, expect, it, vi } from 'vitest';
const state = vi.hoisted(() => ({ calls: [] as Array<{ table: string; ops: Array<[string, unknown[]]> }>, rows: {} as Record<string, any>, errorTable: '' }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: (table: string) => {
  const call = { table, ops: [] as Array<[string, unknown[]]> }; state.calls.push(call);
  const q: any = new Proxy({}, { get: (_, op: string) => op === 'then'
    ? (resolve: any) => Promise.resolve({ data: state.rows[table] ?? [], error: table === state.errorTable ? new Error('Read failed') : null }).then(resolve)
    : (...args: unknown[]) => { call.ops.push([op, args]); return q; } });
  return q;
} } }));
import { loadLoyaltyMembers, loadStaffTransferHistory, loadPatientProcedureSessions, loadProcedureReminders, loadProcedureReportSession } from '@/lib/auditedQueries';
import { parseJsonConfig, parseQrToken } from '@/lib/jsonValidation';
beforeEach(() => { state.calls.length = 0; state.rows = {}; state.errorTable = ''; });
describe('verified runtime query repairs', () => {
  it('hydrates loyalty profiles without a nonexistent foreign key and limits membership to clinic B', async () => {
    state.rows.patient_loyalty = [{ id: 'm', patient_id: 'p', available_points: 12 }];
    state.rows.profiles = [{ id: 'p', full_name: 'Patient B' }];
    expect((await loadLoyaltyMembers('clinic-B', ['program-B']))[0].patient.full_name).toBe('Patient B');
    expect(state.calls[0].ops).toContainEqual(['eq', ['clinic_id', 'clinic-B']]);
    expect(state.calls[0].ops).toContainEqual(['in', ['program_id', ['program-B']]]);
    expect(state.calls[0].ops).toContainEqual(['select', ['*']]);
  });
  it('hydrates transfer branch names using only the current clinic', async () => {
    state.rows.staff_transfer_log = [{ from_branch_id: 'old', to_branch_id: 'new' }];
    state.rows.clinic_branches = [{ id: 'new', branch_name: 'Branch B' }];
    expect((await loadStaffTransferHistory('clinic-B', 'staff-B'))[0].to_branch?.branch_name).toBe('Branch B');
    for (const call of state.calls) expect(call.ops).toContainEqual(['eq', ['clinic_id', 'clinic-B']]);
    expect(state.calls[0].ops).toContainEqual(['eq', ['staff_id', 'staff-B']]);
  });
  it('filters consumer sessions through their patient booking and uses scheduled_date', async () => {
    await loadPatientProcedureSessions('patient-B');
    expect(state.calls[0].ops).toContainEqual(['eq', ['booking.patient_id', 'patient-B']]);
    expect(state.calls[0].ops).toContainEqual(['order', ['scheduled_date', { ascending: false }]]);
    expect(state.calls[0].ops.find(o => o[0] === 'select')?.[1][0]).not.toContain('session_date');
  });
  it('scopes reminders through bookings and filters only real reminder columns', async () => {
    state.rows.procedure_reminders = [{ id: 'r', booking: { doctor: { full_name: 'Doctor B' }, procedure: { procedure_name: 'Laser' } } }];
    const rows = await loadProcedureReminders({ clinicId: 'clinic-B', doctorId: 'doctor-B', branchId: 'branch-B', status: 'pending', channel: 'whatsapp' });
    expect(rows[0].procedure_name).toBe('Laser');
    for (const filter of [['booking.clinic_id', 'clinic-B'], ['booking.doctor_id', 'doctor-B'], ['booking.branch_id', 'branch-B'], ['delivery_status', 'pending'], ['delivery_method', 'whatsapp']])
      expect(state.calls[0].ops).toContainEqual(['eq', filter]);
    expect(state.calls[0].ops).toContainEqual(['order', ['scheduled_time', { ascending: false }]]);
  });
  it('uses scan ID, patient and clinic for procedure report lookup, not the scan-session ID', async () => {
    await loadProcedureReportSession('clinic-B', 'patient-B', 'scan-B');
    for (const filter of [['scan_id', 'scan-B'], ['procedure_bookings.clinic_id', 'clinic-B'], ['procedure_bookings.patient_id', 'patient-B']])
      expect(state.calls[0].ops).toContainEqual(['eq', filter]);
  });
  it('fails closed for unknown clinic on all clinic-owned helpers', async () => {
    await loadLoyaltyMembers('', ['p']); await loadStaffTransferHistory('', 's');
    await loadProcedureReminders({ clinicId: '', status: 'all', channel: 'all' });
    await loadProcedureReportSession('', 'p', 'scan');
    expect(state.calls).toEqual([]);
  });
  it('reports database errors rather than returning an empty success', async () => {
    state.errorTable = 'procedure_sessions';
    await expect(loadPatientProcedureSessions('p')).rejects.toThrow('Read failed');
  });
});
describe('JSON validation', () => {
  it('accepts JSON text and already parsed objects without overwriting configuration', () => {
    expect(parseJsonConfig('{"score":2}', 'Metrics')).toEqual({ score: 2 });
    expect(parseJsonConfig({ score: 2 }, 'Metrics')).toEqual({ score: 2 });
  });
  it('rejects malformed or primitive configuration', () => {
    expect(() => parseJsonConfig('{', 'Metrics')).toThrow('valid JSON');
    expect(() => parseJsonConfig('null', 'Metrics')).toThrow('object or array');
  });
  it('validates QR structure before encryption and rejects plain tokens', () => {
    const payload = { deviceCode: 'device', pin: 'test-pin', tokenId: 'token', expiresAt: '2026-11-03T15:30:00Z' };
    expect(parseQrToken(JSON.stringify(payload))).toEqual(payload);
    expect(() => parseQrToken('plain-token')).toThrow('Invalid QR');
    expect(() => parseQrToken({ ...payload, expiresAt: 'bad-date' })).toThrow('Invalid QR');
    expect(() => parseQrToken({})).toThrow('Invalid QR');
  });
});