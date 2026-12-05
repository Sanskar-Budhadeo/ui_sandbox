import type jsPDFType from 'jspdf';
import { getBilingual, INDIC_RE, key as bkey, registerScriptFont, SCRIPT_FONT, type BilingualContext } from './bilingual';

/**
 * Native A4 PDF document engine for Medikno analysis reports.
 *
 * Everything is drawn with real jsPDF primitives — text stays selectable and
 * searchable, rules/bars/chips are vectors, and only true photographs are
 * embedded as raster images. This replaces the previous html2canvas screenshot
 * pipeline which produced blurry, image-only PDFs.
 */

export interface DocumentMeta {
  /** Main document title, e.g. "Skin Analysis · Patient Copy". */
  title: string;
  clinicName?: string;
  clinicLogoUrl?: string | null;
  mediknoLogoUrl?: string | null;
  clinicAddress?: string | null;
  clinicPhone?: string | null;
  clinicEmail?: string | null;
  patientName?: string;
  reportDate?: string;
  /** Identification fields printed under the header rule on page 1. */
  patientId?: string | null;
  reportId?: string | null;
  bodyArea?: string | null;
  doctorName?: string | null;
  verificationStatus?: string | null;
  verifiedAt?: string | null;
  /** Small line under the footer rule on every page. */
  footerNote?: string;
}

export interface LoadedImage {
  dataUrl: string;
  format: 'PNG' | 'JPEG';
  width: number;
  height: number;
}

const A4 = { width: 210, height: 297 };
const MARGIN = 14;
const FOOTER_RESERVE = 16;

export const COLORS = {
  ink: [15, 23, 42] as [number, number, number],
  body: [30, 41, 59] as [number, number, number],
  muted: [100, 116, 139] as [number, number, number],
  faint: [148, 163, 184] as [number, number, number],
  rule: [226, 232, 240] as [number, number, number],
  surface: [248, 250, 252] as [number, number, number],
  emerald: [16, 185, 129] as [number, number, number],
  amber: [245, 158, 11] as [number, number, number],
  red: [220, 38, 38] as [number, number, number],
  blue: [59, 130, 246] as [number, number, number],
};

export const toneForUrgency = (value?: string) => {
  const k = String(value || '').toLowerCase();
  if (k.includes('immediate') || k.includes('emergen')) {
    return { label: 'Immediate', fill: [254, 242, 242], border: COLORS.red, text: [153, 27, 27] as [number, number, number] };
  }
  if (k.includes('urgent') || k.includes('high')) {
    return { label: 'Urgent', fill: [255, 247, 237], border: COLORS.amber, text: [154, 52, 18] as [number, number, number] };
  }
  return { label: 'Routine', fill: [240, 253, 244], border: COLORS.emerald, text: [22, 101, 52] as [number, number, number] };
};

export const scoreColor = (value: number, max = 100): [number, number, number] => {
  const pct = max ? (value / max) * 100 : 0;
  if (pct >= 75) return COLORS.emerald;
  if (pct >= 50) return [132, 204, 22];
  if (pct >= 30) return COLORS.amber;
  return COLORS.red;
};

