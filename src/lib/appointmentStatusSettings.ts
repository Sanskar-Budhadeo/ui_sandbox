export interface CalendarStatus {
  id: string;
  status_code: string;
  status_name: string;
  description: string | null;
  color_bg: string;
  color_text: string | null;
  color_border: string | null;
  display_order: number;
  is_terminal: boolean;
  is_active: boolean;
}

export const STATUS_PALETTES = [
  { name: 'Emerald', bg: 'bg-category-skin-light', text: 'text-category-skin', border: 'border-category-skin' },
  { name: 'Sky', bg: 'bg-category-cosmetic-light', text: 'text-category-cosmetic', border: 'border-category-cosmetic' },
  { name: 'Amber', bg: 'bg-category-hair-light', text: 'text-category-hair', border: 'border-category-hair' },
  { name: 'Rose', bg: 'bg-category-medicine-light', text: 'text-category-medicine', border: 'border-category-medicine' },
  { name: 'Critical', bg: 'bg-destructive/10', text: 'text-destructive', border: 'border-destructive' },
  { name: 'Neutral', bg: 'bg-muted', text: 'text-muted-foreground', border: 'border-border' },
] as const;

type Part = 'bg' | 'text' | 'border';
const CSS_PROP: Record<Part, string> = { bg: 'background-color', text: 'color', border: 'border-color' };
const HEX_RE = /^#?([0-9a-f]{6})$/i;
const CLASS_RE = /^sc-(bg|text|border)-([0-9a-f]{6})$/;
const registered = new Set<string>();

