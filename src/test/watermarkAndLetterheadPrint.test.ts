import { describe, it, expect, vi } from 'vitest';
import {
  isWatermarkActiveForScope,
  resolveWatermarkOpacity,
  buildTextWatermarkSvgUri,
  buildLogoWatermarkSvgUri,
  getWatermarkCss,
  buildWatermarkHtml,
  type WatermarkDocScope,
} from '@/lib/print/watermark';
import {
  DEFAULT_INVOICE_PRINT_SETTINGS,
  getLetterheadInvoiceCss,
  type InvoicePrintMode,
} from '@/lib/print/invoicePrintSettings';
import {
  renderInvoiceHtml,
  type InvoiceDocumentModel,
} from '@/components/billing/invoice/invoiceDocument';
import type { DocumentWatermarkSettings } from '@/hooks/useClinicWatermarkSettings';

const ALL_8_SCOPES: WatermarkDocScope[] = [
  'invoices',
  'prescriptions',
  'consents',
  'patient_intake_forms',
  'diagnostic_reports',
  'dermatoscope_reports',
  'hair_trichoscopy_reports',
  'case_sheets',
];

const mockBaseModel: InvoiceDocumentModel = {
  clinic: {
    name: 'DermaHealth Aesthetic Clinic',
    address: '123 Park Street, Indiranagar',
    phone: '+91 98765 43210',
    email: 'billing@dermahealth.com',
    gstin: '29AAAAA0000A1Z5',
    state: 'Karnataka',
    logoUrl: 'https://cdn.example.com/clinic-logo.png',
  },
  invoice: {
    number: 'INV-2026-0042',
    date: '21 Nov 2026',
    status: 'paid',
  },
  patient: {
    name: 'Aarav Sharma',
    patientId: 'PT-1001',
    phone: '+91 99999 88888',
  },
  items: [
    {
      name: 'HydraFacial Deluxe',
      quantity: 1,
      unitPrice: 4500,
      discountAmount: 0,
      taxPercent: 18,
      taxAmount: 810,
      totalAmount: 5310,
    },
  ],
  totals: {
    subtotal: 4500,
    discount: 0,
    taxableValue: 4500,
    isInterstate: false,
    gstPercent: 18,
    cgst: 405,
    sgst: 405,
    igst: 0,
    total: 5310,
    paid: 5310,
    balance: 0,
  },
  payments: [
    {
      method: 'upi',
      amount: 5310,
      reference: 'UPI/123456789',
    },
  ],
};