/** Strip characters the standard PDF fonts cannot encode. */
export const sanitize = (value: unknown): string => {
  if (value === null || value === undefined) return '';
  const raw =
    typeof value === 'string'
      ? value
      : typeof value === 'number' || typeof value === 'boolean'
      ? String(value)
      : Array.isArray(value)
      ? value.map((v) => sanitize(v)).filter(Boolean).join(', ')
      : (() => {
          try {
            return Object.entries(value as Record<string, unknown>)
              .filter(([, v]) => v !== null && v !== undefined && v !== '')
              .map(([k, v]) => `${k.replace(/_/g, ' ')}: ${sanitize(v)}`)
              .join('; ');
          } catch {
            return '';
          }
        })();

  let text = raw;
  const bi = getBilingual();
  if (bi && INDIC_RE.test(text)) {
    const k = bkey(text.replace(/[*_`#>]+/g, ''));
    if (bi.phase === 'probe') bi.nativeStrings.add(k);
    else text = bi.toEn.get(k) ?? text;
  }

  return text
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/[*_`#>]+/g, '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u00b7/g, '-')
    .replace(/\u2022/g, '-')
    .replace(/[^\x20-\x7E]/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
};

/** Capitalise the first letter of each word (for AI-provided snake_case keys). */
export const titleCase = (value: unknown): string =>
  sanitize(value).replace(/\b([a-z])/g, (m) => m.toUpperCase());

export const formatReportDate = (value?: string): string => {
  const d = value ? new Date(value) : new Date();
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

/** Fetch a remote/data image and convert it to a jsPDF-safe data URL. */
export const loadImage = async (url?: string | null): Promise<LoadedImage | null> => {
  if (!url || url === 'undefined' || url === 'null') return null;
  const bi = getBilingual();
  if (bi) {
    if (!bi.images.has(url)) bi.images.set(url, loadImageRaw(url));
    return bi.images.get(url) as Promise<LoadedImage | null>;
  }
  return loadImageRaw(url);
};

const loadImageRaw = async (url: string): Promise<LoadedImage | null> => {
  try {
    let dataUrl: string;
    if (url.startsWith('data:')) {
      dataUrl = url;
    } else {
      const res = await fetch(url, { mode: 'cors' });
      if (!res.ok) return null;
      const blob = await res.blob();
      dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
    }

    const format: 'PNG' | 'JPEG' = /image\/(jpe?g)/i.test(dataUrl) ? 'JPEG' : 'PNG';
    const dims = await new Promise<{ width: number; height: number }>((resolve) => {
      const img = new Image();
      img.onload = () => resolve({ width: img.naturalWidth || 1, height: img.naturalHeight || 1 });
      img.onerror = () => resolve({ width: 1, height: 1 });
      img.src = dataUrl;
    });

    return { dataUrl, format, ...dims };
  } catch {
    return null;
  }
};

const DEFAULT_FOOTER = 'Digitally generated · Powered by Medikno. AI decision support; clinical correlation required.';

export class ReportDocument {
  readonly doc: jsPDFType;
  readonly pageWidth = A4.width;
  readonly pageHeight = A4.height;
  readonly margin = MARGIN;
  readonly contentWidth = A4.width - MARGIN * 2;

  private y = MARGIN;
  meta: DocumentMeta;
  private clinicLogo: LoadedImage | null = null;
  private mediknoLogo: LoadedImage | null = null;

  private constructor(doc: jsPDFType, meta: DocumentMeta) {
    this.doc = doc;
    this.meta = meta;
  }

  static async create(meta: DocumentMeta): Promise<ReportDocument> {
    const bi = getBilingual();
    if (bi?.phase === 'target' && bi.instance) {
      const inst = bi.instance as ReportDocument;
      if (!bi.fontReady) {
        await registerScriptFont(inst.doc, bi.lang);
        bi.fontReady = true;
      }
      inst.doc.addPage();
      bi.firstTargetPage = (inst.doc as any).getNumberOfPages();
      const versionTitle = `${meta.title} - ${bi.langName} version`;
      const baseKey = bkey(sanitize(meta.title).toUpperCase());
      const base = bi.toTarget.get(baseKey) ?? sanitize(meta.title).toUpperCase();
      bi.toTarget.set(bkey(sanitize(versionTitle).toUpperCase()), `${base} - ${bi.nativeName} / ${bi.langName}`);
      inst.meta = { ...meta, title: versionTitle };
      inst.drawHeader(true);
      return inst;
    }
    const { default: jsPDF } = await import('jspdf');
    const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true });
    doc.setFont('helvetica', 'normal');
    const instance = new ReportDocument(doc, meta);
    const [clinic, medikno] = await Promise.all([
      loadImage(meta.clinicLogoUrl),
      loadImage(meta.mediknoLogoUrl),
    ]);
    instance.clinicLogo = clinic;
    instance.mediknoLogo = medikno;
    if (bi?.phase === 'en') {
      bi.instance = instance;
      instrumentForBilingual(doc, bi);
    }
    instance.drawHeader(true);
    return instance;
  }

  // ---------------------------------------------------------------- internals

  private setText(color: [number, number, number], size: number, style: 'normal' | 'bold' | 'italic' = 'normal') {
    this.doc.setTextColor(color[0], color[1], color[2]);
    this.doc.setFontSize(size);
    this.doc.setFont('helvetica', style);
  }

  drawHeader(first: boolean) {
    const { doc } = this;
    let top = MARGIN;
    const logoH = first ? 11 : 8;

    if (this.clinicLogo) {
      const w = Math.min(38, (this.clinicLogo.width / this.clinicLogo.height) * logoH);
      doc.addImage(this.clinicLogo.dataUrl, this.clinicLogo.format, MARGIN, top, w, logoH);
    }
    if (this.mediknoLogo) {
      const w = Math.min(30, (this.mediknoLogo.width / this.mediknoLogo.height) * logoH);
      doc.addImage(
        this.mediknoLogo.dataUrl,
        this.mediknoLogo.format,
        this.pageWidth - MARGIN - w,
        top,
        w,
        logoH,
      );
    }

    top += logoH + (first ? 4 : 2.5);

    if (this.meta.clinicName) {
      this.setText(COLORS.ink, first ? 12 : 9, 'bold');
      doc.text(sanitize(this.meta.clinicName), this.pageWidth / 2, top, { align: 'center' });
      top += first ? 5.5 : 4;
    }

    this.setText(COLORS.ink, first ? 14 : 10, 'bold');
    doc.text(sanitize(this.meta.title).toUpperCase(), this.pageWidth / 2, top, { align: 'center' });
    top += first ? 5 : 3.5;

    const contactBits = [this.meta.clinicAddress, this.meta.clinicPhone, this.meta.clinicEmail]
      .map((v) => sanitize(v || ''))
      .filter(Boolean);
    if (first && contactBits.length) {
      this.setText(COLORS.muted, 8, 'normal');
      const contactLines = doc.splitTextToSize(
        contactBits.join('  ·  '),
        this.contentWidth,
      ) as string[];
      contactLines.slice(0, 2).forEach((line, i) => {
        doc.text(line, this.pageWidth / 2, top + i * 3.4, { align: 'center' });
      });
      top += Math.min(contactLines.length, 2) * 3.4 + 1;
    }

    this.setText(COLORS.muted, 8.5, 'normal');
    const patient = `Patient: ${sanitize(this.meta.patientName) || 'N/A'}`;
    const date = `Date: ${formatReportDate(this.meta.reportDate)}`;
    doc.text(patient, MARGIN, top);
    doc.text(date, this.pageWidth - MARGIN, top, { align: 'right' });
    top += 2;

    doc.setDrawColor(COLORS.ink[0], COLORS.ink[1], COLORS.ink[2]);
    doc.setLineWidth(0.4);
    doc.line(MARGIN, top, this.pageWidth - MARGIN, top);
    doc.setLineWidth(0.2);

    this.y = top + (first ? 4 : 5);
    if (first) this.drawIdentification();
  }

  /**
   * Report/patient identification strip — printed once, directly under the
   * header rule, so every printed copy is traceable.
   */
  private drawIdentification() {
    const m = this.meta;
    const rows: Array<[string, string]> = [];
    if (m.patientId) rows.push(['Patient ID', sanitize(m.patientId)]);
    if (m.reportId) rows.push(['Report ID', sanitize(m.reportId)]);
    if (m.bodyArea) rows.push(['Body area', sanitize(m.bodyArea)]);
    if (m.doctorName) rows.push(['Reviewed by', sanitize(m.doctorName)]);
    if (m.verificationStatus) {
      const when = m.verifiedAt ? ` (${formatReportDate(m.verifiedAt)})` : '';
      rows.push(['Verification', `${sanitize(m.verificationStatus)}${when}`]);
    }
    if (!rows.length) return;

    const colW = this.contentWidth / 2;
    const lineH = 4;
    const lines = Math.ceil(rows.length / 2);
    this.y += 2;
    rows.forEach(([label, value], i) => {
      const x = MARGIN + (i % 2) * colW;
      const y = this.y + Math.floor(i / 2) * lineH;
      this.setText(COLORS.faint, 7.5, 'bold');
      this.doc.text(`${label.toUpperCase()}:`, x, y);
      const labelW = this.doc.getTextWidth(`${label.toUpperCase()}: `);
      this.setText(COLORS.body, 7.5, 'normal');
      const valueLines = this.doc.splitTextToSize(value, colW - labelW - 4) as string[];
      this.doc.text(valueLines[0] || '', x + labelW, y);
    });
    this.y += lines * lineH + 2;
  }

  /** Report-specific disclaimer, printed once per page in the footer. */
  setFooterNote(note: string) {
    this.meta.footerNote = note;
  }

  get cursor() {
    return this.y;
  }

  get limit() {
    return this.pageHeight - FOOTER_RESERVE;
  }

  addPage() {
    this.doc.addPage();
    this.drawHeader(false);
  }

  /** Ensure `height` mm fits on the current page, otherwise break. */
  ensure(height: number) {
    if (this.y + height > this.limit) this.addPage();
  }

  space(mm = 3) {
    this.y += mm;
  }

  // ------------------------------------------------------------------ content

  sectionTitle(text: string) {
    const label = sanitize(text).toUpperCase();
    if (!label) return;
    this.y += 2;
    this.ensure(10);
    this.setText(COLORS.muted, 8, 'bold');
    this.doc.text(label, MARGIN, this.y);
    this.y += 1.6;
    this.doc.setDrawColor(COLORS.rule[0], COLORS.rule[1], COLORS.rule[2]);
    this.doc.line(MARGIN, this.y, this.pageWidth - MARGIN, this.y);
    this.y += 4;
  }

  paragraph(
    text: unknown,
    opts: { size?: number; color?: [number, number, number]; style?: 'normal' | 'bold' | 'italic'; indent?: number } = {},
  ) {
    const value = sanitize(text);
    if (!value) return;
    const size = opts.size ?? 9.5;
    const lineHeight = size * 0.52;
    const indent = opts.indent ?? 0;
    this.setText(opts.color ?? COLORS.body, size, opts.style ?? 'normal');
    const lines = this.doc.splitTextToSize(value, this.contentWidth - indent) as string[];
    lines.forEach((line) => {
      this.ensure(lineHeight + 1);
      this.setText(opts.color ?? COLORS.body, size, opts.style ?? 'normal');
      this.doc.text(line, MARGIN + indent, this.y);
      this.y += lineHeight;
    });
    this.y += 1.5;
  }

  bullets(items: unknown[], opts: { ordered?: boolean; size?: number; max?: number } = {}) {
    const list = (items || [])
      .map((i) => sanitize(i))
      .filter(Boolean)
      .slice(0, opts.max ?? 12);
    if (!list.length) return;
    const size = opts.size ?? 9.5;
    const lineHeight = size * 0.52;

    list.forEach((item, index) => {
      const marker = opts.ordered ? `${index + 1}.` : '-';
      const lines = this.doc.splitTextToSize(item, this.contentWidth - 6) as string[];
      this.ensure(lines.length * lineHeight + 1.5);
      lines.forEach((line, li) => {
        if (this.y + lineHeight > this.limit) this.addPage();
        this.setText(COLORS.body, size, 'normal');
        if (li === 0) {
          this.setText(COLORS.muted, size, 'bold');
          this.doc.text(marker, MARGIN, this.y);
          this.setText(COLORS.body, size, 'normal');
        }
        this.doc.text(line, MARGIN + 6, this.y);
        this.y += lineHeight;
      });
      this.y += 0.8;
    });
    this.y += 1.5;
  }

  /** Bordered label/value cards laid out in a grid. */
  cards(pairs: Array<[string, unknown]>, cols = 3) {
    const entries = pairs
      .map(([label, value]) => [sanitize(label), sanitize(value)] as [string, string])
      .filter(([, value]) => !!value);
    if (!entries.length) return;

    const gap = 3;
    const cardW = (this.contentWidth - gap * (cols - 1)) / cols;

    for (let i = 0; i < entries.length; i += cols) {
      const row = entries.slice(i, i + cols);
      const heights = row.map(([, value]) => {
        this.setText(COLORS.ink, 9, 'bold');
        const lines = this.doc.splitTextToSize(value, cardW - 4) as string[];
        return 6 + lines.length * 4;
      });
      const rowH = Math.max(...heights);
      this.ensure(rowH + gap);

      row.forEach(([label, value], ci) => {
        const x = MARGIN + ci * (cardW + gap);
        this.doc.setDrawColor(COLORS.rule[0], COLORS.rule[1], COLORS.rule[2]);
        this.doc.setFillColor(255, 255, 255);
        this.doc.roundedRect(x, this.y, cardW, rowH, 1.5, 1.5, 'FD');

        this.setText(COLORS.faint, 6.8, 'bold');
        this.doc.text(label.toUpperCase(), x + 2, this.y + 3.6);

        this.setText(COLORS.ink, 9, 'bold');
        const lines = this.doc.splitTextToSize(value, cardW - 4) as string[];
        lines.forEach((line, li) => {
          this.doc.text(line, x + 2, this.y + 7.6 + li * 4);
        });
      });

      this.y += rowH + gap;
    }
    this.y += 1;
  }

  /** Horizontal score bar with label and numeric readout. */
  scoreBar(label: string, value: number, opts: { max?: number; suffix?: string; note?: unknown; lowerIsBetter?: boolean } = {}) {
    const max = opts.max ?? 100;
    const safe = Math.max(0, Math.min(max, Number(value) || 0));
    const note = sanitize(opts.note);
    this.ensure(note ? 12 : 8);

    this.setText(COLORS.body, 9, 'bold');
    this.doc.text(sanitize(label), MARGIN, this.y);
    const readout = `${Number.isInteger(safe) ? safe : safe.toFixed(1)}${opts.suffix ?? `/${max}`}`;
    this.setText(COLORS.ink, 9, 'bold');
    this.doc.text(readout, this.pageWidth - MARGIN, this.y, { align: 'right' });
    this.y += 1.8;

    const barW = this.contentWidth;
    this.doc.setFillColor(COLORS.rule[0], COLORS.rule[1], COLORS.rule[2]);
    this.doc.roundedRect(MARGIN, this.y, barW, 2.2, 1.1, 1.1, 'F');
    const fill = scoreColor(opts.lowerIsBetter ? max - safe : safe, max);
    const filledW = Math.max(1, (safe / max) * barW);
    this.doc.setFillColor(fill[0], fill[1], fill[2]);
    this.doc.roundedRect(MARGIN, this.y, filledW, 2.2, 1.1, 1.1, 'F');
    this.y += 5;

    if (note) {
      this.setText(COLORS.muted, 8, 'normal');
      const lines = this.doc.splitTextToSize(note, this.contentWidth) as string[];
      lines.slice(0, 3).forEach((line) => {
        this.doc.text(line, MARGIN, this.y);
        this.y += 3.6;
      });
      this.y += 0.5;
    }
    this.y += 1;
  }

  /** Headline card: optional photo, eyebrow, title, status chip and confidence. */
  banner(opts: {
    eyebrow?: string;
    title: string;
    chip?: { label: string; fill: number[]; border: number[]; text: [number, number, number] };
    confidence?: number | null;
    image?: LoadedImage | null;
  }) {
    const image = opts.image || null;
    const imgSize = image ? 26 : 0;
    const chip = opts.chip;
    const rightW = chip || opts.confidence != null ? 30 : 0;
    const textX = MARGIN + 3 + (image ? imgSize + 4 : 0);
    const textW = this.contentWidth - 6 - (image ? imgSize + 4 : 0) - rightW;

    this.setText(COLORS.ink, 14, 'bold');
    const titleLines = this.doc.splitTextToSize(sanitize(opts.title) || 'Analysis complete', textW) as string[];
    const boxH = Math.max(image ? imgSize + 6 : 0, 10 + titleLines.length * 6);

    this.ensure(boxH + 4);

    this.doc.setFillColor(COLORS.surface[0], COLORS.surface[1], COLORS.surface[2]);
    this.doc.setDrawColor(COLORS.rule[0], COLORS.rule[1], COLORS.rule[2]);
    this.doc.roundedRect(MARGIN, this.y, this.contentWidth, boxH, 2, 2, 'FD');

    if (image) {
      this.doc.setFillColor(255, 255, 255);
      this.doc.roundedRect(MARGIN + 3, this.y + 3, imgSize, imgSize, 1.5, 1.5, 'F');
      this.doc.addImage(image.dataUrl, image.format, MARGIN + 3, this.y + 3, imgSize, imgSize);
      this.doc.setDrawColor(COLORS.rule[0], COLORS.rule[1], COLORS.rule[2]);
      this.doc.roundedRect(MARGIN + 3, this.y + 3, imgSize, imgSize, 1.5, 1.5, 'S');
    }

    let ty = this.y + 7;
    if (opts.eyebrow) {
      this.setText(COLORS.muted, 7, 'bold');
      this.doc.text(sanitize(opts.eyebrow).toUpperCase(), textX, ty);
      ty += 5;
    }
    this.setText(COLORS.ink, 14, 'bold');
    titleLines.forEach((line) => {
      this.doc.text(line, textX, ty);
      ty += 6;
    });

    const rightX = this.pageWidth - MARGIN - 3;
    let ry = this.y + 7;
    if (chip) {
      this.setText(chip.text, 7, 'bold');
      const label = sanitize(chip.label).toUpperCase();
      const w = this.doc.getTextWidth(label) + 5;
      this.doc.setFillColor(chip.fill[0], chip.fill[1], chip.fill[2]);
      this.doc.setDrawColor(chip.border[0], chip.border[1], chip.border[2]);
      this.doc.roundedRect(rightX - w, ry - 3.4, w, 5, 2.5, 2.5, 'FD');
      this.doc.text(label, rightX - w / 2, ry, { align: 'center' });
      ry += 6;
    }
    if (opts.confidence != null) {
      this.setText(COLORS.body, 8.5, 'normal');
      this.doc.text(`Confidence ${Math.round(opts.confidence)}%`, rightX, ry, { align: 'right' });
    }

    this.y += boxH + 5;
  }

  table(headers: string[], rows: unknown[][], opts: { widths?: number[]; size?: number } = {}) {
    const cleanRows = rows.map((row) => row.map((cell) => sanitize(cell) || '-'));
    if (!cleanRows.length) return;
    const size = opts.size ?? 8;
    const cols = headers.length;
    const widths =
      opts.widths && opts.widths.length === cols
        ? opts.widths.map((w) => (w / opts.widths!.reduce((a, b) => a + b, 0)) * this.contentWidth)
        : Array.from({ length: cols }, () => this.contentWidth / cols);

    const drawHeaderRow = () => {
      this.ensure(9);
      this.doc.setFillColor(241, 245, 249);
      this.doc.setDrawColor(COLORS.rule[0], COLORS.rule[1], COLORS.rule[2]);
      this.doc.rect(MARGIN, this.y, this.contentWidth, 6, 'FD');
      this.setText(COLORS.ink, size, 'bold');
      let x = MARGIN;
      headers.forEach((h, i) => {
        this.doc.text(sanitize(h), x + 1.5, this.y + 4);
        x += widths[i];
      });
      this.y += 6;
    };

    drawHeaderRow();

    cleanRows.forEach((row) => {
      this.setText(COLORS.body, size, 'normal');
      const cellLines = row.map((cell, i) => this.doc.splitTextToSize(cell, widths[i] - 3) as string[]);
      const rowH = Math.max(5, Math.max(...cellLines.map((l) => l.length)) * 3.6 + 1.8);

      if (this.y + rowH > this.limit) {
        this.addPage();
        drawHeaderRow();
      }

      this.doc.setDrawColor(COLORS.rule[0], COLORS.rule[1], COLORS.rule[2]);
      this.doc.rect(MARGIN, this.y, this.contentWidth, rowH, 'S');
      let x = MARGIN;
      cellLines.forEach((lines, i) => {
        this.setText(COLORS.body, size, i === 0 ? 'bold' : 'normal');
        lines.forEach((line, li) => {
          this.doc.text(line, x + 1.5, this.y + 3.8 + li * 3.6);
        });
        x += widths[i];
      });
      this.y += rowH;
    });

    this.y += 3;
  }

  callout(text: unknown, opts: { size?: number } = {}) {
    const value = sanitize(text);
    if (!value) return;
    const size = opts.size ?? 8;
    this.setText(COLORS.muted, size, 'normal');
    const lines = this.doc.splitTextToSize(value, this.contentWidth - 6) as string[];
    const boxH = lines.length * 3.8 + 5;
    this.ensure(boxH + 3);

    this.doc.setFillColor(COLORS.surface[0], COLORS.surface[1], COLORS.surface[2]);
    this.doc.setDrawColor(COLORS.rule[0], COLORS.rule[1], COLORS.rule[2]);
    this.doc.roundedRect(MARGIN, this.y, this.contentWidth, boxH, 1.5, 1.5, 'FD');
    this.setText(COLORS.muted, size, 'normal');
    lines.forEach((line, i) => {
      this.doc.text(line, MARGIN + 3, this.y + 4.2 + i * 3.8);
    });
    this.y += boxH + 3;
  }

  /** Draw footers with page numbers on every page. Call once, last. */
  /** Grid of square photos with a caption under each (e.g. week-wise predictions). */
  imageGrid(items: Array<{ image: LoadedImage | null; label: string }>, cols = 3) {
    const list = items.filter((i) => i.image);
    if (!list.length) return;
    const gap = 4;
    const size = (this.contentWidth - gap * (cols - 1)) / cols;
    for (let i = 0; i < list.length; i += cols) {
      this.ensure(size + 9);
      list.slice(i, i + cols).forEach((item, c) => {
        const x = MARGIN + c * (size + gap);
        const img = item.image!;
        this.doc.addImage(img.dataUrl, img.format, x, this.y, size, size);
        this.doc.setDrawColor(COLORS.rule[0], COLORS.rule[1], COLORS.rule[2]);
        this.doc.rect(x, this.y, size, size, 'S');
        this.setText(COLORS.ink, 8, 'bold');
        this.doc.text(sanitize(item.label), x + size / 2, this.y + size + 4.5, { align: 'center' });
      });
      this.y += size + 9;
    }
  }

  finalize() {
    const bi = getBilingual();
    if (bi && bi.instance === this && bi.phase === 'en') {
      // Finalized after the translated half; queue the footer for translation.
      bi.collected.add(sanitize(this.meta.footerNote || DEFAULT_FOOTER));
      return;
    }
    const total = (this.doc as any).getNumberOfPages();
    const note = sanitize(
      this.meta.footerNote || DEFAULT_FOOTER,
    );
    for (let page = 1; page <= total; page++) {
      this.doc.setPage(page);
      if (bi && bi.instance === this) bi.suspend = page < bi.firstTargetPage;
      const y = this.pageHeight - 11;
      this.doc.setDrawColor(COLORS.rule[0], COLORS.rule[1], COLORS.rule[2]);
      this.doc.line(MARGIN, y, this.pageWidth - MARGIN, y);
      this.setText(COLORS.faint, 7, 'normal');
      const lines = this.doc.splitTextToSize(note, this.contentWidth - 22) as string[];
      lines.slice(0, 2).forEach((line, i) => {
        this.doc.text(line, MARGIN, y + 3.6 + i * 3);
      });
      this.setText(COLORS.muted, 7, 'bold');
      this.doc.text(`Page ${page} of ${total}`, this.pageWidth - MARGIN, y + 3.6, { align: 'right' });
    }
    if (bi) bi.suspend = false;
  }

  blob(): Blob {
    return this.doc.output('blob') as Blob;
  }
}

/**
 * Wrap jsPDF text calls so the same builder code can draw the translated half:
 * strings are swapped for their translation and drawn in the script font.
 */
function instrumentForBilingual(doc: jsPDFType, bi: BilingualContext) {
  const d = doc as any;
  const oText = d.text.bind(d);
  const oSplit = d.splitTextToSize.bind(d);
  const oWidth = d.getTextWidth.bind(d);
  const oFont = d.setFont.bind(d);
  let family = 'helvetica';
  let style = 'normal';
  const live = () => bi.phase === 'target' && !bi.suspend;
  const tr = (s: string) => {
    if (!live() || typeof s !== 'string') return s;
    const k = bkey(s);
    const t = bi.toTarget.get(k);
    if (!t) return s;
    const lead = s.match(/^\s*/)?.[0] || '';
    const trail = s.match(/\s*$/)?.[0] || '';
    return lead + t + trail;
  };
  const pick = (s: unknown) => {
    const useScript = live() && bi.fontReady && typeof s === 'string' && /[^\x00-\x7F]/.test(s);
    oFont(useScript ? SCRIPT_FONT : family, style);
  };
  d.setFont = (f: string, st?: string) => {
    family = f;
    style = st || 'normal';
    return oFont(f, style);
  };
  const isScript = (t: unknown): t is string => live() && bi.fontReady && typeof t === 'string' && /[^\x00-\x7F]/.test(t);
  // Script fonts lack Latin glyphs, so mixed text is drawn as alternating runs.
  const runs = (t: string) => {
    const out: string[] = [];
    let cur = '';
    let script = false;
    for (const ch of t) {
      const nonAscii = /[^\x00-\x7F]/.test(ch);
      const s2 = nonAscii || (script && !/[A-Za-z0-9]/.test(ch));
      if (cur && s2 !== script) {
        out.push(cur);
        cur = '';
      }
      script = s2;
      cur += ch;
    }
    if (cur) out.push(cur);
    return out;
  };
  const scriptWidth = (r: string) => {
    oFont(SCRIPT_FONT, style);
    const w = oWidth(r);
    oFont(family, style);
    return w;
  };
  const measure = (t: string) => {
    let w = 0;
    for (const r of runs(t)) {
      if (!/[^\x00-\x7F]/.test(r)) {
        oFont(family, style);
        w += oWidth(r);
      } else {
        w += scriptWidth(r);
      }
    }
    return w;
  };
  const wrap = (t: string, maxW: number) => {
    const words = t.split(/\s+/).filter(Boolean);
    const lines: string[] = [];
    let cur = '';
    for (const word of words) {
      const next = cur ? `${cur} ${word}` : word;
      if (cur && measure(next) > maxW) {
        lines.push(cur);
        cur = word;
      } else cur = next;
    }
    if (cur) lines.push(cur);
    return lines.length ? lines : [''];
  };
  d.splitTextToSize = (s: any, w: number, o?: any) => {
    if (bi.phase === 'en' && typeof s === 'string') bi.collected.add(s);
    const t = tr(s);
    if (isScript(t)) return wrap(t, w);
    pick(t);
    const out = oSplit(t, w, o) as string[];
    if (bi.phase === 'en') out.forEach((l) => bi.produced.add(l));
    return out;
  };
  d.getTextWidth = (s: string) => {
    const t = tr(s);
    if (isScript(t)) return measure(t);
    pick(t);
    return oWidth(t);
  };
  const drawRuns = (t: string, x: number, y: number, o?: any) => {
    const align = o?.align;
    const total = measure(t);
    let cx = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
    const { align: _a, maxWidth: _m, ...rest } = o || {};
    for (const r of runs(t)) {
      const ascii = !/[^\x00-\x7F]/.test(r);
      oFont(ascii ? family : SCRIPT_FONT, style);
      oText(r, cx, y, rest);
      cx += ascii ? oWidth(r) : scriptWidth(r);
    }
    oFont(family, style);
  };
  d.text = (s: any, x: number, y: number, o?: any, ...rest: any[]) => {
    if (Array.isArray(s)) {
      const lines = s.map((l: string) => tr(l));
      if (lines.some(isScript)) {
        const lh = (d.getFontSize() * (d.getLineHeightFactor?.() ?? 1.15)) * (25.4 / 72);
        lines.forEach((l: string, i: number) => drawRuns(l, x, y + i * lh, o));
        return d;
      }
      pick(lines[0]);
      return oText(lines, x, y, o, ...rest);
    }
    if (bi.phase === 'en' && typeof s === 'string' && !bi.produced.has(s)) bi.collected.add(s);
    const t = tr(s);
    if (isScript(t)) {
      drawRuns(t, x, y, o);
      return d;
    }
    pick(t);
    return oText(t, x, y, o, ...rest);
  };
}

