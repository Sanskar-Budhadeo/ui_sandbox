import { describe, expect, it } from 'vitest';
import { serviceStats } from '@/lib/reports/serviceStats';

describe('service report saved revenue', () => {
  const booking = { procedure_id: 'service-A', booking_status: 'completed', clinic_procedures: { procedure_name: 'Laser', base_price: 9999 } };
  it('uses actual invoice lines, not catalogue prices or repeated booking totals', () => {
    const result = serviceStats([booking, booking], [{ ref_id: 'service-A', total_amount: 1250 }]);
    expect(result[0].total_revenue).toBe(1250);
    expect(result[0].completed).toBe(2);
  });
  it('does not attribute another service invoice to this service', () => {
    expect(serviceStats([booking], [{ ref_id: 'service-B', total_amount: 3000 }])[0].total_revenue).toBe(0);
  });
});