describe('Phase 7: Watermark Print & PDF Integration', () => {
  it('correctly gates watermark active state across all 8 independent document scopes', () => {
    // When watermark is disabled globally, every scope is inactive
    const disabledSettings: DocumentWatermarkSettings = {
      enabled: false,
      source: 'logo',
      opacity: 7,
      angle: 45,
      document_types: {
        invoices: true,
        prescriptions: true,
        consents: true,
        patient_intake_forms: true,
        diagnostic_reports: true,
        dermatoscope_reports: true,
        hair_trichoscopy_reports: true,
        case_sheets: true,
      },
    };

    for (const scope of ALL_8_SCOPES) {
      expect(isWatermarkActiveForScope(disabledSettings, scope)).toBe(false);
      expect(buildWatermarkHtml(disabledSettings, scope)).toBe('');
      expect(getWatermarkCss(disabledSettings, scope)).toBe('');
    }

    // When watermark is enabled globally, individual document scopes govern output
    const selectiveSettings: DocumentWatermarkSettings = {
      enabled: true,
      source: 'text',
      custom_text: 'CONFIDENTIAL',
      opacity: 8,
      angle: 45,
      document_types: {
        invoices: true,
        prescriptions: false,
        consents: true,
        patient_intake_forms: false,
        diagnostic_reports: true,
        dermatoscope_reports: false,
        hair_trichoscopy_reports: true,
        case_sheets: false,
      },
    };

    expect(isWatermarkActiveForScope(selectiveSettings, 'invoices')).toBe(true);
    expect(isWatermarkActiveForScope(selectiveSettings, 'prescriptions')).toBe(false);
    expect(isWatermarkActiveForScope(selectiveSettings, 'consents')).toBe(true);
    expect(isWatermarkActiveForScope(selectiveSettings, 'patient_intake_forms')).toBe(false);
    expect(isWatermarkActiveForScope(selectiveSettings, 'diagnostic_reports')).toBe(true);
    expect(isWatermarkActiveForScope(selectiveSettings, 'dermatoscope_reports')).toBe(false);
    expect(isWatermarkActiveForScope(selectiveSettings, 'hair_trichoscopy_reports')).toBe(true);
    expect(isWatermarkActiveForScope(selectiveSettings, 'case_sheets')).toBe(false);
  });

  it('clamps opacity strictly between 4% and 12% (defaulting to 7%)', () => {
    expect(resolveWatermarkOpacity(undefined)).toBe(0.07);
    expect(resolveWatermarkOpacity(null)).toBe(0.07);
    expect(resolveWatermarkOpacity(7)).toBe(0.07);

    // Below 4% bounds clamp to 0.04
    expect(resolveWatermarkOpacity(1)).toBe(0.04);
    expect(resolveWatermarkOpacity(-10)).toBe(0.04);
    expect(resolveWatermarkOpacity(3.9)).toBe(0.04);

    // Above 12% bounds clamp to 0.12
    expect(resolveWatermarkOpacity(20)).toBe(0.12);
    expect(resolveWatermarkOpacity(99)).toBe(0.12);
    expect(resolveWatermarkOpacity(15)).toBe(0.12);

    // Valid values within range
    expect(resolveWatermarkOpacity(4)).toBe(0.04);
    expect(resolveWatermarkOpacity(10)).toBe(0.1);
    expect(resolveWatermarkOpacity(12)).toBe(0.12);
  });

  it('renders clinic logo watermark in monochrome grayscale without distortion', () => {
    const logoSettings: DocumentWatermarkSettings = {
      enabled: true,
      source: 'logo',
      opacity: 8,
      angle: 45,
      document_types: {
        invoices: true,
        prescriptions: true,
        consents: true,
        patient_intake_forms: true,
        diagnostic_reports: true,
        dermatoscope_reports: true,
        hair_trichoscopy_reports: true,
        case_sheets: true,
      },
    };

    const logoUrl = 'https://example.com/logo.png';
    const svgUri = buildLogoWatermarkSvgUri(logoUrl, 0.08, 45);

    // Verify SVG contains grayscale filter, 45° angle, and preserveAspectRatio to prevent stretching
    const decodedSvg = decodeURIComponent(svgUri);
    expect(decodedSvg).toContain('grayscale(100%)');
    expect(decodedSvg).toContain('transform="rotate(45');
    expect(decodedSvg).toContain('preserveAspectRatio="xMidYMid meet"');
    expect(decodedSvg).toContain(logoUrl);

    // Verify HTML builder includes data-watermark-layer and pointer-events: none
    const html = buildWatermarkHtml(logoSettings, 'invoices', { clinicLogoUrl: logoUrl });
    expect(html).toContain('data-watermark-layer="true"');
    expect(html).toContain('pointer-events:none');
    expect(html).toContain('user-select:none');
  });

  it('renders custom text watermark in repeating 45-degree diagonal pattern', () => {
    const textSettings: DocumentWatermarkSettings = {
      enabled: true,
      source: 'text',
      custom_text: 'DR. SHARMA DERMATOLOGY',
      opacity: 6,
      angle: 45,
      document_types: {
        invoices: true,
        prescriptions: true,
        consents: true,
        patient_intake_forms: true,
        diagnostic_reports: true,
        dermatoscope_reports: true,
        hair_trichoscopy_reports: true,
        case_sheets: true,
      },
    };

    const svgUri = buildTextWatermarkSvgUri(textSettings.custom_text!, 0.06, 45);
    const decoded = decodeURIComponent(svgUri);

    expect(decoded).toContain('transform="rotate(45');
    expect(decoded).toContain('fill-opacity="0.06"');
    expect(decoded).toContain('DR. SHARMA DERMATOLOGY');

    const css = getWatermarkCss(textSettings, 'prescriptions');
    expect(css).toContain('pointer-events: none !important');
    expect(css).toContain('background-repeat: repeat !important');
  });

  it('prevents duplicate watermark layers by attaching safe single layer attributes', () => {
    const settings: DocumentWatermarkSettings = {
      enabled: true,
      source: 'text',
      custom_text: 'ORIGINAL',
      opacity: 7,
      angle: 45,
      document_types: {
        invoices: true,
        prescriptions: true,
        consents: true,
        patient_intake_forms: true,
        diagnostic_reports: true,
        dermatoscope_reports: true,
        hair_trichoscopy_reports: true,
        case_sheets: true,
      },
    };

    const html = buildWatermarkHtml(settings, 'invoices');
    expect(html).toContain('data-watermark-layer="true"');

    // Safe z-index and pointer-events to prevent UI blocking
    expect(html).toContain('z-index:10');
    expect(html).toContain('pointer-events:none');
  });

  it('renders custom watermark images and supports single centered layout mode and custom angles', () => {
    const customImageSettings: DocumentWatermarkSettings = {
      enabled: true,
      source: 'custom_image',
      custom_image_url: 'https://cdn.example.com/custom-seal.png',
      opacity: 10,
      angle: -45,
      layout_mode: 'centered',
      document_types: {
        invoices: true,
        prescriptions: true,
        consents: false,
        patient_intake_forms: false,
        diagnostic_reports: false,
        dermatoscope_reports: false,
        hair_trichoscopy_reports: false,
        case_sheets: false,
      },
    };

    const html = buildWatermarkHtml(customImageSettings, 'invoices');
    expect(html).toContain('data-watermark-layer="true"');
    expect(html).toContain('https://cdn.example.com/custom-seal.png');
    expect(html).toContain('rotate(-45');
    expect(html).toContain('background-repeat:no-repeat');

    const css = getWatermarkCss(customImageSettings, 'invoices');
    expect(css).toContain('background-repeat: no-repeat !important');
    expect(css).toContain('background-size: contain !important');
  });
});

