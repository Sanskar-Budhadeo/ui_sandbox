import { beforeEach, describe, expect, it, vi } from 'vitest';
const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc } }));
import { fetchClinicInvoicePrintSettings, getCachedInvoicePrintSettings, saveClinicInvoicePrintSettings } from '@/lib/print/invoicePrintSettings';

describe('clinic invoice layout persistence', () => {
  beforeEach(() => { localStorage.clear(); rpc.mockReset(); });
  it('preserves zero millimetres after saving and reading', async () => {
    rpc.mockResolvedValue({ data: { invoice_print_mode: 'letterhead', letterhead_top_margin_mm: 0 }, error: null });
    expect((await saveClinicInvoicePrintSettings('clinic-one', { invoice_print_mode: 'letterhead', letterhead_top_margin_mm: 0 })).letterhead_top_margin_mm).toBe(0);
    expect((await fetchClinicInvoicePrintSettings('clinic-one')).letterhead_top_margin_mm).toBe(0);
  });
  it('does not report success or change cached preferences when saving fails', async () => {
    rpc.mockResolvedValue({ data: null, error: new Error('Permission denied') });
    await expect(saveClinicInvoicePrintSettings('clinic-one', { invoice_print_mode: 'letterhead' })).rejects.toThrow('Permission denied');
    expect(getCachedInvoicePrintSettings('clinic-one').invoice_print_mode).toBe('standard');
  });
  it('keeps clinic layout caches isolated', async () => {
    rpc.mockResolvedValue({ data: { invoice_print_mode: 'letterhead', letterhead_top_margin_mm: 60 }, error: null });
    await saveClinicInvoicePrintSettings('clinic-one', { invoice_print_mode: 'letterhead', letterhead_top_margin_mm: 60 });
    expect(getCachedInvoicePrintSettings('clinic-two').invoice_print_mode).toBe('standard');
    expect(getCachedInvoicePrintSettings('clinic-one').letterhead_top_margin_mm).toBe(60);
  });
});