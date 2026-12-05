import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';

const state = vi.hoisted(() => ({
  calls: [] as Array<{ table: string; ops: Array<[string, unknown[]]> }>,
  rpc: vi.fn(),
  templateClinic: null as string | null,
  found: true,
}));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {
  rpc: state.rpc,
  from: (table: string) => {
    const rec = { table, ops: [] as Array<[string, unknown[]]> }; state.calls.push(rec);
    const q: any = new Proxy({}, { get: (_, method: string) => {
      if (method === 'then') return (resolve: any) => {
        const data = table === 'consent_templates'
          ? { id: 'shared', clinic_id: state.templateClinic, template_name: 'Consent', template_content: { sections: [] }, procedure_id: null }
          : table === 'clinic_procedures' || table === 'appointments' ? state.found ? { id: 'visit' } : null : [];
        return Promise.resolve({ data, error: null, count: 0 }).then(resolve);
      };
      return (...args: unknown[]) => { rec.ops.push([method, args]); return q; };
    } });
    return q;
  },
} }));
import { resolveVitalsContext, resolveVitalsClinicId, fetchLatestVitals } from '@/lib/vitalsContext';
import { applyClinicStockAdjustment } from '@/lib/clinicStockAdjustment';
import { linkClinicConsent } from '@/lib/linkClinicConsent';
import { useCalendarSummary } from '@/components/calendar/hooks/useCalendarSummary';

beforeEach(() => {
  state.calls.length = 0; state.templateClinic = null; state.found = true;
  state.rpc.mockReset().mockResolvedValue({ data: 1, error: null });
});
describe('remaining clinic audit boundaries', () => {
  it('does not read vitals or infer patient clinic when no clinic is selected', async () => {
    expect(await fetchLatestVitals({ patientId: 'patient' })).toBeNull();
    expect(await resolveVitalsClinicId({ patientId: 'patient' })).toBeNull();
    await expect(resolveVitalsContext({ patientId: 'patient' })).rejects.toThrow('Select a clinic');
    expect(state.calls).toHaveLength(0);
  });
  it('scopes all recent token and scan fallbacks to clinic B and the patient', async () => {
    await resolveVitalsContext({ patientId: 'patient', clinicId: 'clinic-B' });
    expect(state.calls).toHaveLength(2);
    for (const call of state.calls) {
      expect(call.ops).toContainEqual(['eq', ['clinic_id', 'clinic-B']]);
      expect(call.ops).toContainEqual(['eq', ['patient_id', 'patient']]);
    }
  });
  it('rejects an appointment outside the selected clinic before looking up children', async () => {
    state.found = false;
    await expect(resolveVitalsContext({ patientId: 'patient', clinicId: 'clinic-B', appointmentId: 'visit-A' })).rejects.toThrow('Visit does not belong');
    expect(state.calls).toHaveLength(1);
    expect(state.calls[0].ops).toContainEqual(['eq', ['clinic_id', 'clinic-B']]);
  });
  it('scopes appointment and recent vitals reads to clinic B', async () => {
    await fetchLatestVitals({ patientId: 'patient', clinicId: 'clinic-B', appointmentId: 'visit' });
    expect(state.calls[0].ops).toContainEqual(['eq', ['clinic_id', 'clinic-B']]);
  });
  it('does not load calendar totals from a branch without clinic context', async () => {
    const hook = renderHook(() => useCalendarSummary({ date: new Date('2026-11-02'), branchId: 'branch-A' }));
    await waitFor(() => expect(hook.result.current.loading).toBe(false));
    expect(state.calls).toHaveLength(0);
  });
  it('scopes calendar package counts via clinic-owned packages', async () => {
    const hook = renderHook(() => useCalendarSummary({ date: new Date('2026-11-02'), clinicId: 'clinic-B', branchId: 'branch-B' }));
    await waitFor(() => expect(hook.result.current.loading).toBe(false));
    expect(state.calls.find(c => c.table === 'package_session_usage')?.ops).toContainEqual(['eq', ['package.clinic_id', 'clinic-B']]);
    expect(state.calls.find(c => c.table === 'invoices')?.ops).toContainEqual(['eq', ['clinic_id', 'clinic-B']]);
  });
  it('sends stock changes once with reviewed quantity for server locking and stale-count validation', async () => {
    expect(await applyClinicStockAdjustment({ clinicId: 'clinic-B', branchId: 'branch-B', rows: [{ item_id: 'item-B', expected_quantity: 5, new_quantity: 7 }] })).toBe(1);
    expect(state.rpc).toHaveBeenCalledExactlyOnceWith('apply_clinic_stock_adjustments', {
      p_clinic_id: 'clinic-B', p_branch_id: 'branch-B', p_rows: [{ item_id: 'item-B', expected_quantity: 5, new_quantity: 7 }], p_file_name: 'inline_adjustment', p_audit_id: null,
    });
    expect(state.calls).toHaveLength(0);
  });
  it('does not submit stock changes without a clinic', async () => {
    await expect(applyClinicStockAdjustment({ rows: [] })).rejects.toThrow('Select a clinic');
    expect(state.rpc).not.toHaveBeenCalled();
  });
  it('propagates stock transaction failure instead of reporting success', async () => {
    state.rpc.mockResolvedValue({ data: null, error: new Error('Stock changed') });
    await expect(applyClinicStockAdjustment({ clinicId: 'clinic-B', rows: [] })).rejects.toThrow('Stock changed');
  });
  it('copies a global consent without updating its source', async () => {
    await linkClinicConsent('clinic-B', 'service-B', 'doctor', 'shared');
    const writes = state.calls.flatMap(c => c.ops.filter(([op]) => ['insert', 'update'].includes(op)));
    expect(writes).toHaveLength(1);
    expect(writes[0][0]).toBe('insert');
    expect(writes[0][1][0]).toMatchObject({ clinic_id: 'clinic-B', procedure_id: 'service-B', template_name: 'Consent' });
    expect(writes[0][1][0]).not.toHaveProperty('id');
  });
  it('updates only a clinic-owned unlinked consent', async () => {
    state.templateClinic = 'clinic-B';
    await linkClinicConsent('clinic-B', 'service-B', 'doctor', 'template-B');
    const write = state.calls.find(c => c.ops.some(([op]) => op === 'update'));
    expect(write?.ops).toContainEqual(['eq', ['clinic_id', 'clinic-B']]);
    expect(write?.ops).toContainEqual(['is', ['procedure_id', null]]);
  });
  it('rejects a consent link to a service outside the current clinic', async () => {
    state.found = false;
    await expect(linkClinicConsent('clinic-B', 'service-A', 'doctor', 'shared')).rejects.toThrow('Service unavailable');
    expect(state.calls).toHaveLength(1);
  });
});