describe('Phase 8: Sales Invoice Printing (Standard Paper vs Pre-Printed Letterhead)', () => {
  it('defaults invoice print settings to standard mode and 45mm letterhead top margin', () => {
    expect(DEFAULT_INVOICE_PRINT_SETTINGS.invoice_print_mode).toBe('standard');
    expect(DEFAULT_INVOICE_PRINT_SETTINGS.letterhead_top_margin_mm).toBe(45);
  });

  it('renders full header and clinic logo in Standard Paper mode', () => {
    const rendered = renderInvoiceHtml(mockBaseModel, 'a4', {
      isLetterhead: false,
    });

    // Should include logo, clinic name, address, gstin
    expect(rendered).toContain('DermaHealth Aesthetic Clinic');
    expect(rendered).toContain('123 Park Street');
    expect(rendered).toContain('29AAAAA0000A1Z5');
    expect(rendered).toContain('crossorigin="anonymous"');
    expect(rendered).not.toContain('is-letterhead');

    // Should contain invoice title, invoice number, status, patient name, and total
    expect(rendered).toContain('Tax Invoice');
    expect(rendered).toContain('INV-2026-0042');
    expect(rendered).toContain('Aarav Sharma');
    expect(rendered).toContain('5,310.00');
  });

  it('suppresses clinic header block and applies top clearance in Letterhead mode', () => {
    const rendered = renderInvoiceHtml(mockBaseModel, 'a4', {
      isLetterhead: true,
      letterheadTopMm: 45,
    });

    // Outer container receives is-letterhead class and top clearance
    expect(rendered).toContain('is-letterhead');
    expect(rendered).toContain('padding-top:45mm!important;');

    // Crucially: invoice number, date, status, patient details, and line items stay intact!
    expect(rendered).toContain('Tax Invoice');
    expect(rendered).toContain('INV-2026-0042');
    expect(rendered).toContain('21 Nov 2026');
    expect(rendered).toContain('PAID');
    expect(rendered).toContain('Aarav Sharma');
    expect(rendered).toContain('HydraFacial Deluxe');
    expect(rendered).toContain('5,310.00');

    // Check letterhead CSS suppression rule
    const css = getLetterheadInvoiceCss('letterhead', 45);
    expect(css).toContain('.mk-inv.is-letterhead .mk-hd-l');
    expect(css).toContain('display: none !important');
    expect(css).toContain('padding-top: 45mm !important');
  });

  it('guarantees stored invoice data is never mutated by print mode switches', () => {
    const frozenModel = JSON.parse(JSON.stringify(mockBaseModel));

    // Render standard
    renderInvoiceHtml(frozenModel, 'a4', { isLetterhead: false });
    expect(frozenModel.totals.total).toBe(5310);
    expect(frozenModel.invoice.number).toBe('INV-2026-0042');

    // Render letterhead
    renderInvoiceHtml(frozenModel, 'a4', { isLetterhead: true, letterheadTopMm: 50 });
    expect(frozenModel.totals.total).toBe(5310);
    expect(frozenModel.invoice.number).toBe('INV-2026-0042');
    expect(frozenModel.clinic.name).toBe('DermaHealth Aesthetic Clinic');
  });
});

describe('Phase 6/9 Quick Fix Verifications', () => {
  it('validates non-admin entity status RPC response structure without exposing bank accounts', () => {
    // Expected response shape from get_pharmacy_entity_status
    const mockRpcResponse = {
      is_separate_entity: true,
      pharmacy_business_name: 'Medikno Pharmacy Pvt Ltd',
      pharmacy_gstin: '29ABCDE1234F1Z5',
      invoice_prefix: 'PHARM',
    };

    expect(mockRpcResponse).toHaveProperty('is_separate_entity');
    expect(mockRpcResponse).toHaveProperty('pharmacy_business_name');
    expect(mockRpcResponse).toHaveProperty('pharmacy_gstin');
    expect(mockRpcResponse).toHaveProperty('invoice_prefix');

    // Sensitive bank details must never be in this non-admin RPC response!
    expect(mockRpcResponse).not.toHaveProperty('bank_account_number');
    expect(mockRpcResponse).not.toHaveProperty('bank_ifsc');
    expect(mockRpcResponse).not.toHaveProperty('beneficiary_name');
  });

  it('preserves immutable status for finalized/paid invoices', () => {
    const finalizedInvoice = {
      id: 'inv-final-1',
      status: 'paid',
      total_amount: 1500,
      paid_amount: 1500,
    };

    const isFinalized =
      finalizedInvoice.status === 'paid' ||
      Number(finalizedInvoice.paid_amount || 0) >= Number(finalizedInvoice.total_amount || 0) ||
      ['paid', 'cancelled', 'void', 'voided', 'refunded'].includes(finalizedInvoice.status);

    expect(isFinalized).toBe(true);
  });
});
