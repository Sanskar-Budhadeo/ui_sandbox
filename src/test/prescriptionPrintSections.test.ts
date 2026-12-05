import { describe, it, expect, vi } from 'vitest';
vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));
import { medNameCell, proceduresTable, labsTable, rxMetaHtml } from '@/lib/prescriptions/prescriptionTemplate';

describe('prescription print sections', () => {
  it('shows brand and generic name for a medicine', () => {
    const html = medNameCell({ brand_name: 'Acnelyst Gel', generic_name: 'Adapalene', strength: '0.1%' });
    expect(html).toContain('Acnelyst Gel');
    expect(html).toContain('Adapalene 0.1%');
  });
  it('prints procedures advised', () => {
    expect(proceduresTable([{ name: 'Chemical Peel', sessions: 4 }])).toContain('Chemical Peel');
    expect(proceduresTable([])).toBe('');
  });
  it('prints lab tests advised', () => {
    expect(labsTable([{ name: 'CBC', instructions: 'Fasting' }])).toContain('CBC');
  });
  it('places the date above the Rx number', () => {
    const html = rxMetaHtml('RX-12', '30 Oct 2026');
    expect(html.indexOf('Date')).toBeLessThan(html.indexOf('Rx No'));
  });
});

describe('AI prescriptions without a brand', () => {
  it('prints the generic name instead of only the strength', () => {
    const html = medNameCell({ brand_name: '', name: '', generic_name: 'Cyclosporine 100mg', strength: '100mg' });
    expect(html).toBe('<strong>Cyclosporine 100mg</strong>');
  });
});
