/**
 * Shared access to the clinic's ACTIVE letterhead artwork and its saved A4
 * print margins, so the live preview, the print window and the PDF download all
 * render prescriptions on the same stationery.
 */
import { supabase } from '@/integrations/supabase/client';
import { normalizeStorageUrl } from '@/lib/env/storageUrl';
import { loadPreprintedSetting } from '@/lib/print/preprintedStationery';


export interface LetterheadMarginsMm {
  top: number;
  bottom: number;
  left: number;
  right: number;
  /** Shift the artwork down (+) or up (-) in mm, to line up with pre-printed stock. */
  offset_y_mm?: number;
  /** Artwork opacity 0.1–1. */
  opacity?: number;
  /** Which documents use the letterhead. */
  applies_to?: 'both' | 'prescriptions' | 'invoices';
  /** Show or suppress digital header block */
  show_header?: boolean;
  /** Show or suppress digital footer / signature block */
  show_footer?: boolean;
  /** Whether the clinic prints onto paper with pre-printed letterhead artwork */
  preprinted_stationery?: boolean;
  /** Prescription print style (doctor name/signature, instructions, font, body diagrams). */
  rx_style?: Partial<import('@/lib/prescriptions/rxPrintStyle').RxPrintStyle>;
}

export const DEFAULT_MARGINS_MM: LetterheadMarginsMm = {
  top: 40,
  bottom: 30,
  left: 15,
  right: 15,
};

export interface ActiveLetterhead {
  /** Signed URL of the artwork (image letterheads only — PDFs cannot be a background). */
  url: string | null;
  margins: LetterheadMarginsMm;
  fileName: string | null;
}

const CLINIC_TEMPLATE_BUCKET = 'clinic-templates';

const isImage = (name: string, type?: string | null) =>
  /\.(png|jpe?g|webp|gif|svg)$/i.test(name) || !!type?.startsWith('image/');

/** Resolve the clinic of the signed-in professional (doctor first, then admin). */
export const resolveCurrentClinicId = async (): Promise<string | null> => {
  const { data: auth } = await supabase.auth.getUser();
  const userId = auth?.user?.id;
  if (!userId) return null;

  const { data: doctor } = await supabase
    .from('doctor_profiles')
    .select('clinic_id')
    .eq('user_id', userId)
    .maybeSingle();
  if ((doctor as any)?.clinic_id) return (doctor as any).clinic_id as string;

  const { data: admin } = await supabase
    .from('clinic_admins')
    .select('clinic_id')
    .eq('user_id', userId)
    .maybeSingle();
  return ((admin as any)?.clinic_id as string) ?? null;
};

/** Active letterhead (or prescription format fallback) for a clinic, with branch fallback support. */
export const fetchActiveLetterhead = async (
  clinicId?: string | null,
  branchId?: string | null,
): Promise<ActiveLetterhead> => {
  const empty: ActiveLetterhead = { url: null, margins: DEFAULT_MARGINS_MM, fileName: null };
  if (!clinicId) return empty;
  void loadPreprintedSetting(clinicId).catch(() => {});

  const { data, error } = await (supabase.from('clinic_document_templates' as any) as any)
    .select('file_path, file_name, file_type, print_margins, category, created_at, branch_id')
    .eq('clinic_id', clinicId)
    .eq('is_active', true)
    .in('category', ['letterhead', 'prescription_format'])
    .order('created_at', { ascending: false });

  if (error) {
    console.warn('Could not load the active letterhead', error);
    return empty;
  }

  const rows = (data ?? []) as any[];

  // Select the appropriate letterhead considering branch assignment:
  let candidateRows = rows;
  if (branchId && branchId !== 'all') {
    const branchSpecific = rows.filter((r) => r.branch_id === branchId);
    if (branchSpecific.length > 0) {
      candidateRows = branchSpecific;
    } else {
      const globalRows = rows.filter((r) => !r.branch_id);
      candidateRows = globalRows;
    }
  } else {
    const globalRows = rows.filter((r) => !r.branch_id);
    candidateRows = globalRows;
  }

  const row =
    candidateRows.find((r) => r.category === 'letterhead' && isImage(r.file_name, r.file_type)) ??
    candidateRows.find((r) => isImage(r.file_name, r.file_type)) ??
    candidateRows[0];
  if (!row) return empty;

  const margins: LetterheadMarginsMm = {
    ...DEFAULT_MARGINS_MM,
    ...((row.print_margins as LetterheadMarginsMm | null) ?? {}),
  };

  // Client callers render prescriptions; skip artwork reserved for bills.
  if (!isImage(row.file_name, row.file_type) || margins.applies_to === 'invoices') {
    return { url: null, margins, fileName: row.file_name ?? null };
  }

  const { data: signed } = await supabase.storage
    .from(CLINIC_TEMPLATE_BUCKET)
    .createSignedUrl(row.file_path, 3600);

  return { url: signed?.signedUrl ?? null, margins, fileName: row.file_name ?? null };
};

