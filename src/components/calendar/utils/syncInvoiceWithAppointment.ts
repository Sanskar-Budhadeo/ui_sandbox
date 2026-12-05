import { supabase } from '@/integrations/supabase/client';
import type { InvoiceItemInsertPayload } from '@/components/billing/core/types';
import { resolveServiceHsn, backfillConsumablePrices } from '@/components/billing/invoice/resolveServicePrice';
import { isFinalizedInvoice } from '@/lib/billing/invoiceSettlement';

export interface InvoiceTaxConfig {
  serviceTaxPercent: number;
  productTaxPercent: number;
}

/**
 * Auto-syncs the existing invoice for an appointment whenever
 * services or consumables are added / removed / updated.
 *
 * Does nothing if no invoice exists yet for this appointment.
 */
export const syncInvoiceWithAppointment = async (
  appointmentId: string,
  taxConfigOrPercent: number | InvoiceTaxConfig
) => {
  // Normalize: support legacy single-rate callers and new config callers
  const taxConfig: InvoiceTaxConfig =
    typeof taxConfigOrPercent === 'number'
      ? { serviceTaxPercent: taxConfigOrPercent, productTaxPercent: taxConfigOrPercent }
      : taxConfigOrPercent;

  try {
    // 1. Find existing invoice by token_id
    const { data: invoices } = await supabase
      .from('invoices')
      .select('*, invoice_items(*)')
      .eq('token_id', appointmentId)
      .order('created_at', { ascending: false })
      .limit(1);

    if (!invoices || invoices.length === 0) return;

    const invoice = invoices[0] as any;
    // Automated catalog sync must not replace a negotiated bill or a different seller's bill.
    if (isFinalizedInvoice(invoice) || Number(invoice.paid_amount) > 0 || Number(invoice.discount_amount) > 0
      || invoice.coupon_id || invoice.promo_code_id || invoice.linked_invoice_id || invoice.billing_entity === 'pharmacy'
      || invoice.invoice_type === 'package') return;
    const invoiceId = invoice.id;
    const paidAmount = Number(invoice.paid_amount) || 0;

    // 2. Fetch current appointment_services and primary booked procedure
    const { data: apptRow } = await supabase
      .from('appointments')
      .select('clinic_id, procedure_id, appointment_type')
      .eq('id', appointmentId)
      .maybeSingle();
    const clinicId = (apptRow as any)?.clinic_id || null;
    const primaryProcId = (apptRow as any)?.procedure_id || null;

    const { data: servicesData } = await supabase
      .from('appointment_services')
      .select('id, service_name, price, service_category, procedure_id')
      .eq('appointment_id', appointmentId);

    const services = (servicesData || []).map((s: any) => ({
      id: s.id,
      name: s.service_name,
      price: Number(s.price) || 0,
      category: s.service_category,
      procedureId: s.procedure_id,
      isPrimary: false,
    }));

    // Retain the booked procedure as the root invoice item (KAN-124)
    if (primaryProcId && !services.some(s => s.procedureId === primaryProcId)) {
      const { data: proc } = await supabase
        .from('clinic_procedures')
        .select('id, procedure_name, base_price')
        .eq('id', primaryProcId)
        .maybeSingle();
      if (proc) {
        services.unshift({
          id: proc.id,
          name: proc.procedure_name,
          price: Number(proc.base_price) || 0,
          category: 'procedure',
          procedureId: proc.id,
          isPrimary: true,
        });
      }
    }

    // 3. Fetch current appointment_consumables
    const { data: consumablesData } = await supabase
      .from('appointment_consumables')
      .select('id, quantity_used, unit_cost, charged_price, mrp, inventory_item_id, inventory_items(id, item_name, selling_price, mrp)')
      .eq('appointment_id', appointmentId);

    const rawConsumables = (consumablesData || []).map((c: any) => {
      const inv = c.inventory_items as any;
      const qty = Number(c.quantity_used) || 1;
      const unitCost =
        Number(c.charged_price) ||
        Number(inv?.selling_price) ||
        Number(c.mrp) ||
        Number(inv?.mrp) ||
        Number(c.unit_cost) ||
        0;
      return {
        id: c.id,
        name: inv?.item_name || 'Consumable',
        quantity: qty,
        unitCost,
        totalCost: unitCost * qty,
      };
    });

    const consumables = await backfillConsumablePrices(rawConsumables, invoice.clinic_id, invoice.branch_id);

    // 4. Recalculate totals with category-specific tax
    const serviceAmount = services.reduce((sum, s) => sum + s.price, 0);
    const consumablesAmount = consumables.reduce((sum, c) => sum + c.totalCost, 0);
    const subtotal = serviceAmount + consumablesAmount;

    // Preserve existing discount from invoice
    const existingDiscountAmount = Number(invoice.discount_amount) || 0;
    const afterDiscount = Math.max(subtotal - existingDiscountAmount, 0);

    // Calculate tax per category: distribute discount proportionally
    const discountRatio = subtotal > 0 ? existingDiscountAmount / subtotal : 0;
    const serviceAfterDiscount = serviceAmount * (1 - discountRatio);
    const consumableAfterDiscount = consumablesAmount * (1 - discountRatio);

    const serviceTax = serviceAfterDiscount * (taxConfig.serviceTaxPercent / 100);
    const consumableTax = consumableAfterDiscount * (taxConfig.productTaxPercent / 100);
    const taxAmount = serviceTax + consumableTax;

    const totalAmount = afterDiscount + taxAmount;
    const balanceAmount = Math.max(totalAmount - paidAmount, 0);

    // Determine payment status (₹1 tolerance for GST rounding drift only)
    let paymentStatus: string;
    if (paidAmount <= 0) {
      paymentStatus = 'unpaid';
    } else if (paidAmount >= totalAmount - 1) {
      paymentStatus = 'paid';
    } else {
      paymentStatus = 'partially_paid';
    }

    // 5. Update the invoice totals
    await supabase
      .from('invoices')
      .update({
        subtotal,
        tax_amount: taxAmount,
        cgst_total: taxAmount / 2,
        sgst_total: taxAmount / 2,
        total_amount: totalAmount,
        
        status: paymentStatus,
        payment_status: paymentStatus,
      } as any)
      .eq('id', invoiceId);

    // 6. Diff invoice_items — delete removed, insert new, update changed
    const existingItems: any[] = invoice.invoice_items || [];

    const existingMap = new Map<string, any>();
    for (const item of existingItems) {
      existingMap.set(`${item.item_type}:${item.item_name}`, item);
    }

    const currentKeys = new Set<string>();
    const toInsert: any[] = [];

    for (const s of services) {
      const key = `service:${s.name}`;
      currentKeys.add(key);
      const existing = existingMap.get(key);
      const sTax = s.price * (taxConfig.serviceTaxPercent / 100);

      if (!existing) {
        const payload: Partial<InvoiceItemInsertPayload> = {
          invoice_id: invoiceId,
          item_type: 'service',
          item_name: s.name,
          quantity: 1,
          unit_price: s.price,
          discount_percent: 0,
          discount_amount: 0,
          hsn_code: await resolveServiceHsn(s.name, clinicId),
          tax_percent: taxConfig.serviceTaxPercent,
          tax_amount: sTax,
          cgst_amount: sTax / 2,
          sgst_amount: sTax / 2,
          total_amount: s.price + sTax,
        };
        toInsert.push(payload);
      } else if (Number(existing.unit_price) !== s.price) {
        await supabase
          .from('invoice_items')
          .update({
            unit_price: s.price,
            tax_percent: taxConfig.serviceTaxPercent,
            tax_amount: sTax,
            cgst_amount: sTax / 2,
            sgst_amount: sTax / 2,
            total_amount: s.price + sTax,
          } as any)
          .eq('id', existing.id);
      }
    }

    for (const c of consumables) {
      const key = `consumable:${c.name}`;
      currentKeys.add(key);
      const existing = existingMap.get(key);
      const cTax = c.totalCost * (taxConfig.productTaxPercent / 100);

      if (!existing) {
        const payload: Partial<InvoiceItemInsertPayload> = {
          invoice_id: invoiceId,
          item_type: 'consumable',
          item_name: c.name,
          quantity: c.quantity,
          unit_price: c.unitCost,
          discount_percent: 0,
          discount_amount: 0,
          tax_percent: taxConfig.productTaxPercent,
          tax_amount: cTax,
          cgst_amount: cTax / 2,
          sgst_amount: cTax / 2,
          total_amount: c.totalCost + cTax,
        };
        toInsert.push(payload);
      } else if (
        Number(existing.quantity) !== c.quantity ||
        Number(existing.unit_price) !== c.unitCost
      ) {
        await supabase
          .from('invoice_items')
          .update({
            quantity: c.quantity,
            unit_price: c.unitCost,
            tax_percent: taxConfig.productTaxPercent,
            tax_amount: cTax,
            cgst_amount: cTax / 2,
            sgst_amount: cTax / 2,
            total_amount: c.totalCost + cTax,
          } as any)
          .eq('id', existing.id);
      }
    }

    // Delete items that are no longer in the appointment
    const toDelete = existingItems
      .filter((item: any) => (item.item_type === 'service' || item.item_type === 'consumable') && !currentKeys.has(`${item.item_type}:${item.item_name}`))
      .map((item: any) => item.id);

    if (toDelete.length > 0) {
      await supabase.from('invoice_items').delete().in('id', toDelete);
    }

    if (toInsert.length > 0) {
      await supabase.from('invoice_items').insert(toInsert as any);
    }

    console.log('[syncInvoice] Synced invoice', invoiceId, {
      subtotal,
      taxAmount,
      totalAmount,
      balanceAmount,
      paymentStatus,
      newItems: toInsert.length,
      removedItems: toDelete.length,
    });
  } catch (err) {
    console.error('[syncInvoice] Failed to sync invoice:', err);
  }
};
