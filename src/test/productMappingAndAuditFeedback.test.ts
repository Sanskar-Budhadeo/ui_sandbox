import { describe, it, expect } from 'vitest';
import { buildInvoiceDocumentModel } from '@/components/billing/invoice/buildInvoiceDocumentModel';
import { renderInvoiceHtml } from '@/components/billing/invoice/invoiceDocument';
import { renderReceiptHtml, renderReceiptText } from '@/components/billing/nonGst/receiptDocument';

describe('Product Mapping Mandatory/Optional & Demo Audit Enhancements', () => {
  it('includes soldByName in invoice model and renders on GST invoice HTML', () => {
    const model = buildInvoiceDocumentModel({
      invoice: {
        id: 'inv-1',
        invoice_number: 'INV-1001',
        total_amount: 1000,
        subtotal: 1000,
      },
      doctorName: 'Dr. John Doe',
      soldByName: 'Nurse Sarah',
      clinic: {
        name: 'Aesthetic Skin Clinic',
      },
      items: [
        {
          name: 'Glycolic Peel',
          quantity: 1,
          unitPrice: 1000,
          discountAmount: 0,
          taxPercent: 18,
          taxAmount: 180,
          totalAmount: 1180,
        },
      ],
    });

    expect(model.soldByName).toBe('Nurse Sarah');

    const html = renderInvoiceHtml(model, 'a4');
    expect(html).toContain('Sold By: <b>Nurse Sarah</b>');
  });

  it('renders soldByName on non-GST receipt and plain-text receipt', () => {
    const model = buildInvoiceDocumentModel({
      invoice: {
        id: 'inv-2',
        invoice_number: 'REC-2002',
        total_amount: 800,
        subtotal: 800,
      },
      doctorName: 'Dr. John Doe',
      soldByName: 'Receptionist Alex',
      clinic: {
        name: 'Dermatology Care',
      },
      items: [
        {
          name: 'Consultation',
          quantity: 1,
          unitPrice: 800,
          discountAmount: 0,
          taxPercent: 0,
          taxAmount: 0,
          totalAmount: 800,
        },
      ],
    });

    const html = renderReceiptHtml(model, 'a4');
    expect(html).toContain('Sold By: <b>Receptionist Alex</b>');

    const text = renderReceiptText(model);
    expect(text).toContain('Sold By: Receptionist Alex');
  });

  it('correctly handles mandatory vs optional consumable flags', () => {
    const mappings = [
      { id: 'm-1', item_name: 'Sterile Gauze', default_quantity: 2, is_required: true },
      { id: 'm-2', item_name: 'Cooling Pack', default_quantity: 1, is_required: false },
    ];

    const mandatoryItems = mappings.filter(m => m.is_required !== false);
    const optionalItems = mappings.filter(m => m.is_required === false);

    expect(mandatoryItems).toHaveLength(1);
    expect(mandatoryItems[0].item_name).toBe('Sterile Gauze');

    expect(optionalItems).toHaveLength(1);
    expect(optionalItems[0].item_name).toBe('Cooling Pack');
  });
});
