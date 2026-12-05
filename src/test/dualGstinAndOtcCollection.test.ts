import { describe, it, expect } from 'vitest';
import {
  isPharmacyItemType,
  splitItemsByEntity,
  allocatePaymentAcrossSplitInvoices,
} from '@/lib/billing/dualGstinBilling';
import { BillingLineItem } from '@/components/billing/core/types';

describe('Phase 6: Dual GSTIN Invoice & Payment Engine', () => {
  const sampleClinicalItem: BillingLineItem = {
    uid: 'item-1',
    item_type: 'service',
    item_name: 'Dermatologist Consultation',
    quantity: 1,
    unit_price: 1000,
    discount_percent: 0,
    tax_percent: 18,
    total_amount: 1180,
  };

  const sampleProcedureItem: BillingLineItem = {
    uid: 'item-2',
    item_type: 'procedure',
    item_name: 'Chemical Peel',
    quantity: 1,
    unit_price: 2500,
    discount_percent: 10, // 250 discount -> 2250 + 18% tax (405) = 2655
    tax_percent: 18,
    total_amount: 2655,
  };

  const samplePharmacyItem: BillingLineItem = {
    uid: 'item-3',
    item_type: 'product',
    item_name: 'Sunscreen Gel SPF 50',
    quantity: 2,
    unit_price: 500,
    discount_percent: 0,
    tax_percent: 12,
    total_amount: 1120, // 1000 + 120 tax
  };

  const sampleMedicineItem: BillingLineItem = {
    uid: 'item-4',
    item_type: 'medicine',
    item_name: 'Isotretinoin 20mg Capsules',
    quantity: 1,
    unit_price: 600,
    discount_percent: 0,
    tax_percent: 12,
    total_amount: 672, // 600 + 72 tax
  };

  describe('Item Type Classification', () => {
    it('classifies product, medicine, and consumable as pharmacy items', () => {
      expect(isPharmacyItemType('product')).toBe(true);
      expect(isPharmacyItemType('medicine')).toBe(true);
      expect(isPharmacyItemType('consumable')).toBe(true);
      expect(isPharmacyItemType('PRODUCT')).toBe(true);
      expect(isPharmacyItemType(' Medicine ')).toBe(true);
    });

    it('classifies service, procedure, consultation, and lab_test as clinical items', () => {
      expect(isPharmacyItemType('service')).toBe(false);
      expect(isPharmacyItemType('procedure')).toBe(false);
      expect(isPharmacyItemType('consultation')).toBe(false);
      expect(isPharmacyItemType('lab_test')).toBe(false);
      expect(isPharmacyItemType('voucher')).toBe(false);
    });
  });

  describe('Option A (Same GSTIN) Unified Billing', () => {
    it('groups all items into a single unified seller entity', () => {
      const allItems = [sampleClinicalItem, samplePharmacyItem];
      const split = splitItemsByEntity(allItems, 0, false);

      expect(split.hasClinical).toBe(true);
      expect(split.hasPharmacy).toBe(true);
      // In Option A, all items can be combined under the clinic's GSTIN
      const combinedTotal = split.clinicalTotals.total + split.pharmacyTotals.total;
      expect(combinedTotal).toBe(1180 + 1120);
    });
  });

  describe('Option B (Different GSTIN) Split Linked Invoices', () => {
    it('partitions combined visit items cleanly into clinical and pharmacy sets', () => {
      const mixedItems = [sampleClinicalItem, sampleProcedureItem, samplePharmacyItem, sampleMedicineItem];
      const result = splitItemsByEntity(mixedItems, 0, false);

      expect(result.hasClinical).toBe(true);
      expect(result.hasPharmacy).toBe(true);
      expect(result.clinicalItems).toHaveLength(2);
      expect(result.pharmacyItems).toHaveLength(2);

      // Clinical Totals: 1180 + 2655 = 3835
      expect(result.clinicalTotals.total).toBe(3835);
      expect(result.clinicalTotals.subtotal).toBe(3500); // 1000 + 2500

      // Pharmacy Totals: 1120 + 672 = 1792
      expect(result.pharmacyTotals.total).toBe(1792);
      expect(result.pharmacyTotals.subtotal).toBe(1600); // 1000 + 600
    });

    it('correctly splits CGST and SGST for intrastate clinical and pharmacy bills', () => {
      const result = splitItemsByEntity([sampleClinicalItem, samplePharmacyItem], 0, false);
      expect(result.clinicalTotals.cgst).toBe(90);
      expect(result.clinicalTotals.sgst).toBe(90);
      expect(result.clinicalTotals.igst).toBe(0);

      expect(result.pharmacyTotals.cgst).toBe(60);
      expect(result.pharmacyTotals.sgst).toBe(60);
      expect(result.pharmacyTotals.igst).toBe(0);
    });

    it('correctly calculates IGST for interstate billing without CGST/SGST', () => {
      const result = splitItemsByEntity([sampleClinicalItem, samplePharmacyItem], 0, true);
      expect(result.clinicalTotals.igst).toBe(180);
      expect(result.clinicalTotals.cgst).toBe(0);
      expect(result.clinicalTotals.sgst).toBe(0);

      expect(result.pharmacyTotals.igst).toBe(120);
      expect(result.pharmacyTotals.cgst).toBe(0);
      expect(result.pharmacyTotals.sgst).toBe(0);
    });
  });

  describe('Clinical-Only & Pharmacy-Only Visits (No Empty Invoices)', () => {
    it('detects clinical-only visits and avoids creating an empty pharmacy invoice', () => {
      const clinicalOnly = [sampleClinicalItem, sampleProcedureItem];
      const result = splitItemsByEntity(clinicalOnly, 0, false);

      expect(result.hasClinical).toBe(true);
      expect(result.hasPharmacy).toBe(false);
      expect(result.pharmacyItems).toHaveLength(0);
      expect(result.pharmacyTotals.total).toBe(0);
    });

    it('detects pharmacy-only visits and avoids creating an empty clinical invoice', () => {
      const pharmacyOnly = [samplePharmacyItem, sampleMedicineItem];
      const result = splitItemsByEntity(pharmacyOnly, 0, false);

      expect(result.hasClinical).toBe(false);
      expect(result.hasPharmacy).toBe(true);
      expect(result.clinicalItems).toHaveLength(0);
      expect(result.clinicalTotals.total).toBe(0);
    });
  });

  describe('Payment & Financial Account Allocation Across Split Invoices', () => {
    it('allocates full payment prioritizing clinical services first then pharmacy', () => {
      const clinicalTotal = 3000;
      const pharmacyTotal = 1500;
      const totalPaid = 4500;

      const alloc = allocatePaymentAcrossSplitInvoices(totalPaid, clinicalTotal, pharmacyTotal);
      expect(alloc.clinicalPaid).toBe(3000);
      expect(alloc.pharmacyPaid).toBe(1500);
    });

    it('allocates partial payment to clinical invoice first when payment is less than clinical total', () => {
      const clinicalTotal = 3000;
      const pharmacyTotal = 1500;
      const partialPayment = 2000;

      const alloc = allocatePaymentAcrossSplitInvoices(partialPayment, clinicalTotal, pharmacyTotal);
      expect(alloc.clinicalPaid).toBe(2000);
      expect(alloc.pharmacyPaid).toBe(0);
    });

    it('allocates partial payment overflowing into pharmacy when clinical is covered', () => {
      const clinicalTotal = 3000;
      const pharmacyTotal = 1500;
      const payment = 3800; // 3000 clinical + 800 pharmacy

      const alloc = allocatePaymentAcrossSplitInvoices(payment, clinicalTotal, pharmacyTotal);
      expect(alloc.clinicalPaid).toBe(3000);
      expect(alloc.pharmacyPaid).toBe(800);
    });

    it('caps allocated payments at invoice totals (no overcollection)', () => {
      const clinicalTotal = 1000;
      const pharmacyTotal = 500;
      const excessPayment = 2000;

      const alloc = allocatePaymentAcrossSplitInvoices(excessPayment, clinicalTotal, pharmacyTotal);
      expect(alloc.clinicalPaid).toBe(1000);
      expect(alloc.pharmacyPaid).toBe(500);
    });
  });

  describe('Immutable Finalized Invoice Protection', () => {
    const isInvoiceImmutable = (status: string): boolean => {
      const terminalStatuses = ['paid', 'partially_paid', 'cancelled', 'void', 'refunded'];
      return terminalStatuses.includes(status);
    };

    it('flags paid and partially paid invoices as immutable against destructive overwrite', () => {
      expect(isInvoiceImmutable('paid')).toBe(true);
      expect(isInvoiceImmutable('partially_paid')).toBe(true);
      expect(isInvoiceImmutable('cancelled')).toBe(true);
      expect(isInvoiceImmutable('void')).toBe(true);
      expect(isInvoiceImmutable('refunded')).toBe(true);
    });

    it('allows edits only on draft invoices', () => {
      expect(isInvoiceImmutable('draft')).toBe(false);
      expect(isInvoiceImmutable('pending')).toBe(false);
    });
  });
});

