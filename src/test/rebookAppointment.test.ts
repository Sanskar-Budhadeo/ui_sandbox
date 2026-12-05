import { beforeEach, describe, expect, it, vi } from 'vitest';
const state = vi.hoisted(() => ({
  source: { id: 'old', clinic_id: 'clinic-A', branch_id: null, resource_id: 'room-A', patient_id: 'patient-A', doctor_id: 'doctor-A', therapist_id: 'therapist-A', procedure_id: 'laser-A', appointment_type: 'Laser', appointment_category: 'clinical', consultation_mode: 'in_person', scan_intent: null, visit_type: 'follow_up', appointment_date: '2026-10-20T10:00:00Z', duration_minutes: 45, notes: 'Sensitive skin' },
  services: [{ procedure_id: 'laser-A', service_name: 'Laser', service_category: 'procedure', price: 2400, duration_minutes: 45 }],
  readError: false, copyError: false, inserts: vi.fn(), updates: vi.fn(), selects: vi.fn(),
}));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {
  from: (table: string) => {
    let operation = 'select';
    const q: any = {
      select: (columns: string) => { state.selects(table, columns); return q; },
      eq: () => q,
      insert: (payload: unknown) => { operation = 'insert'; state.inserts(table, payload); return q; },
      update: (payload: unknown) => { operation = 'update'; state.updates(table, payload); return q; },
      single: () => Promise.resolve({ data: operation === 'insert' ? { id: 'new' } : state.source, error: null }),
      then: (resolve: (value: unknown) => unknown) => Promise.resolve({
        data: table === 'appointment_services' && operation === 'select' ? state.services : null,
        error: table === 'appointment_services' && ((operation === 'select' && state.readError) || (operation === 'insert' && state.copyError)) ? new Error('Service failure') : null,
      }).then(resolve),
    };
    return q;
  },
} }));
import { rebookAppointment } from '@/lib/rebookAppointment';
import { appointmentServiceLabel, bookedServiceEntries, rebookingOrigin } from '@/lib/bookedServiceEntries';

beforeEach(() => { vi.clearAllMocks(); state.readError = false; state.copyError = false; });
describe('KAN-157 rebooking', () => {
  it('keeps the procedure, clinician, branch scope and actual service type', async () => {
    expect(await rebookAppointment('old', '2026-10-27T10:00:00Z')).toBe('new');
    expect(state.inserts).toHaveBeenCalledWith('appointments', expect.objectContaining({
      clinic_id: 'clinic-A', branch_id: null, doctor_id: 'doctor-A', therapist_id: 'therapist-A', procedure_id: 'laser-A', appointment_type: 'Laser', status: 'booked',
    }));
  });
  it('copies the exact service identity and agreed charge with supported columns', async () => {
    await rebookAppointment('old', '2026-10-27T10:00:00Z');
    expect(state.selects).toHaveBeenCalledWith('appointment_services', 'procedure_id, service_name, service_category, price, duration_minutes');
    expect(state.inserts).toHaveBeenCalledWith('appointment_services', [{ ...state.services[0], appointment_id: 'new' }]);
  });
  it('does not create a booking when the original service read fails', async () => {
    state.readError = true;
    await expect(rebookAppointment('old', '2026-10-27T10:00:00Z')).rejects.toThrow('Service failure');
    expect(state.inserts).not.toHaveBeenCalled();
  });
  it('cancels an incomplete booking instead of silently losing services', async () => {
    state.copyError = true;
    await expect(rebookAppointment('old', '2026-10-27T10:00:00Z')).rejects.toThrow('Service failure');
    expect(state.updates).toHaveBeenCalledWith('appointments', expect.objectContaining({ status: 'cancelled' }));
  });
  it('records previous booking context on both appointments', async () => {
    await rebookAppointment('old', '2026-10-27T10:00:00Z');
    expect(state.inserts).toHaveBeenCalledWith('appointment_logs', [
      expect.objectContaining({ appointment_id: 'old', action: 'rebooked' }),
      expect.objectContaining({ appointment_id: 'new', action: 'rebooked', action_details: expect.stringContaining('(old)') }),
    ]);
  });
  it('prefills rebooked invoice from its service snapshot, without a rebooked/consultation line', () => {
    expect(bookedServiceEntries({ id: 'laser-A' }, state.services, 'rebooked')).toEqual([
      { id: 'laser-A', name: 'Laser', agreedPrice: 2400 },
    ]);
    expect(bookedServiceEntries({}, [], 'rebooked')).toEqual([]);
  });
  it('retains zero agreed charges and named services without procedure IDs', () => {
    expect(bookedServiceEntries({}, [{ service_name: 'Included treatment', price: 0 }], 'rebooked'))
      .toEqual([{ id: undefined, name: 'Included treatment', agreedPrice: 0 }]);
  });
  it('uses services in patient history and extracts previous-booking context', () => {
    expect(appointmentServiceLabel({ appointment_type: 'rebooked', appointment_services: state.services })).toBe('Laser');
    expect(rebookingOrigin('Rebooked from appointment on Oct 20, 2026 (old)\nSensitive skin'))
      .toBe('Rebooked from appointment on Oct 20, 2026 (old)');
  });
});