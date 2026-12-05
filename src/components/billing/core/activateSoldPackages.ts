import { supabase } from '@/integrations/supabase/client';
import { requirePackageDoctor } from '@/lib/billing/packageSaleValidation';

/** After an invoice is saved, give the patient the session balance for each package sold on it. */
export async function activateSoldPackages(opts: {
  packages: any[];
  patientId: string;
  clinicId?: string | null;
  doctorId?: string | null;
  invoiceId?: string | null;
}) {
  requirePackageDoctor(opts.packages.length, opts.doctorId);
  const today = new Date();
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  for (const pkg of opts.packages) {
    if (!pkg?.id) continue;
    let validUntil: string | null = null;
    const days = Number(pkg.validity_days || 0);
    if (days > 0) validUntil = iso(new Date(today.getTime() + days * 86400000));
    const insertBuilder = (supabase.from('patient_packages' as any).insert({
      patient_id: opts.patientId,
      package_id: pkg.id,
      clinic_id: opts.clinicId || null,
      doctor_id: opts.doctorId || null,
      purchase_date: iso(today),
      purchase_price: pkg.selling_price || 0,
      total_sessions: pkg.total_sessions || 1,
      sessions_used: 0,
      valid_from: iso(today),
      valid_until: validUntil,
      status: 'active',
      ...(opts.invoiceId ? { invoice_id: opts.invoiceId } : {}),
    }) as any);

    const res = typeof insertBuilder?.select === 'function'
      ? await insertBuilder.select('id').maybeSingle()
      : await insertBuilder;

    if (res?.error) throw new Error(res.error.message || 'Package activation failed');

    const newPkgId = res?.data?.id;
    if (newPkgId && (supabase as any)?.functions?.invoke) {
      (supabase as any).functions.invoke('send-package-consent-whatsapp', {
        body: { patient_package_id: newPkgId },
      }).catch((e: any) => console.warn('Could not dispatch package consent WhatsApp', e));
    }
  }
}