describe('Phase 9: Quick Collect OTC Medicine & Product Shortcut', () => {
  interface CartItem {
    id: string;
    item_name: string;
    unit_price: number;
    quantity: number;
    tax_percent: number;
    subtotal: number;
    tax_amount: number;
    total_amount: number;
    current_stock: number;
  }

  const createCartReducer = () => {
    let items: CartItem[] = [];

    const addItem = (product: { id: string; item_name: string; selling_price: number; current_stock: number; gst_percent: number }) => {
      const existing = items.find((i) => i.id === product.id);
      if (existing) {
        // Increment quantity (prevent duplicate line items)
        updateQuantity(product.id, existing.quantity + 1);
        return;
      }

      const qty = 1;
      const sub = product.selling_price * qty;
      const tax = (sub * product.gst_percent) / 100;
      items.push({
        id: product.id,
        item_name: product.item_name,
        unit_price: product.selling_price,
        quantity: qty,
        tax_percent: product.gst_percent,
        subtotal: Math.round(sub * 100) / 100,
        tax_amount: Math.round(tax * 100) / 100,
        total_amount: Math.round((sub + tax) * 100) / 100,
        current_stock: product.current_stock,
      });
    };

    const updateQuantity = (id: string, qty: number) => {
      if (qty <= 0) {
        removeItem(id);
        return;
      }
      items = items.map((i) => {
        if (i.id !== id) return i;
        const sub = qty * i.unit_price;
        const tax = (sub * i.tax_percent) / 100;
        return {
          ...i,
          quantity: qty,
          subtotal: Math.round(sub * 100) / 100,
          tax_amount: Math.round(tax * 100) / 100,
          total_amount: Math.round((sub + tax) * 100) / 100,
        };
      });
    };

    const removeItem = (id: string) => {
      items = items.filter((i) => i.id !== id);
    };

    const getTotals = () => {
      const subtotal = Math.round(items.reduce((s, i) => s + i.subtotal, 0) * 100) / 100;
      const taxAmount = Math.round(items.reduce((s, i) => s + i.tax_amount, 0) * 100) / 100;
      const total = Math.round(items.reduce((s, i) => s + i.total_amount, 0) * 100) / 100;
      return { subtotal, taxAmount, total };
    };

    return {
      getItems: () => items,
      addItem,
      updateQuantity,
      removeItem,
      getTotals,
    };
  };

  it('adds an OTC item and calculates subtotal, tax and total correctly', () => {
    const cart = createCartReducer();
    cart.addItem({
      id: 'prod-1',
      item_name: 'Moisturizing Cream',
      selling_price: 400,
      current_stock: 15,
      gst_percent: 18,
    });

    const items = cart.getItems();
    expect(items).toHaveLength(1);
    expect(items[0].quantity).toBe(1);
    expect(items[0].subtotal).toBe(400);
    expect(items[0].tax_amount).toBe(72);
    expect(items[0].total_amount).toBe(472);

    const totals = cart.getTotals();
    expect(totals.total).toBe(472);
  });

  it('prevents duplicate line-item additions by incrementing quantity instead', () => {
    const cart = createCartReducer();
    cart.addItem({
      id: 'prod-1',
      item_name: 'Moisturizing Cream',
      selling_price: 400,
      current_stock: 15,
      gst_percent: 18,
    });
    // Add same product again
    cart.addItem({
      id: 'prod-1',
      item_name: 'Moisturizing Cream',
      selling_price: 400,
      current_stock: 15,
      gst_percent: 18,
    });

    const items = cart.getItems();
    expect(items).toHaveLength(1); // Not 2 items!
    expect(items[0].quantity).toBe(2);
    expect(items[0].subtotal).toBe(800);
    expect(items[0].tax_amount).toBe(144);
    expect(items[0].total_amount).toBe(944);
  });

  it('supports direct quantity update with live recalculation', () => {
    const cart = createCartReducer();
    cart.addItem({
      id: 'prod-2',
      item_name: 'Face Wash',
      selling_price: 250,
      current_stock: 20,
      gst_percent: 12,
    });

    cart.updateQuantity('prod-2', 4);
    const items = cart.getItems();
    expect(items[0].quantity).toBe(4);
    expect(items[0].subtotal).toBe(1000);
    expect(items[0].tax_amount).toBe(120);
    expect(items[0].total_amount).toBe(1120);
  });

  it('removes item when quantity is reduced to 0 or negative', () => {
    const cart = createCartReducer();
    cart.addItem({
      id: 'prod-3',
      item_name: 'Hair Serum',
      selling_price: 800,
      current_stock: 5,
      gst_percent: 18,
    });

    expect(cart.getItems()).toHaveLength(1);
    cart.updateQuantity('prod-3', 0);
    expect(cart.getItems()).toHaveLength(0);
    expect(cart.getTotals().total).toBe(0);
  });

  it('supports explicit item removal via removeItem', () => {
    const cart = createCartReducer();
    cart.addItem({
      id: 'prod-1',
      item_name: 'Item 1',
      selling_price: 100,
      current_stock: 10,
      gst_percent: 5,
    });
    cart.addItem({
      id: 'prod-2',
      item_name: 'Item 2',
      selling_price: 200,
      current_stock: 10,
      gst_percent: 5,
    });

    expect(cart.getItems()).toHaveLength(2);
    cart.removeItem('prod-1');
    expect(cart.getItems()).toHaveLength(1);
    expect(cart.getItems()[0].id).toBe('prod-2');
  });

  it('accurately updates combined collectible balance when OTC items are added to visit balance', () => {
    const clinicalBalanceDue = 1250;
    const cart = createCartReducer();
    cart.addItem({
      id: 'prod-1',
      item_name: 'Sunscreen',
      selling_price: 500,
      current_stock: 8,
      gst_percent: 12, // 500 + 60 = 560
    });

    const otcTotal = cart.getTotals().total;
    const combinedTotal = Math.round((clinicalBalanceDue + otcTotal) * 100) / 100;
    expect(otcTotal).toBe(560);
    expect(combinedTotal).toBe(1810);
  });

  describe('Mixed Invoicing with 2-INOVA TAB Medication (Option B Separate GSTIN)', () => {
    it('splits a mixed clinical procedure and 2-INOVA TAB into separate clinical and pharmacy entities with exact GST', () => {
      const procedureItem: BillingLineItem = {
        uid: 'proc-1',
        item_type: 'procedure',
        item_name: 'Consultation & Procedure',
        quantity: 1,
        unit_price: 500,
        discount_percent: 0,
        tax_percent: 18,
        total_amount: 590, // 500 + 18% = 590 (CGST: 45, SGST: 45)
      };

      const inovaMedicineItem: BillingLineItem = {
        uid: 'med-1',
        item_type: 'medicine',
        item_name: '2-INOVA TAB',
        quantity: 1,
        unit_price: 100,
        discount_percent: 0,
        tax_percent: 5,
        total_amount: 105, // 100 + 5% = 105 (CGST: 2.5, SGST: 2.5)
      };

      const split = splitItemsByEntity([procedureItem, inovaMedicineItem], 0, false);

      expect(split.hasClinical).toBe(true);
      expect(split.hasPharmacy).toBe(true);
      expect(split.clinicalItems).toHaveLength(1);
      expect(split.pharmacyItems).toHaveLength(1);

      // Clinical Totals Check
      expect(split.clinicalTotals.subtotal).toBe(500);
      expect(split.clinicalTotals.taxableAmount).toBe(500);
      expect(split.clinicalTotals.taxAmount).toBe(90);
      expect(split.clinicalTotals.cgst).toBe(45);
      expect(split.clinicalTotals.sgst).toBe(45);
      expect(split.clinicalTotals.igst).toBe(0);
      expect(split.clinicalTotals.total).toBe(590);

      // Pharmacy Totals Check (2-INOVA TAB at 5% GST)
      expect(split.pharmacyTotals.subtotal).toBe(100);
      expect(split.pharmacyTotals.taxableAmount).toBe(100);
      expect(split.pharmacyTotals.taxAmount).toBe(5);
      expect(split.pharmacyTotals.cgst).toBe(2.5);
      expect(split.pharmacyTotals.sgst).toBe(2.5);
      expect(split.pharmacyTotals.igst).toBe(0);
      expect(split.pharmacyTotals.total).toBe(105);

      // Total mixed bill value
      const combinedTotal = split.clinicalTotals.total + split.pharmacyTotals.total;
      expect(combinedTotal).toBe(695);

      // Payment allocation of full ₹695
      const paymentAlloc = allocatePaymentAcrossSplitInvoices(695, split.clinicalTotals.total, split.pharmacyTotals.total);
      expect(paymentAlloc.clinicalPaid).toBe(590);
      expect(paymentAlloc.pharmacyPaid).toBe(105);
    });

    it('correctly allocates partial payment prioritizing clinical invoice first', () => {
      // Clinical: 590, Pharmacy: 105. Patient pays 500
      const paymentAlloc = allocatePaymentAcrossSplitInvoices(500, 590, 105);
      expect(paymentAlloc.clinicalPaid).toBe(500);
      expect(paymentAlloc.pharmacyPaid).toBe(0);

      // Patient pays 600 (covers 590 clinical, 10 to pharmacy)
      const paymentAlloc2 = allocatePaymentAcrossSplitInvoices(600, 590, 105);
      expect(paymentAlloc2.clinicalPaid).toBe(590);
      expect(paymentAlloc2.pharmacyPaid).toBe(10);
    });

    it('handles interstate IGST calculation on 2-INOVA TAB and procedure', () => {
      const procedureItem: BillingLineItem = {
        uid: 'proc-1',
        item_type: 'procedure',
        item_name: 'Consultation & Procedure',
        quantity: 1,
        unit_price: 500,
        discount_percent: 0,
        tax_percent: 18,
        total_amount: 590,
      };

      const inovaMedicineItem: BillingLineItem = {
        uid: 'med-1',
        item_type: 'medicine',
        item_name: '2-INOVA TAB',
        quantity: 1,
        unit_price: 100,
        discount_percent: 0,
        tax_percent: 5,
        total_amount: 105,
      };

      const split = splitItemsByEntity([procedureItem, inovaMedicineItem], 0, true);
      expect(split.clinicalTotals.igst).toBe(90);
      expect(split.clinicalTotals.cgst).toBe(0);
      expect(split.clinicalTotals.sgst).toBe(0);

      expect(split.pharmacyTotals.igst).toBe(5);
      expect(split.pharmacyTotals.cgst).toBe(0);
      expect(split.pharmacyTotals.sgst).toBe(0);
    });
  });
});
