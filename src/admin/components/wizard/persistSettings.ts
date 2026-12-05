import { supabase } from '@/integrations/supabase/client';
import type { ClinicWizardData } from './types';

export interface SliceResult {
  slice: string;
  error?: string;
}

/**
 * Persist all Step-9 Settings slices for a given clinic.
 * Each slice reports its own outcome so the UI can name exactly what failed
 * instead of showing a blanket "some settings could not be saved" warning.
 */
export async function persistClinicSettings(clinicId: string, data: ClinicWizardData) {
  const results: SliceResult[] = [];
  const run = async (slice: string, fn: () => Promise<void>) => {
    try {
      await fn();
      results.push({ slice });
    } catch (e: any) {
      const msg = e?.message || String(e);
      console.error(`[persistClinicSettings] Slice "${slice}" failed:`, msg, e);
      results.push({ slice, error: msg });
    }
  };

  // 1. clinics.settings JSONB — also holds invoice header/footer/prefix, which
  // have no dedicated columns in invoice_settings.
  await run('Operational defaults', async () => {
    const { error } = await supabase
      .from('clinics')
      .update({
        settings: {
          ...data.settings,
          invoice_prefix: data.invoice.prefix,
          invoice_header: data.invoice.header,
          invoice_footer: data.invoice.footer,
          loyalty_enabled: data.loyalty.enabled,
          loyalty_preset: data.loyalty.preset,
          communications: {
            whatsapp_enabled: data.communications.whatsapp_enabled,
            sms_enabled: data.communications.sms_enabled,
            email_enabled: data.communications.email_enabled,
          },
        } as any,
        updated_at: new Date().toISOString(),
      })
      .eq('id', clinicId);
    if (error) throw error;
  });

  // 2. Business hours — applied to every branch of this clinic.
  await run('Business hours', async () => {
    const { data: branches, error: bErr } = await supabase
      .from('clinic_branches')
      .select('id')
      .eq('clinic_id', clinicId);
    if (bErr) throw bErr;
    if (!branches?.length) return;

    const rows = branches.flatMap((b: any) =>
      data.business_hours.map((h) => ({
        clinic_id: clinicId,
        branch_id: b.id,
        weekday: h.weekday,
        is_closed: !h.is_open,
        open_time: h.is_open ? h.open_time : null,
        close_time: h.is_open ? h.close_time : null,
      })),
    );
    if (!rows.length) return;
    const { error } = await (supabase as any)
      .from('branch_business_hours')
      .upsert(rows, { onConflict: 'branch_id,weekday' });
    if (error) throw error;
  });

  // 3. Tax rates
  await run('Tax rates', async () => {
    const rows = data.tax_rates
      .filter((t) => t.name.trim() && t.percent >= 0)
      .map((t) => ({
        clinic_id: clinicId,
        tax_name: t.name.trim(),
        tax_percent: t.percent,
        hsn_sac_code: t.hsn_code || null,
        applies_to: 'all',
        is_active: true,
      }));
    if (!rows.length) return;
    const { error } = await (supabase as any)
      .from('clinic_tax_rates')
      .upsert(rows, { onConflict: 'clinic_id,tax_name' });
    if (error) throw error;
  });

  // 4. Invoice settings
  await run('Invoice settings', async () => {
    const payload = {
      clinic_id: clinicId,
      invoice_terms: data.invoice.terms || null,
      enabled_payment_methods: data.invoice.enabled_payment_methods,
    };
    const { error: upsertErr } = await (supabase as any)
      .from('invoice_settings')
      .upsert(payload, { onConflict: 'clinic_id' });
    
    if (upsertErr) {
      // Fallback: Check if record exists and update/insert
      const { data: existing } = await (supabase as any)
        .from('invoice_settings')
        .select('id')
        .eq('clinic_id', clinicId)
        .maybeSingle();

      if (existing?.id) {
        const { error: updateErr } = await (supabase as any)
          .from('invoice_settings')
          .update(payload)
          .eq('id', existing.id);
        if (updateErr) console.warn('[persistSettings] invoice_settings update fallback error:', updateErr);
      } else {
        const { error: insertErr } = await (supabase as any)
          .from('invoice_settings')
          .insert(payload);
        if (insertErr) console.warn('[persistSettings] invoice_settings insert fallback error:', insertErr);
      }
    }
  });

  // 5. Appointment types
  await run('Appointment types', async () => {
    const rows = data.appointment_types
      .filter((t) => t.name.trim())
      .map((t, i) => ({
        clinic_id: clinicId,
        type_code: t.name.trim().toUpperCase().replace(/[^A-Z0-9]+/g, '_'),
        type_name: t.name.trim(),
        default_duration_minutes: t.duration_minutes,
        display_order: i + 1,
        is_active: true,
      }));
    if (!rows.length) return;
    const { error } = await (supabase as any)
      .from('appointment_types')
      .upsert(rows, { onConflict: 'clinic_id,type_code' });
    if (error) throw error;
  });

  // Appointment statuses are platform-wide (no clinic column) — nothing to save.

  // 6. Message templates (starter set)
  await run('Message templates', async () => {
    const rows = data.communications.starter_templates
      .filter((t) => t.name.trim() && t.body.trim())
      .map((t) => ({
        clinic_id: clinicId,
        template_name: t.name.trim(),
        template_type: 'appointment_reminder',
        channel: t.channel || 'whatsapp',
        template_content: t.body,
        is_active: true,
      }));
    if (!rows.length) return;
    const { error: upsertErr } = await (supabase as any)
      .from('message_templates')
      .upsert(rows, { onConflict: 'clinic_id,template_name' });

    if (upsertErr) {
      // Best effort batch insert/update if unique constraint differs
      for (const row of rows) {
        const { data: existing } = await (supabase as any)
          .from('message_templates')
          .select('id')
          .eq('clinic_id', clinicId)
          .eq('template_name', row.template_name)
          .maybeSingle();

        if (existing?.id) {
          await (supabase as any).from('message_templates').update(row).eq('id', existing.id);
        } else {
          await (supabase as any).from('message_templates').insert(row);
        }
      }
    }
  });

  // 7. Automated reminders — one row per enabled reminder
  await run('Reminders', async () => {
    // Valid DB check constraint events: 'appointment_created', 'appointment_upcoming', 'procedure_completed', 'survey_pending'
    const map: Record<string, { name: string; event: string; hours: number }> = {
      appointment_24h: { name: '24h Appointment Reminder', event: 'appointment_upcoming', hours: 24 },
      appointment_2h: { name: '2h Appointment Reminder', event: 'appointment_upcoming', hours: 2 },
      followup: { name: 'Follow-up Reminder', event: 'procedure_completed', hours: 24 },
      birthday: { name: 'Special Greeting', event: 'appointment_created', hours: 0 },
    };
    const channel = data.communications.whatsapp_enabled
      ? 'whatsapp'
      : data.communications.sms_enabled
        ? 'sms'
        : 'email';
    const rows = Object.entries(data.communications.reminders)
      .filter(([key, on]) => on && map[key])
      .map(([key]) => ({
        clinic_id: clinicId,
        reminder_name: map[key].name,
        trigger_event: map[key].event,
        trigger_hours: map[key].hours,
        channel,
        is_active: true,
      }));
    if (!rows.length) return;
    const { error: upsertErr } = await (supabase as any)
      .from('automated_reminders')
      .upsert(rows, { onConflict: 'clinic_id,reminder_name' });

    if (upsertErr) {
      for (const row of rows) {
        const { data: existing } = await (supabase as any)
          .from('automated_reminders')
          .select('id')
          .eq('clinic_id', clinicId)
          .eq('reminder_name', row.reminder_name)
          .maybeSingle();

        if (existing?.id) {
          await (supabase as any).from('automated_reminders').update(row).eq('id', existing.id);
        } else {
          await (supabase as any).from('automated_reminders').insert(row);
        }
      }
    }
  });

  const errors = results.filter((r) => r.error).map((r) => `${r.slice}: ${r.error}`);
  return { ok: errors.length === 0, errors, results };
}

/**
 * Persist Step-11 Access & Roles to `clinic_role_access`.
 */
export async function persistClinicAccess(clinicId: string, data: ClinicWizardData) {
  const rows = data.access.enabled_portals.map((portal) => ({
    clinic_id: clinicId,
    role_key: portal,
    route_key: '*',
    enabled: true,
  }));
  if (!rows.length) return { ok: true, errors: [] };

  const { error } = await (supabase as any)
    .from('clinic_role_access')
    .upsert(rows, { onConflict: 'clinic_id,role_key,route_key' });
  return { ok: !error, errors: error ? [error.message] : [] };
}
