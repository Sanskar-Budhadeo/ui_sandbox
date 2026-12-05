/**
 * Clinic-wide prescription print style: doctor name/signature toggles, extra
 * printed instructions, font + text colour, and body diagrams placed anywhere
 * on the A4 page. Stored inside the active letterhead's print_margins.rx_style
 * so preview, test print, print window and PDF all read one source.
 */
import { VIEW_AREAS, VIEW_BOX, type BodyView } from '@/components/doctor/HumanBodyFigure';
import type { LabDisplay } from './labPresentation';
import { resolveRxMultilingual, DEFAULT_RX_MULTILINGUAL, type RxMultilingual } from './rxMultilingual';

export interface RxBodyDiagram {
  id: string;
  view: BodyView;
  /** Left / top position as % of the A4 page (0–100). */
  x: number;
  y: number;
  /** Printed width in mm. */
  widthMm: number;
}

export interface RxPrintStyle {
  multilingual: RxMultilingual;
  lab_display: LabDisplay;
  show_doctor_name: boolean;
  show_doctor_credentials: boolean;
  show_signature: boolean;
  instructions: string;
  font_family: string;
  text_color: string;
  body_diagrams: RxBodyDiagram[];
}

export const RX_FONTS = [
  { value: 'Inter, system-ui, sans-serif', label: 'Inter (default)' },
  { value: 'Arial, Helvetica, sans-serif', label: 'Arial' },
  { value: '"Times New Roman", Times, serif', label: 'Times New Roman' },
  { value: 'Georgia, serif', label: 'Georgia' },
  { value: 'Verdana, Geneva, sans-serif', label: 'Verdana' },
  { value: '"Courier New", monospace', label: 'Courier New' },
];

export const DEFAULT_RX_STYLE: RxPrintStyle = {
  multilingual: DEFAULT_RX_MULTILINGUAL,
  lab_display: 'table',
  show_doctor_name: true,
  show_doctor_credentials: true,
  show_signature: true,
  instructions: '',
  font_family: RX_FONTS[0].value,
  text_color: '#171717',
  body_diagrams: [],
};

export const resolveRxStyle = (raw?: Partial<RxPrintStyle> | null): RxPrintStyle => ({
  ...DEFAULT_RX_STYLE,
  ...(raw || {}),
  multilingual: resolveRxMultilingual(raw?.multilingual),
  lab_display: raw?.lab_display === 'inline' ? 'inline' : 'table',
  show_doctor_credentials: raw?.show_doctor_credentials ?? true,
  body_diagrams: Array.isArray(raw?.body_diagrams) ? raw.body_diagrams : [],
});

export const BODY_VIEW_LABELS: Record<BodyView, string> = {
  face: 'Face',
  front: 'Full body – front',
  back: 'Full body – back',
};

const FACE_OUTLINE =
  'M44 100 Q44 36 100 36 Q156 36 156 100 Q156 170 128 196 Q112 210 100 210 Q88 210 72 196 Q44 170 44 100Z';

const esc = (v: string) =>
  v.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);

/** Plain line-art SVG of a body view, safe for print and PDF capture. */
export const bodyDiagramSvg = (view: BodyView): string => {
  const shapes = VIEW_AREAS[view]
    .map((a) => {
      const s = a.shape;
      const st = 'fill="none" stroke="#555" stroke-width="0.7"';
      if (s.kind === 'ellipse') return `<ellipse cx="${s.cx}" cy="${s.cy}" rx="${s.rx}" ry="${s.ry}" ${st}/>`;
      if (s.kind === 'rect') return `<rect x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}" rx="${s.r ?? 0}" ${st}/>`;
      return `<path d="${s.d}" ${st}/>`;
    })
    .join('');
  const outline = view === 'face' ? `<path d="${FACE_OUTLINE}" fill="none" stroke="#555" stroke-width="0.9"/>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${VIEW_BOX[view]}" style="width:100%;height:auto;display:block;">${outline}${shapes}</svg>`;
};

/** Absolutely positioned diagrams; the container must be the A4 page (210×297mm, position:relative). */
export const buildBodyDiagramsHtml = (style?: RxPrintStyle | null): string =>
  (style?.body_diagrams ?? [])
    .map(
      (d) => `<div data-rx-body-diagram style="position:absolute;left:${(d.x / 100) * 210}mm;top:${(d.y / 100) * 297}mm;width:${d.widthMm}mm;z-index:2;">
  ${bodyDiagramSvg(d.view)}
  <div style="text-align:center;font-size:9px;color:#666;">${esc(BODY_VIEW_LABELS[d.view] || '')}</div>
</div>`,
    )
    .join('');

export const buildInstructionsHtml = (style?: RxPrintStyle | null): string =>
  style?.instructions?.trim()
    ? `<div data-rx-instructions style="margin-top:12px;font-size:11px;border-top:1px dashed #ccc;padding-top:6px;"><strong>Instructions</strong><div style="white-space:pre-wrap;margin-top:2px;">${esc(style.instructions.trim())}</div></div>`
    : '';

