import { translateRxHtml } from './rxMultilingual';
/**
 * Printable prescription template.
 *
 * Renders a saved prescription on the clinic's stationery: the uploaded
 * letterhead artwork when one exists, otherwise a header built from the clinic
 * logo, name, address, phone and email. The same HTML is used for print,
 * PDF download and the WhatsApp attachment so the patient always receives the
 * document the clinic printed.
 */
import { supabase } from '@/integrations/supabase/client';
import { resolveFrequencyLabel } from './frequencyLabel';
import { renderLabSection } from './labPresentation';
import {
  buildClinicHeaderHtml,
  fetchActiveLetterhead,
  fetchClinicHeaderBranding,
  wrapHtmlWithLetterhead,
} from '@/utils/clinicLetterhead';
import { buildDocumentFilename } from '@/lib/reports/documentNaming';
import { normalizeStorageUrl } from '@/lib/env/storageUrl';
import { buildBodyDiagramsHtml, buildInstructionsHtml, resolveRxStyle } from '@/lib/prescriptions/rxPrintStyle';

const esc = (value: unknown) =>
  String(value ?? '').replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string,
  );

const fmtDate = (value?: string | null) => {
  if (!value) return '';
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? ''
    : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

const ageFrom = (birthDate?: string | null) => {
  if (!birthDate) return null;
  const d = new Date(birthDate);
  if (Number.isNaN(d.getTime())) return null;
  const diff = Date.now() - d.getTime();
  const years = Math.floor(diff / (365.25 * 24 * 3600 * 1000));
  return years >= 0 && years < 130 ? years : null;
};

export interface PrescriptionDocument {
  html: string;
  filename: string;
  patientName: string | null;
  patientPhone: string | null;
  /** Clinic details that are missing, so the caller can nudge the user. */
  missingBranding: string[];
  stationery?: {
    enabled: boolean;
    topMm: number;
  };
}

interface MedRow {
  name?: string;
  medicine_name?: string;
  strength?: string;
  dosage?: string;
  frequency?: string;
  frequency_label?: string;
  timing?: string;
  duration?: string;
  application_method?: string;
  instructions?: string;
  notes?: string;
  brand_name?: string;
  generic_name?: string;
}

export const medName = (m: MedRow) => m.brand_name || m.name || m.medicine_name || '';

/** Brand in bold with generic (+ strength) beneath; generic is hidden when it repeats the brand. */
export const medNameCell = (m: MedRow) => {
  const brand = medName(m).trim();
  const generic = (m.generic_name || '').trim();
  const strength = (m.strength || '').trim();
  const withStrength = (text: string) =>
    strength && !text.toLowerCase().includes(strength.toLowerCase()) ? `${text} ${strength}` : text;
  // No brand chosen (e.g. AI suggestion): the generic name is the medicine name.
  if (!brand) {
    const main = generic ? withStrength(generic) : strength;
    return `<strong>${esc(main)}</strong>`;
  }
  const showGeneric = generic && generic.toLowerCase() !== brand.toLowerCase();
  const sub = showGeneric ? withStrength(generic) : strength;
  return `<strong>${esc(brand)}</strong>${sub ? `<div style="font-size:11px;color:#555;margin-top:1px;">${esc(sub)}</div>` : ''}`;
};

export interface ProcRow { name?: string; procedure_name?: string; type?: string; frequency?: string; sessions?: number | string; notes?: string; instructions?: string }
export interface LabRow { name?: string; test_name?: string; instructions?: string }

/** Translator: returns the regional text for an English string ('' when none). */
type Tr = (en: string) => string;
const noTr: Tr = () => '';

/** English text with the regional translation underneath (bilingual print). */
const bi = (en: string, tr: Tr, small = false) => {
  const t = en ? tr(en) : '';
  return `${esc(en)}${t && t !== en ? `<div style="font-size:${small ? 10 : 11}px;color:#333;margin-top:2px;">${esc(t)}</div>` : ''}`;
};
const LABELS = ['Procedures advised', 'Lab tests advised', 'Procedure', 'Sessions', 'Test', 'Instructions', 'Medicine', 'Dosage', 'Frequency', 'Duration', 'Where', 'Notes', 'Diagnosis', 'Advice'];

async function buildTranslator(language: string | undefined, strings: string[]): Promise<Tr> {
  if (!language || language === 'en') return noTr;
  const unique = Array.from(new Set(strings.map((s) => s.trim()).filter(Boolean)));
  if (!unique.length) return noTr;
  const { data, error } = await supabase.functions.invoke('translate-prescription', {
    body: { language, strings: unique },
  });
  if ((data as any)?.error) throw new Error(String((data as any).error));
  if (error) {
    let msg = 'Could not translate the prescription. Please try again.';
    try { const b = await (error as any).context?.json?.(); if (b?.error) msg = b.error; } catch { /* ignore */ }
    throw new Error(msg);
  }
  const out: string[] = (data as any)?.translations || [];
  const map = new Map(unique.map((s, i) => [s, out[i] || '']));
  return (en) => map.get((en || '').trim()) || '';
}

const medsTable = (meds: MedRow[], tr: Tr = noTr) => {
  if (!meds.length) {
    return '<div style="font-size:12px;color:#555;padding:8px 0;">No medicines recorded on this prescription.</div>';
  }
  const rows = meds
    .map((m, i) => {
      const freqLbl = resolveFrequencyLabel(m.frequency, m.frequency_label);
      const freqWords = [freqLbl && freqLbl !== m.frequency ? freqLbl : '', m.timing].filter(Boolean).join(' · ');
      const freqHtml = m.frequency
        ? `<div style="font-family:monospace;font-weight:600;">${esc(m.frequency)}</div>${freqWords ? `<div style="font-size:11px;color:#555;margin-top:1px;">${bi(freqWords, tr, true)}</div>` : ''}`
        : (freqWords ? bi(freqWords, tr) : '—');
      const note = m.instructions || m.notes || '';
      const wrapCell = 'overflow-wrap:anywhere;word-break:break-word;white-space:normal;vertical-align:top;';
      return `<tr>
        <td style="border:1px solid #e5e5e5;font-size:11px;text-align:center;vertical-align:top;">${i + 1}</td>
        <td style="border:1px solid #e5e5e5;font-size:12px;${wrapCell}">
          ${medNameCell(m)}
        </td>
        <td style="border:1px solid #e5e5e5;font-size:12px;${wrapCell}">${m.dosage ? bi(m.dosage, tr) : '—'}</td>
        <td style="border:1px solid #e5e5e5;font-size:12px;${wrapCell}">${freqHtml}</td>
        <td style="border:1px solid #e5e5e5;font-size:12px;${wrapCell}">${m.duration ? bi(m.duration, tr) : '—'}</td>
        <td style="border:1px solid #e5e5e5;font-size:12px;${wrapCell}">${m.application_method ? bi(m.application_method, tr) : '—'}</td>
        <td style="border:1px solid #e5e5e5;font-size:11px;color:#555;${wrapCell}">${note ? bi(note, tr, true) : ''}</td>
      </tr>`;
    })
    .join('');

  return `<table style="width:100%;table-layout:fixed;border-collapse:collapse;margin:6px 0 14px;">
    <thead>
      <tr style="background:#f5f5f5;">
        <th style="border:1px solid #e5e5e5;font-size:10px;text-transform:uppercase;letter-spacing:.06em;width:26px;">#</th>
        <th style="border:1px solid #e5e5e5;font-size:10px;text-transform:uppercase;letter-spacing:.06em;text-align:left;width:24%;">${bi('Medicine', tr, true)}</th>
        <th style="border:1px solid #e5e5e5;font-size:10px;text-transform:uppercase;letter-spacing:.06em;text-align:left;width:11%;">${bi('Dosage', tr, true)}</th>
        <th style="border:1px solid #e5e5e5;font-size:10px;text-transform:uppercase;letter-spacing:.06em;text-align:left;width:16%;">${bi('Frequency', tr, true)}</th>
        <th style="border:1px solid #e5e5e5;font-size:10px;text-transform:uppercase;letter-spacing:.06em;text-align:left;width:11%;">${bi('Duration', tr, true)}</th>
        <th style="border:1px solid #e5e5e5;font-size:10px;text-transform:uppercase;letter-spacing:.06em;text-align:left;width:14%;">${bi('Where', tr, true)}</th>
        <th style="border:1px solid #e5e5e5;font-size:10px;text-transform:uppercase;letter-spacing:.06em;text-align:left;">${bi('Notes', tr, true)}</th>
      </tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>`;
};

const TH = 'border:1px solid #e5e5e5;font-size:10px;text-transform:uppercase;letter-spacing:.06em;text-align:left;';
const TD = 'border:1px solid #e5e5e5;font-size:12px;overflow-wrap:anywhere;word-break:break-word;white-space:normal;vertical-align:top;';

export const proceduresTable = (procs: ProcRow[], tr: Tr = noTr) => {
  const list = (procs || []).filter((p) => (p?.name || p?.procedure_name || '').trim());
  if (!list.length) return '';
  const rows = list.map((p, i) => {
    const sessions = [p.sessions ? `${p.sessions} session(s)` : '', p.frequency || ''].filter(Boolean).join(' · ');
    const note = p.notes || p.instructions || '';
    return `<tr><td style="${TD}text-align:center;font-size:11px;">${i + 1}</td><td style="${TD}"><strong>${esc(p.name || p.procedure_name || '')}</strong>${p.type ? `<div style="font-size:11px;color:#555;">${esc(p.type)}</div>` : ''}</td><td style="${TD}">${sessions ? esc(sessions) : '—'}</td><td style="${TD}font-size:11px;color:#555;">${note ? bi(note, tr, true) : ''}</td></tr>`;
  }).join('');
  return `<div data-rx-procedures style="font-size:13px;font-weight:600;margin:4px 0 2px;">${bi('Procedures advised', tr, true)}</div>
  <table style="width:100%;border-collapse:collapse;margin:4px 0 14px;"><thead><tr style="background:#f5f5f5;"><th style="${TH}width:26px;">#</th><th style="${TH}">${bi('Procedure', tr, true)}</th><th style="${TH}">${bi('Sessions', tr, true)}</th><th style="${TH}">${bi('Notes', tr, true)}</th></tr></thead><tbody>${rows}</tbody></table>`;
};

export const labsTable = (labs: LabRow[], tr: Tr = noTr) => {
  const list = (labs || []).filter((l) => (l?.name || l?.test_name || '').trim());
  if (!list.length) return '';
  const rows = list.map((l, i) => `<tr><td style="${TD}text-align:center;font-size:11px;">${i + 1}</td><td style="${TD}"><strong>${esc(l.name || l.test_name || '')}</strong></td><td style="${TD}font-size:11px;color:#555;">${l.instructions ? bi(l.instructions, tr, true) : ''}</td></tr>`).join('');
  return `<div data-rx-labs style="font-size:13px;font-weight:600;margin:4px 0 2px;">${bi('Lab tests advised', tr, true)}</div>
  <table style="width:100%;border-collapse:collapse;margin:4px 0 14px;"><thead><tr style="background:#f5f5f5;"><th style="${TH}width:26px;">#</th><th style="${TH}">${bi('Test', tr, true)}</th><th style="${TH}">${bi('Instructions', tr, true)}</th></tr></thead><tbody>${rows}</tbody></table>`;
};

/** Right-hand patient-box meta: Date first, Rx No beneath. */
export const rxMetaHtml = (rxNumber: string | null | undefined, date: string) =>
  `<div>Date: <strong>${esc(date)}</strong></div>${rxNumber ? `<div>Rx No: <strong>${esc(rxNumber)}</strong></div>` : ''}`;

/** Build the printable prescription HTML for a saved prescription. */
export async function buildPrescriptionDocument(
  prescriptionId: string,
  opts: { language?: string } = {},
): Promise<PrescriptionDocument> {
  const { data: rx, error } = await supabase
    .from('prescriptions')
    .select(
      'id, created_at, prescription_number, medications, procedures, prescription_metadata, prescription_html, doctor_id, patient_id, clinic_id, appointment_id, validity_date',
    )
    .eq('id', prescriptionId)
    .maybeSingle();

  if (error) throw error;
  if (!rx) throw new Error('Prescription not found');

  const row = rx as any;
  const meta = (row.prescription_metadata || {}) as Record<string, any>;

  const [{ data: patient }, doctor] = await Promise.all([
    supabase
      .from('profiles')
      .select('full_name, phone, gender, birth_date')
      .eq('id', row.patient_id)
      .maybeSingle(),
    (async () => {
      if (!row.doctor_id) return null;
      const byId = await supabase
        .from('doctor_profiles')
        .select('id, user_id, clinic_id, medical_license_number, specialization, credentials, signature_image_url, registration_details, prescription_header_html, prescription_footer_html')
        .or(`id.eq.${row.doctor_id},user_id.eq.${row.doctor_id}`)
        .maybeSingle();
      return (byId.data as any) ?? null;
    })(),
  ]);

  const doctorName = doctor?.user_id
    ? (
      await supabase.from('profiles').select('full_name').eq('id', doctor.user_id).maybeSingle()
    ).data?.full_name ?? null
    : null;

  const clinicId = row.clinic_id || doctor?.clinic_id || null;
  let branchId: string | null = null;
  if (clinicId && row.appointment_id) {
    const { data: appointment, error: appointmentError } = await supabase.from('appointments')
      .select('branch_id').eq('id', row.appointment_id).eq('clinic_id', clinicId).maybeSingle();
    if (appointmentError) throw appointmentError;
    branchId = appointment?.branch_id ?? null;
  }
  if (!branchId && (meta.branch_id || meta.branchId)) {
    branchId = meta.branch_id || meta.branchId || null;
  }
  const [letterhead, branding] = await Promise.all([
    fetchActiveLetterhead(clinicId, branchId),
    fetchClinicHeaderBranding(clinicId),
  ]);

  const missingBranding: string[] = [];
  if (!letterhead.url && branding) {
    if (!branding.logoUrl) missingBranding.push('clinic logo');
    if (!branding.address) missingBranding.push('address');
    if (!branding.phone) missingBranding.push('phone number');
    if (!branding.email) missingBranding.push('email');
  }

  const patientRow = (patient as any) || {};
  const patientName: string | null = patientRow.full_name ?? null;
  const age = ageFrom(patientRow.birth_date);

  const meds: MedRow[] = Array.isArray(row.medications) ? row.medications.map((x: any) => ({ ...x })) : [];
  const procs: ProcRow[] = Array.isArray(row.procedures) ? row.procedures : [];
  const labs: LabRow[] = Array.isArray(meta.lab_tests) ? meta.lab_tests : [];
  // Fill missing generic names from the medicine master (brand → generic).
  const needGeneric = meds.filter((x) => !x.generic_name && medName(x)).map((x) => medName(x));
  if (needGeneric.length) {
    try {
      const { data: brands } = await (supabase as any).from('drug_brands')
        .select('brand_name, clinic_id, drug_master:drug_master_id(generic_name, drug_name)')
        .in('brand_name', Array.from(new Set(needGeneric))).limit(200);
      const map = new Map<string, string>();
      (brands || [])
        .filter((b: any) => !b.clinic_id || b.clinic_id === clinicId)
        .forEach((b: any) => {
          const g = b.drug_master?.generic_name || b.drug_master?.drug_name;
          if (g && !map.has(b.brand_name.toLowerCase())) map.set(b.brand_name.toLowerCase(), g);
        });
      meds.forEach((x) => { if (!x.generic_name) x.generic_name = map.get(medName(x).toLowerCase()) || undefined; });
    } catch { /* brand only */ }
  }
  const advice = meta.advice || meta.instructions || meta.general_instructions || '';
  const diagnosis = meta.diagnosis || meta.provisional_diagnosis || '';
  const followUp = meta.follow_up_date || meta.follow_up || meta.followUpDate || meta.followUp || row.validity_date || '';

  const tr = noTr;

  const m = letterhead.margins;
  const isPreprinted = m?.preprinted_stationery || false;
  // Pre-printed paper is a physical-print choice, never a digital-header choice.
  const showHeader = m?.show_header !== false;
  const showFooter = m?.show_footer !== false;

  const docReg = (doctor?.registration_details || {}) as Record<string, any>;
  const qualifications = Array.isArray(doctor?.credentials)
    ? doctor.credentials.join(', ')
    : (docReg.qualifications || '');
  const specialization = Array.isArray(doctor?.specialization)
    ? doctor.specialization.join(', ')
    : (doctor?.specialization || '');
  const registrationNumber = docReg.registration_number || doctor?.medical_license_number || '';
  const council = docReg.council || '';
  const signatureUrl = normalizeStorageUrl(doctor?.signature_image_url) || null;

  const replaceTokens = (rawHtml: string): string => {
    return rawHtml
      .replace(/\{\{\s*clinic_logo_url\s*\}\}/g, branding?.logoUrl || '')
      .replace(/\{\{\s*clinic_name\s*\}\}/g, esc(branding?.name || ''))
      .replace(/\{\{\s*clinic_address\s*\}\}/g, esc(branding?.address || ''))
      .replace(/\{\{\s*clinic_phone\s*\}\}/g, esc(branding?.phone || ''))
      .replace(/\{\{\s*clinic_email\s*\}\}/g, esc(branding?.email || ''))
      .replace(/\{\{\s*doctor_name\s*\}\}/g, esc(doctorName || 'Doctor'))
      .replace(/\{\{\s*qualifications\s*\}\}/g, esc(qualifications))
      .replace(/\{\{\s*specialization\s*\}\}/g, esc(specialization))
      .replace(/\{\{\s*registration_number\s*\}\}/g, esc(registrationNumber))
      .replace(/\{\{\s*council\s*\}\}/g, esc(council))
      .replace(/\{\{\s*signature_url\s*\}\}/g, signatureUrl || '');
  };

  const rawCustomHeader = doctor?.prescription_header_html?.trim() || (typeof branding?.headerHtml === 'string' ? branding.headerHtml.trim() : '');
  const rawCustomFooter = doctor?.prescription_footer_html?.trim() || (typeof branding?.footerHtml === 'string' ? branding.footerHtml.trim() : '');

  const customHeader = rawCustomHeader ? replaceTokens(rawCustomHeader) : '';
  const customFooter = rawCustomFooter ? replaceTokens(rawCustomFooter) : '';

  const header = letterhead.url
    ? ''
    : showHeader
      ? (customHeader || (branding ? buildClinicHeaderHtml(branding) : ''))
      : '';

  const rxStyle = resolveRxStyle(m?.rx_style);
  const diagramsHtml = buildBodyDiagramsHtml(rxStyle);
  // Diagrams are positioned on the A4 page, so they always need the page wrapper.
  const shouldWrap = !!(letterhead.url || isPreprinted || (m && m.top) || diagramsHtml);
  const topSpacer = (!shouldWrap && isPreprinted && m?.top)
    ? `<div style="height:${m.top}mm;width:100%;pointer-events:none;"></div>`
    : '';

  const patientBlock = `<div style="display:flex;justify-content:space-between;gap:16px;font-size:12px;border:1px solid #e5e5e5;border-radius:6px;padding:8px 10px;margin-bottom:12px;">
    <div>
      <div><strong>${esc(patientName || 'Patient')}</strong></div>
      <div style="color:#555;">${[age !== null ? `${age} yrs` : '', patientRow.gender || '', patientRow.phone || '']
      .filter(Boolean)
      .map((v) => esc(v))
      .join(' · ')}</div>
    </div>
    <div style="text-align:right;color:#555;">
      ${rxMetaHtml(row.prescription_number, fmtDate(row.created_at))}
    </div>
  </div>`;

  const footerBlock = showFooter
    ? (customFooter || `<div data-rx-footer style="margin-top:18px;border-top:1px solid #e5e5e5;padding-top:6px;font-size:10px;color:#777;text-align:center;">
    ${esc(branding?.name || '')}${branding?.phone ? ` · ${esc(branding.phone)}` : ''}${branding?.email ? ` · ${esc(branding.email)}` : ''}
    <div>This prescription is valid only for the named patient. Not for medico-legal use.</div>
    <div style="margin-top:2px;">Digitally generated · Powered by Medikno</div>
  </div>`)
    : '';

  const body = `${topSpacer}
  ${header ? `<div class="clinic-print-header">${header}</div>` : ''}
  ${patientBlock}
  ${diagnosis ? `<div data-rx-diagnosis style="font-size:12px;margin-bottom:8px;"><strong>${bi('Diagnosis', tr, true)}</strong> ${esc(diagnosis)}</div>` : ''}
  <div style="font-size:13px;font-weight:600;margin-bottom:2px;">Rx</div>
  ${medsTable(meds, tr)}
  ${proceduresTable(procs, tr)}
  ${renderLabSection(labs, rxStyle.lab_display, tr)}
  ${advice ? `<div data-rx-advice style="font-size:12px;margin-bottom:8px;"><strong>${bi('Advice', tr, true)}</strong> ${bi(advice, tr)}</div>` : ''}
  ${followUp ? `<div data-no-translate style="font-size:12px;margin-bottom:8px;"><strong>Follow-up:</strong> ${esc(fmtDate(followUp) || followUp)}</div>` : ''}
  ${buildInstructionsHtml(rxStyle)}
  ${rxStyle.show_doctor_name || rxStyle.show_doctor_credentials || rxStyle.show_signature ? `<div style="margin-top:26px;display:flex;justify-content:flex-end;">
    <div style="text-align:center;min-width:180px;">
      ${rxStyle.show_signature ? (signatureUrl ? `<img src="${esc(signatureUrl)}" alt="" style="max-height:46px;object-fit:contain;" />` : '<div style="height:46px;"></div>') : ''}
      ${rxStyle.show_doctor_name || rxStyle.show_doctor_credentials ? `<div style="border-top:1px solid #cfcfcf;padding-top:4px;font-size:12px;">
        ${rxStyle.show_doctor_name ? `<strong>${esc(doctorName || 'Doctor')}</strong>` : ''}
        ${rxStyle.show_doctor_credentials ? `
          ${specialization ? `<div style="font-size:11px;color:#555;">${esc(specialization)}</div>` : ''}
          ${registrationNumber ? `<div style="font-size:11px;color:#555;">Reg. No: ${esc(registrationNumber)}${council ? ` · ${esc(council)}` : ''}</div>` : ''}
          ${qualifications ? `<div style="font-size:11px;color:#555;">${esc(qualifications)}</div>` : ''}
        ` : ''}
      </div>` : ''}
    </div>
  </div>` : ''}
  ${footerBlock}`;

  const styledBody = `<div data-rx-style style="font-family:${esc(rxStyle.font_family)};color:${esc(rxStyle.text_color)};">${body}</div>`;
  let html = shouldWrap ? wrapHtmlWithLetterhead(styledBody, letterhead) : styledBody;
  if (diagramsHtml) html = html.replace(/<\/div>$/, `${diagramsHtml}</div>`);

  // Inject clinic watermark layer if active
  let effectiveHtml = html || String(row.prescription_html || '');
  try {
    const { fetchClinicWatermarkSettings } = await import('@/hooks/useClinicWatermarkSettings');
    const { buildWatermarkHtml, isWatermarkActiveForScope } = await import('@/lib/print/watermark');
    const wmRes = await fetchClinicWatermarkSettings(row.clinic_id);
    if (isWatermarkActiveForScope(wmRes.settings, 'prescriptions') && !effectiveHtml.includes('data-watermark-layer')) {
      const wmHtml = buildWatermarkHtml(wmRes.settings, 'prescriptions', {
        clinicLogoUrl: wmRes.clinicLogoUrl,
        clinicName: wmRes.clinicName,
        customText: wmRes.settings.custom_text,
      });
      if (wmHtml) {
        if (effectiveHtml.includes('rx-letterhead-page')) {
          effectiveHtml = effectiveHtml.replace(/(<div class="rx-letterhead-page"[^>]*>)/, `$1${wmHtml}`);
        } else {
          effectiveHtml = `<div style="position:relative;min-height:100%">${wmHtml}${effectiveHtml}</div>`;
        }
      }
    }
  } catch (wmErr) {
    console.warn('Prescription watermark injection skipped:', wmErr);
  }

  return {
    html: await translateRxHtml(effectiveHtml, rxStyle.multilingual, opts.language ?? rxStyle.multilingual.default_language),
    filename: buildDocumentFilename({
      documentType: 'Prescription',
      patientName,
      reference: row.prescription_number || String(row.id).slice(0, 8),
    }),
    patientName,
    patientPhone: patientRow.phone ?? null,
    missingBranding,
    stationery: {
      enabled: isPreprinted,
      topMm: (m && m.top) || 45,
    },
  };
}

/** Open the print dialog with the formatted prescription. */
export async function printPrescriptionDocument(prescriptionId: string, language?: string): Promise<PrescriptionDocument> {
  const doc = await buildPrescriptionDocument(prescriptionId, language !== undefined ? { language } : undefined);
  const { printHtmlDocument } = await import('@/utils/printHtmlDocument');
  const { data: rx, error } = await supabase.from('prescriptions').select('clinic_id').eq('id', prescriptionId).maybeSingle();
  if (error) throw error;
  const { loadPreprintedSetting } = await import('@/lib/print/preprintedStationery');
  const stationery = await loadPreprintedSetting(rx?.clinic_id);
  const effectiveStationery = doc.stationery?.enabled ? doc.stationery : (stationery?.enabled ? stationery : (doc.stationery ?? stationery));
  
  let watermarkOptions: any = undefined;
  try {
    const { fetchClinicWatermarkSettings } = await import('@/hooks/useClinicWatermarkSettings');
    const wmRes = await fetchClinicWatermarkSettings(rx?.clinic_id);
    watermarkOptions = {
      settings: wmRes.settings,
      scope: 'prescriptions',
      logoUrl: wmRes.clinicLogoUrl,
      clinicName: wmRes.clinicName,
    };
  } catch (e) {
    console.warn('Prescription print watermark lookup skipped:', e);
  }

  const opened = printHtmlDocument(doc.html, doc.filename, effectiveStationery, watermarkOptions);
  if (!opened) throw new Error('Please allow pop-ups so the prescription can be printed');
  return doc;
}

async function renderPdf(doc: PrescriptionDocument): Promise<Blob> {
  const [{ renderPrintHtml }, { generatePdfBlob }] = await Promise.all([
    import('@/utils/renderPrintElement'),
    import('@/utils/pdfGenerator'),
  ]);
  const rendered = await renderPrintHtml(doc.html);
  try {
    const hasLetterheadPage =
      rendered.container.querySelector('.rx-letterhead-page') !== null ||
      rendered.container.classList.contains('rx-letterhead-page');
    const margins: [number, number, number, number] | undefined = hasLetterheadPage
      ? [0, 0, 0, 0]
      : undefined;
    const blob = await generatePdfBlob(rendered.container, doc.filename, margins);
    if (!blob) throw new Error('Could not generate the prescription PDF');
    return blob;
  } finally {
    rendered.cleanup();
  }
}

/** Download the formatted prescription as a PDF. */
export async function downloadPrescriptionDocument(prescriptionId: string): Promise<PrescriptionDocument> {
  const doc = await buildPrescriptionDocument(prescriptionId);
  const blob = await renderPdf(doc);
  const { savePdfBlob } = await import('@/lib/reports/savePdfFile');
  const result = await savePdfBlob(blob, doc.filename);
  if (result.ok === false) throw new Error(result.error);
  return doc;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the generated PDF'));
    reader.onload = () => {
      const result = String(reader.result || '');
      resolve(result.includes(',') ? result.split(',')[1] : result);
    };
    reader.readAsDataURL(blob);
  });
}

/** Send the formatted prescription PDF to the patient on WhatsApp. */
export async function whatsappPrescriptionDocument(prescriptionId: string): Promise<PrescriptionDocument> {
  const doc = await buildPrescriptionDocument(prescriptionId);
  const blob = await renderPdf(doc);
  const pdfBase64 = await blobToBase64(blob);

  const { data, error } = await supabase.functions.invoke('generate-prescription-pdf', {
    body: {
      prescriptionId,
      sendWhatsApp: true,
      pdfBase64,
      pdfFileName: doc.filename,
    },
  });
  if (error) throw error;
  if ((data as any)?.error) throw new Error(String((data as any).error));
  return doc;
}
