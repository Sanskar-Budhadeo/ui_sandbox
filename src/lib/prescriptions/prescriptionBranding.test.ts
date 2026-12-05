import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ preprinted: true, showHeader: true, create: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {
  from: (table: string) => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: table === 'prescriptions'
    ? { id: 'rx', patient_id: 'patient', clinic_id: 'clinic', medications: [] }
    : { full_name: 'QA Patient' } }) }) }) }),
} }));
vi.mock('@/utils/clinicLetterhead', () => ({
  fetchActiveLetterhead: async () => ({ url: null, margins: { top: 40, bottom: 30, left: 15, right: 15, preprinted_stationery: mocks.preprinted, show_header: mocks.showHeader } }),
  fetchClinicHeaderBranding: async () => ({ name: 'QA Clinic', logoUrl: null }),
  buildClinicHeaderHtml: () => '<div data-clinic-branding></div>',
  wrapHtmlWithLetterhead: (html: string) => `<div>${html}</div>`,
}));
vi.mock('../../../supabase/functions/_shared/brandedPdf.ts', () => ({
  loadClinicLetterhead: async () => ({ url: 'art', margins: { preprinted_stationery: true, show_header: true, top: 40 } }),
  BrandedPdf: { create: mocks.create },
}));
import { buildPrescriptionDocument } from './prescriptionTemplate';
beforeEach(() => {
  mocks.preprinted = true; mocks.showHeader = true;
  mocks.create.mockResolvedValue({ textLine: vi.fn(), section: vi.fn(), paragraph: vi.fn(), y: 100, save: async () => new Uint8Array([37,80,68,70]) });
});
describe('digital prescription branding', () => {
  it('retains branding when preprinted paper is enabled', async () => {
    const doc = await buildPrescriptionDocument('rx');
    expect(doc.html.includes('data-clinic-branding')).toBe(true);
  });
  it('still honours the separate hide-digital-header choice', async () => {
    mocks.showHeader = false;
    expect((await buildPrescriptionDocument('rx')).html.includes('data-clinic-branding')).toBe(false);
  });
  it('disables paper-only suppression in the server attachment fallback', async () => {
    // Keep Deno's URL-based dependencies outside the browser TypeScript graph.
    const serverModule = '../../../supabase/functions/_shared/prescriptionPdf.ts';
    const { buildServerPrescriptionPdf } = await import(/* @vite-ignore */ serverModule);
    const client = { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { clinic_name: 'QA Clinic', print_preprinted_stationery: true, print_preprinted_top_mm: 80 } }) }) }) }) };
    await buildServerPrescriptionPdf(client, { patient: {}, doctor: {} }, {}, 'clinic');
    expect(mocks.create).toHaveBeenCalledWith(expect.objectContaining({ letterhead: expect.objectContaining({ margins: expect.objectContaining({ preprinted_stationery: false, show_header: true, top: 40 }) }) }));
  });
});