import { supabase } from '@/integrations/supabase/client';

export interface CollectionLine {
  method: 'cash' | 'card' | 'upi' | 'bank_transfer';
  amount: number;
  reference?: string;
}

/** One transaction saves the payment rows, invoice balance and installment progress. */
export async function collectInvoicePayment(
  invoiceId: string,
  lines: CollectionLine[],
  collectionId: string,
  invoicePatch: Record<string, number> = {},
) {
  // Normalize every collection surface at the RPC boundary. JS subtraction and
  // discount addition can leave fractional-paise digits that numeric rejects.
  const roundMoney = (amount: number) => Math.round(amount * 100) / 100;
  const { data, error } = await supabase.rpc('collect_invoice_payment', {
    _invoice_id: invoiceId,
    _payments: lines.map(line => ({ ...line, amount: roundMoney(line.amount) })),
    _collection_id: collectionId,
    _invoice_patch: Object.fromEntries(
      Object.entries(invoicePatch).map(([key, amount]) => [key, roundMoney(amount)]),
    ),
  });
  if (error) throw error;
  return data;
}

export async function collectInvoiceWithOtc(
  invoiceId: string, lines: CollectionLine[], collectionId: string, invoicePatch: Record<string, number>,
  items: Record<string, unknown>[], clinicalDue: number,
) {
  const round = (value: number) => Math.round(value * 100) / 100;
  const { data, error } = await supabase.rpc('collect_invoice_with_otc', {
    _invoice_id: invoiceId, _collection_id: collectionId,
    _payments: lines.map(line => ({ ...line, amount: round(line.amount) })),
    _invoice_patch: Object.fromEntries(Object.entries(invoicePatch).map(([key, value]) => [key, round(value)])),
    _items: items as any, _clinical_due: round(clinicalDue),
  });
  if (error) throw error;
  return data;
}