export function normalizeHex(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  let v = value.trim();
  if (/^#?[0-9a-f]{3}$/i.test(v)) v = v.replace('#', '').split('').map(c => c + c).join('');
  const m = v.match(HEX_RE);
  return m ? `#${m[1].toLowerCase()}` : null;
}

/** Turns a custom hex colour into a runtime CSS class so every calendar view (which uses className) picks it up. */
export function hexToStatusClass(part: Part, hex: string): string {
  const h = normalizeHex(hex);
  if (!h) return '';
  const cls = `sc-${part}-${h.slice(1)}`;
  if (!registered.has(cls) && typeof document !== 'undefined') {
    registered.add(cls);
    let el = document.getElementById('status-custom-colors') as HTMLStyleElement | null;
    if (!el) { el = document.createElement('style'); el.id = 'status-custom-colors'; document.head.appendChild(el); }
    el.appendChild(document.createTextNode(`.${cls}{${CSS_PROP[part]}:${h} !important}`));
  }
  return cls;
}

export function statusClassToHex(cls: string | null | undefined): string | null {
  const m = cls?.match(CLASS_RE);
  return m ? `#${m[2]}` : null;
}

/** Wide range of ready-made colour themes (light background, dark text, strong border). */
export const HEX_PALETTES: { name: string; bg: string; text: string; border: string }[] = [
  ['Red', '#fee2e2', '#991b1b', '#ef4444'], ['Orange', '#ffedd5', '#9a3412', '#f97316'],
  ['Amber', '#fef3c7', '#92400e', '#f59e0b'], ['Yellow', '#fef9c3', '#854d0e', '#eab308'],
  ['Lime', '#ecfccb', '#3f6212', '#84cc16'], ['Green', '#dcfce7', '#166534', '#22c55e'],
  ['Emerald', '#d1fae5', '#065f46', '#10b981'], ['Teal', '#ccfbf1', '#115e59', '#14b8a6'],
  ['Cyan', '#cffafe', '#155e75', '#06b6d4'], ['Sky', '#e0f2fe', '#075985', '#0ea5e9'],
  ['Blue', '#dbeafe', '#1e40af', '#3b82f6'], ['Indigo', '#e0e7ff', '#3730a3', '#6366f1'],
  ['Violet', '#ede9fe', '#5b21b6', '#8b5cf6'], ['Purple', '#f3e8ff', '#6b21a8', '#a855f7'],
  ['Fuchsia', '#fae8ff', '#86198f', '#d946ef'], ['Pink', '#fce7f3', '#9d174d', '#ec4899'],
  ['Rose', '#ffe4e6', '#9f1239', '#f43f5e'], ['Brown', '#efe6dd', '#5c3d2e', '#a47148'],
  ['Slate', '#f1f5f9', '#1e293b', '#64748b'], ['Gray', '#f3f4f6', '#1f2937', '#6b7280'],
  ['Stone', '#f5f5f4', '#292524', '#78716c'], ['Black', '#262626', '#fafafa', '#0a0a0a'],
  ['Deep red', '#dc2626', '#ffffff', '#7f1d1d'], ['Deep green', '#059669', '#ffffff', '#064e3b'],
  ['Deep blue', '#2563eb', '#ffffff', '#1e3a8a'], ['Deep purple', '#7c3aed', '#ffffff', '#4c1d95'],
  ['Deep orange', '#ea580c', '#ffffff', '#7c2d12'], ['Deep pink', '#db2777', '#ffffff', '#831843'],
].map(([name, bg, text, border]) => ({ name, bg, text, border }));

function resolveColor(part: Part, value: unknown, fallback: string | null): string | null {
  if (typeof value !== 'string') return fallback;
  if (STATUS_PALETTES.some(p => p[part] === value)) return value;
  const hex = normalizeHex(value) ?? statusClassToHex(value);
  return hex ? hexToStatusClass(part, hex) : fallback;
}

/** Value to persist: hex for custom colours, token class for theme palettes. */
export function toStoredColor(cls: string | null): string | null {
  return statusClassToHex(cls) ?? cls;
}

export type StatusOverride = Partial<Pick<CalendarStatus, 'status_name' | 'color_bg' | 'color_text' | 'color_border' | 'display_order' | 'is_active'>>;
export type StatusOverrides = Record<string, StatusOverride>;

const DEFAULT_CODES = ['booked', 'tentative', 'confirmed', 'checked_in', 'ai_scan', 'scan_done', 'consultation_started', 'in_progress', 'pay_pending', 'amended', 'completed', 'cancelled', 'dropped', 'no_show', 'voided', 'blocked'];
const DEFAULT_PALETTES = [2, 2, 0, 0, 1, 1, 0, 2, 3, 2, 5, 5, 3, 4, 5, 5];
export const DEFAULT_CALENDAR_STATUSES: CalendarStatus[] = DEFAULT_CODES.map((code, i) => {
  const palette = STATUS_PALETTES[DEFAULT_PALETTES[i]] ?? STATUS_PALETTES[5];
  return {
    id: code, status_code: code,
    status_name: code.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()),
    description: null, color_bg: palette.bg, color_text: palette.text, color_border: palette.border,
    display_order: i, is_terminal: ['completed', 'cancelled', 'no_show', 'voided', 'dropped'].includes(code), is_active: true,
  };
});

export function readStatusOverrides(settings: unknown): StatusOverrides {
  if (!settings || typeof settings !== 'object') return {};
  const value = (settings as Record<string, unknown>).appointment_status_colors;
  return value && typeof value === 'object' && !Array.isArray(value) ? value as StatusOverrides : {};
}

export function mergeCalendarStatuses(base: CalendarStatus[], overrides: StatusOverrides): CalendarStatus[] {
  const rows = new Map(DEFAULT_CALENDAR_STATUSES.map(s => [s.status_code, s]));
  base.forEach(s => rows.set(s.status_code, s));
  return [...rows.values()].map(s => {
    const o = overrides[s.status_code];
    if (!o || typeof o !== 'object') return s;
    // Presentation only: status codes and terminal/workflow semantics cannot be overridden.
    return {
      ...s,
      status_name: typeof o.status_name === 'string' && o.status_name.trim() ? o.status_name.trim() : s.status_name,
      color_bg: resolveColor('bg', o.color_bg, s.color_bg) as string,
      color_text: resolveColor('text', o.color_text, s.color_text),
      color_border: resolveColor('border', o.color_border, s.color_border),
      display_order: typeof o.display_order === 'number' && Number.isFinite(o.display_order) ? o.display_order : s.display_order,
      is_active: typeof o.is_active === 'boolean' ? o.is_active : s.is_active,
    };
  }).sort((a, b) => a.display_order - b.display_order);
}