/**
 * Wrap prescription/document HTML in an A4 page that carries the letterhead
 * artwork as a printed background, with the content inset by the saved margins.
 */
export const wrapHtmlWithLetterhead = (html: string, letterhead: ActiveLetterhead): string => {
  const { url, margins } = letterhead;
  const shift = Number(margins.offset_y_mm || 0);
  const opacity = Math.min(1, Math.max(0.1, Number(margins.opacity ?? 1)));
  // A real <img> layer (not a CSS background) so opacity and shift apply
  // identically on screen, in print and in html2canvas PDFs.
  const art = url
    ? `<img class="lh-art" src="${url}" alt="" crossorigin="anonymous" style="position:absolute;left:0;top:${shift}mm;width:210mm;height:297mm;opacity:${opacity};z-index:0;pointer-events:none;" />`
    : '';

  return `<div class="rx-letterhead-page" style="position:relative;overflow:hidden;width:210mm;min-height:297mm;box-sizing:border-box;padding:${margins.top}mm ${margins.right}mm ${margins.bottom}mm ${margins.left}mm;-webkit-print-color-adjust:exact;print-color-adjust:exact;">${art}<div style="position:relative;z-index:1;">${html}</div></div>`;
};

export interface ClinicHeaderBranding {
  name: string;
  logoUrl: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  headerHtml?: string | null;
  footerHtml?: string | null;
}

/** Clinic logo + name + contact line, used when no letterhead artwork is uploaded. */
export const fetchClinicHeaderBranding = async (
  clinicId?: string | null,
): Promise<ClinicHeaderBranding | null> => {
  if (!clinicId) return null;
  void loadPreprintedSetting(clinicId).catch(() => {});
  const { data } = await supabase
    .from('clinics')
    .select('clinic_name, clinic_logo_url, address, phone, email, prescription_header_html, prescription_footer_html')
    .eq('id', clinicId)
    .maybeSingle();
  const row = data as any;
  if (!row) return null;
  return {
    name: row.clinic_name || 'Clinic',
    logoUrl: normalizeStorageUrl(row.clinic_logo_url) || null,
    address: row.address || null,
    phone: row.phone || null,
    email: row.email || null,
    headerHtml: row.prescription_header_html || null,
    footerHtml: row.prescription_footer_html || null,
  };
};

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string,
  );

/** Render the clinic's branding (logo, name, contact) as a printable header block. */
export const buildClinicHeaderHtml = (branding: ClinicHeaderBranding): string => {
  const logo = branding.logoUrl
    ? `<img src="${escapeHtml(branding.logoUrl)}" alt="" style="max-height:56px;max-width:160px;object-fit:contain;" />`
    : '';
  const contact = [branding.phone, branding.email].filter(Boolean).map((v) => escapeHtml(String(v))).join(' &middot; ');
  const address = branding.address ? `<div style="font-size:11px;color:#555;">${escapeHtml(branding.address)}</div>` : '';
  return `<div class="clinic-print-header" style="display:flex;align-items:flex-start;gap:14px;border-bottom:1px solid #e5e5e5;padding-bottom:10px;margin-bottom:14px;">
    ${logo}
    <div style="min-width:0;">
      <div style="font-size:16px;font-weight:600;color:#171717;">${escapeHtml(branding.name)}</div>
      ${address}
      ${contact ? `<div style="font-size:11px;color:#555;">${contact}</div>` : ''}
    </div>
  </div>`;
};
