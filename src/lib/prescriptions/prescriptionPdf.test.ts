import { describe, it, expect, vi, beforeEach } from 'vitest';

const savedHtml = '<div class="rx-letterhead-page"><img class="lh-art" src="/letterhead.png" /><div>Dose corrected to 2 tablets</div>Powered by Medikno</div>';
const mocks = vi.hoisted(() => ({
  generatePdfBlob: vi.fn(), renderPrintHtml: vi.fn(), buildPrescriptionDocument: vi.fn(),
  read: vi.fn(), update: vi.fn(), invoke: vi.fn(), cleanup: vi.fn(),
}));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {
  from: () => ({ select: () => ({ eq: () => ({ maybeSingle: mocks.read }) }), update: mocks.update }),
  functions: { invoke: mocks.invoke },
} }));
vi.mock('./prescriptionTemplate', () => ({ buildPrescriptionDocument: mocks.buildPrescriptionDocument }));
vi.mock('@/utils/renderPrintElement', () => ({ renderPrintHtml: mocks.renderPrintHtml }));
vi.mock('@/utils/pdfGenerator', () => ({ generatePdfBlob: mocks.generatePdfBlob }));
vi.mock('@/utils/clinicLetterhead', () => ({
  fetchClinicHeaderBranding: async () => null,
  buildClinicHeaderHtml: () => '',
  fetchActiveLetterhead: async () => ({ url: '/letterhead.png', margins: {} }),
  wrapHtmlWithLetterhead: (html: string) => `<div class="rx-letterhead-page"><img class="lh-art" src="/letterhead.png" />${html}</div>`,
}));
import { addLetterheadArt, buildPrescriptionPdf, sendPrescriptionOnWhatsApp } from './prescriptionPdf';

beforeEach(() => {
  vi.clearAllMocks();
  mocks.read.mockResolvedValue({ data: { id: 'rx-1', prescription_number: 'RX-452', prescription_html: savedHtml, clinic_id: 'clinic-1' }, error: null });
  mocks.renderPrintHtml.mockImplementation(async (html: string) => {
    const container = document.createElement('div'); container.innerHTML = html;
    return { container, cleanup: mocks.cleanup };
  });
  mocks.generatePdfBlob.mockResolvedValue(new Blob([new Uint8Array(3000)], { type: 'application/pdf' }));
  mocks.invoke.mockImplementation(async (name: string, options: { body: { strings?: string[] } }) => ({ data: name === 'translate-prescription'
    ? { translations: (options.body.strings || []).map(text => text.includes('2 tablets') ? 'दोन गोळ्या' : text) }
    : { whatsAppSent: true, pdfUrl: '/rx.pdf' }, error: null }));
});

describe('prescription export preserves doctor edits', () => {
  it('renders the saved corrected dose rather than rebuilding structured fields, without writing', async () => {
    await buildPrescriptionPdf('rx-1', 'Patient');
    expect(mocks.renderPrintHtml).toHaveBeenCalledWith(savedHtml);
    expect(mocks.buildPrescriptionDocument).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.generatePdfBlob).toHaveBeenCalledWith(expect.any(HTMLElement), expect.any(String), [0, 0, 0, 0]);
    expect(mocks.cleanup).toHaveBeenCalledOnce();
  });
  it('exports current unsaved editor changes instead of the previously saved dose', async () => {
    const current = savedHtml.replace('2 tablets', '3 tablets');
    await buildPrescriptionPdf('rx-1', 'Patient', 'en', current);
    expect(mocks.renderPrintHtml).toHaveBeenCalledWith(current);
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it('translates the edited document bilingually without replacing its English dose or saved HTML', async () => {
    await buildPrescriptionPdf('rx-1', 'Patient', 'mr');
    const html = mocks.renderPrintHtml.mock.calls[0][0];
    expect(html).toContain('Dose corrected to 2 tablets');
    expect(html).toContain('दोन गोळ्या');
    expect(mocks.buildPrescriptionDocument).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it('uses the same saved edited dose in the WhatsApp PDF without writing the prescription', async () => {
    const result = await sendPrescriptionOnWhatsApp('rx-1', 'Patient');
    expect(result.whatsAppSent).toBe(true);
    expect(mocks.renderPrintHtml).toHaveBeenCalledWith(savedHtml);
    expect(mocks.invoke).toHaveBeenCalledWith('generate-prescription-pdf', expect.objectContaining({ body: expect.objectContaining({ pdfBase64: expect.any(String) }) }));
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it('builds missing HTML from structured fields without persisting the generated copy', async () => {
    mocks.read.mockResolvedValue({ data: { id: 'rx-1', prescription_html: null }, error: null });
    mocks.buildPrescriptionDocument.mockResolvedValue({ html: savedHtml, filename: 'fallback.pdf' });
    await buildPrescriptionPdf('rx-1', 'Patient');
    expect(mocks.buildPrescriptionDocument).toHaveBeenCalledWith('rx-1', undefined);
    expect(mocks.renderPrintHtml).toHaveBeenCalledWith(savedHtml);
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it('adds missing digital letterhead without changing the saved dose', async () => {
    mocks.read.mockResolvedValue({ data: { id: 'rx-1', prescription_html: '<div>2 tablets</div>', clinic_id: 'clinic-1' }, error: null });
    await buildPrescriptionPdf('rx-1');
    expect(mocks.renderPrintHtml.mock.calls[0][0]).toContain('class="lh-art"');
    expect(mocks.renderPrintHtml.mock.calls[0][0]).toContain('2 tablets');
    expect(mocks.update).not.toHaveBeenCalled();
  });
});

describe('saved prescription letterhead', () => {
  it('inserts artwork into an existing page frame', () => {
    const out = addLetterheadArt('<div class="rx-letterhead-page"><div>Rx</div></div>', '<div><img class="lh-art" src="/a.jpg" /></div>');
    expect(out).toContain('/a.jpg');
  });
  it('leaves HTML without a page frame for normal wrapping', () => {
    expect(addLetterheadArt('<div>Rx</div>', '<img class="lh-art" src="/a.jpg" />')).toBeNull();
  });
});
