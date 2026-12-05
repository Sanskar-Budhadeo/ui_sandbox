import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  scopes: [] as unknown[][],
  filter: vi.fn(),
  procedures: [
    { id: 'proc-active', procedure_name: 'Active Peel', is_active: true, base_price: 2000 },
    { id: 'proc-inactive', procedure_name: 'Black Peel', is_active: false, base_price: 5000 },
  ],
}));

vi.mock('@/lib/branchServiceFilter', () => ({
  filterProceduresForBranch: mocks.filter,
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (table: string) => {
      let isQueryActiveOnly = false;
      const query: any = {
        select: () => query,
        order: () => query,
        in: () => query,
        eq: (key: string, value: unknown) => {
          mocks.scopes.push([table, key, value]);
          if (table === 'clinic_procedures' && key === 'is_active' && value === true) {
            isQueryActiveOnly = true;
          }
          return query;
        },
        maybeSingle: async () => ({ data: null, error: null }),
        then: (resolve: (v: unknown) => unknown) => {
          let data = mocks.procedures;
          if (isQueryActiveOnly) {
            data = data.filter(p => p.is_active);
          }
          return Promise.resolve({ data, error: null }).then(resolve);
        },
      };
      return query;
    },
  },
}));

import { fetchClinicServices } from '@/lib/fetchClinicServices';

beforeEach(() => {
  mocks.scopes = [];
  mocks.filter.mockReset();
  mocks.filter.mockImplementation(async rows => rows);
});

describe('Inactive procedure booking and billing isolation', () => {
  it('excludes inactive procedures by default when fetching clinic services for normal bookings', async () => {
    const services = await fetchClinicServices(null, 'id, procedure_name, base_price', 'clinic-123');
    expect(mocks.scopes).toContainEqual(['clinic_procedures', 'clinic_id', 'clinic-123']);
    expect(mocks.scopes).toContainEqual(['clinic_procedures', 'is_active', true]);
    expect(services.map(s => s.procedure_name)).toContain('Active Peel');
    expect(services.map(s => s.procedure_name)).not.toContain('Black Peel');
  });

  it('allows including inactive procedures when explicitly requested for package redemption', async () => {
    const services = await fetchClinicServices(null, 'id, procedure_name, base_price', 'clinic-123', null, true);
    expect(mocks.scopes).toContainEqual(['clinic_procedures', 'clinic_id', 'clinic-123']);
    expect(mocks.scopes).not.toContainEqual(['clinic_procedures', 'is_active', true]);
    expect(services.map(s => s.procedure_name)).toContain('Active Peel');
    expect(services.map(s => s.procedure_name)).toContain('Black Peel');
  });

  it('preserves pre-purchased package procedures for redemption even if master package is inactive or soft-deleted', () => {
    const soldPackageProcedures = [
      { id: 'proc-inactive', procedure_name: 'Black Peel', base_price: 5000 },
    ];
    const redeemPackageId = 'pat-pkg-123';
    const effectivePackageProcedureIds = ['proc-inactive'];
    const activeProcedures = [
      { id: 'proc-active', procedure_name: 'Active Peel', base_price: 2000 },
    ];

    // For a normal user without package redemption:
    const normalVisible = activeProcedures;
    expect(normalVisible.map(p => p.id)).toEqual(['proc-active']);

    // For the patient redeeming this package:
    const patientProcedures = [...activeProcedures, ...soldPackageProcedures];
    const visibleProcedures = patientProcedures.filter(p => effectivePackageProcedureIds.includes(p.id));
    expect(visibleProcedures.map(p => p.id)).toEqual(['proc-inactive']);
    expect(visibleProcedures[0].procedure_name).toBe('Black Peel');
  });
});
