/**
 * sendInvoice — sends an invoice via the send-invoice function and reads the
 * per-channel result. When the server can't deliver (no WhatsApp setup, no
 * email provider), it falls back to opening WhatsApp / the mail app with a
 * pre-filled message so the button always does something visible (KAN-114).
 */
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

export interface SendableInvoice {
  id: string;
  invoice_number: string;
  invoice_date?: string;
  total_amount: number;
  paid_amount?: number | null;
  patient?: { full_name?: string; phone?: string; email?: string };
}

const money = (n: number) => `₹${Number(n || 0).toLocaleString('en-IN')}`;

export const invoiceMessage = (inv: SendableInvoice, clinicName: string) => {
  const due = Number(inv.total_amount || 0) - Number(inv.paid_amount || 0);
  return [
    `Dear ${inv.patient?.full_name || 'Patient'},`,
    `Your invoice ${inv.invoice_number} from ${clinicName}:`,
    `Total: ${money(inv.total_amount)}`,
    `Paid: ${money(Number(inv.paid_amount || 0))}`,
    due > 0 ? `Balance due: ${money(due)}` : 'Fully paid. Thank you!',
  ].join('\n');
};

const digits = (p?: string) => {
  const d = (p || '').replace(/\D/g, '');
  return d.length === 10 ? `91${d}` : d;
};

export const sendInvoice = async (channel: 'email' | 'whatsapp', inv: SendableInvoice, clinicName: string) => {
  let errMsg = '';
  try {
    const { data, error } = await supabase.functions.invoke('send-invoice', {
      body: { invoice_id: inv.id, channels: [channel] },
    });
    if (error) throw error;
    const r = (data as any)?.results?.[0];
    if (r?.success) {
      toast.success(`Invoice sent via ${channel === 'email' ? 'Email' : 'WhatsApp'}`);
      return;
    }
    errMsg = r?.error || (data as any)?.error || '';
  } catch (e: any) {
    errMsg = e?.message || '';
  }

  const text = invoiceMessage(inv, clinicName);
  if (channel === 'whatsapp') {
    const phone = digits(inv.patient?.phone);
    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(text)}`, '_blank');
    toast.info('Opened WhatsApp with the invoice details', { description: errMsg ? `Automatic send unavailable: ${errMsg}` : undefined });
  } else {
    if (!inv.patient?.email) {
      toast.error('Patient has no email address on file');
      return;
    }
    window.location.href = `mailto:${inv.patient.email}?subject=${encodeURIComponent(`Invoice ${inv.invoice_number} - ${clinicName}`)}&body=${encodeURIComponent(text)}`;
    toast.info('Opened your email app with the invoice details');
  }
};
