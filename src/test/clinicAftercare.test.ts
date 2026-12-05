import { describe, expect, it, vi } from 'vitest';
import { loadClinicAftercare } from '../../supabase/functions/whatsapp-bot-webhook/aftercare';

function client(fail = false) {
  const queries: Record<string, any> = {};
  const from = vi.fn((table: string) => {
    const result = table === 'procedure_documentation' ? [{ procedure_id: 'p1', aftercare_instructions: 'Saved instructions' }]
      : table === 'procedure_bookings' ? [{ procedure_id: 'p1' }]
      : [{ id: 'p1', procedure_name: 'Clinic peel', post_care_instructions: 'Template instructions' }];
    const query: any = { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), order: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(), in: vi.fn().mockReturnThis(),
      then: (resolve: any) => Promise.resolve({ data: result, error: fail ? new Error('Query failed') : null }).then(resolve) };
    queries[table] = query;
    return query;
  });
  return { sb: { from } as any, queries, from };
}
describe('clinic assistant aftercare retrieval', () => {
  it('uses valid procedure names and preserves saved instructions verbatim', async () => {
    const c = client();
    expect(await loadClinicAftercare(c.sb, 'clinic-a', 'patient-a')).toEqual([{ procedure: 'Clinic peel', instructions: 'Saved instructions' }]);
    expect(c.queries.clinic_procedures.select).toHaveBeenCalledWith('id,procedure_name,post_care_instructions');
  });
  it('scopes documentation through its clinic-owned procedure and scopes bookings before limiting', async () => {
    const c = client(); await loadClinicAftercare(c.sb, 'clinic-a', 'patient-a');
    expect(c.queries.procedure_documentation.eq).toHaveBeenCalledWith('procedure.clinic_id', 'clinic-a');
    expect(c.queries.procedure_documentation.eq).toHaveBeenCalledWith('patient_id', 'patient-a');
    expect(c.queries.procedure_bookings.eq).toHaveBeenCalledWith('clinic_id', 'clinic-a');
    expect(c.queries.clinic_procedures.eq).toHaveBeenCalledWith('clinic_id', 'clinic-a');
  });
  it('fails closed on query errors or missing clinic identity', async () => {
    await expect(loadClinicAftercare(client(true).sb, 'clinic-a', 'patient-a')).rejects.toThrow('Query failed');
    const c = client(); await expect(loadClinicAftercare(c.sb, '', 'patient-a')).rejects.toThrow('Clinic and patient are required');
    expect(c.from).not.toHaveBeenCalled();
  });
});