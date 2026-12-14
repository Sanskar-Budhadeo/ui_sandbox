/**
 * Live A4 preview of the clinic letterhead: logo, header/footer HTML blocks and
 * clinic identity, rendered with a sample prescription body so the layout can be
 * checked (and test-printed) before templates are saved.
 */
import { useMemo, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Printer } from 'lucide-react';
import { BODY_VIEW_LABELS, bodyDiagramSvg, type RxPrintStyle } from '@/lib/prescriptions/rxPrintStyle';

export interface LetterheadPreviewData {
  clinicName?: string | null;
  logoUrl?: string | null;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
  gstin?: string | null;
  headerHtml?: string | null;
  footerHtml?: string | null;
}

export interface LetterheadMarginsConfig {
  top: number;
  bottom: number;
  left: number;
  right: number;
  offset_y_mm?: number;
  opacity?: number;
  show_header?: boolean;
  show_footer?: boolean;
  preprinted_stationery?: boolean;
}

interface LetterheadPreviewProps {
  data: LetterheadPreviewData;
  /** Hide the test-print button (e.g. inside a compact preview tab). */
  hideActions?: boolean;
  /** Signed URL of the clinic's active letterhead artwork (image). */
  artworkUrl?: string | null;
  /** Saved print margins in millimetres. */
  margins?: LetterheadMarginsConfig | null;
  /** Explicit override for header visibility */
  showHeader?: boolean;
  /** Explicit override for footer visibility */
  showFooter?: boolean;
  /** Explicit override for pre-printed stationery mode */
  preprintedStationery?: boolean;
  /** Show visual dashed margin guides and ruler */
  showGuides?: boolean;
  /** Prescription print style (toggles, instructions, font, body diagrams). */
  rxStyle?: RxPrintStyle;
  /** Render inside a parent preview card without nested outer card borders and sized cleanly for sticky panels. */
  compactFrame?: boolean;
  /** When set, body diagrams can be dragged; receives new % position on the page. */
  onDiagramMove?: (id: string, x: number, y: number) => void;
}

export function LetterheadPreview({
  data,
  hideActions,
  artworkUrl,
  margins,
  showHeader,
  showFooter,
  preprintedStationery,
  showGuides = false,
  rxStyle,
  compactFrame = false,
  onDiagramMove,
}: LetterheadPreviewProps) {
  const sheetRef = useRef<HTMLDivElement>(null);

  const contact = useMemo(
    () => [data.phone, data.email].filter(Boolean).join('  ·  '),
    [data.phone, data.email],
  );

  const m = margins ?? { top: 40, bottom: 30, left: 15, right: 15 };
  const isPreprinted = preprintedStationery ?? m.preprinted_stationery ?? false;
  // If preprinted stationery is on, digital header is always suppressed
  const hasDigitalHeader = !isPreprinted && (showHeader !== undefined ? showHeader : (m.show_header ?? true));
  const hasDigitalFooter = showFooter !== undefined ? showFooter : (m.show_footer ?? true);

  // Scaled A4 padding percentages: A4 width is 210mm, height is 297mm
  const sheetStyle = {
    aspectRatio: '1 / 1.414',
    overflow: 'hidden' as const,
    position: 'relative' as const,
    paddingTop: `${(m.top / 210) * 100}%`,
    paddingBottom: `${(m.bottom / 210) * 100}%`,
    paddingLeft: `${(m.left / 210) * 100}%`,
    paddingRight: `${(m.right / 210) * 100}%`,
  };

  const testPrint = () => {
    const html = sheetRef.current?.innerHTML ?? '';
    const win = window.open('', '_blank', 'width=860,height=1100');
    if (!win) return;
    win.document.write(`<!doctype html><html><head><title>Letterhead test print</title>
      <style>
        @page { size: A4; margin: 0; }
        body { font-family: Inter, system-ui, sans-serif; color: #171717; margin: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        .sheet { position: relative; overflow: hidden; width: 210mm; min-height: 297mm; box-sizing: border-box; padding: ${m.top}mm ${m.right}mm ${m.bottom}mm ${m.left}mm;${rxStyle ? ` font-family: ${rxStyle.font_family}; color: ${rxStyle.text_color};` : ''} }
        img { max-height: 64px; }
        .sheet > .lh-art { position: absolute; left: 0; top: 0; width: 210mm !important; height: 297mm !important; max-height: none; }
        .sheet > :not(.lh-art):not([data-rx-body-diagram]) { position: relative; }
        .lh-muted { color: #666; font-size: 12px; }
        hr { border: none; border-top: 1px solid #e5e5e5; margin: 12px 0; }
        table { width: 100%; border-collapse: collapse; font-size: 13px; }
        td, th { text-align: left; padding: 4px 0; }
        .guide-box, .guide-badge { display: none !important; }
        ${!hasDigitalHeader ? '.lh-header { display: none !important; }' : ''}
        ${!hasDigitalFooter ? '.lh-footer { display: none !important; }' : ''}
      </style></head><body><div class="sheet">${html}</div></body></html>`);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 350);
  };

  return (
    <div className="space-y-3">
      <div
        className={
          compactFrame
            ? 'rounded-lg border border-stone-200 bg-stone-100/75 p-2.5 sm:p-3 max-h-[calc(100vh-15rem)] overflow-y-auto'
            : 'rounded-xl border border-stone-200 bg-stone-100/60 p-4 shadow-sm'
        }
      >
        <div
          ref={sheetRef}
          className={`mx-auto w-full ${compactFrame ? 'max-w-[440px]' : 'max-w-[600px]'} bg-white text-foreground [&>*:not(.lh-art):not([data-rx-body-diagram])]:relative shadow-[0_2px_10px_rgba(0,0,0,0.06)] border border-stone-200`}
          style={{
            ...sheetStyle,
            ...(rxStyle ? { fontFamily: rxStyle.font_family, color: rxStyle.text_color } : {}),
          }}
        >
          {/* Active Letterhead Artwork (if present) */}
          {artworkUrl && (
            <img
              src={artworkUrl}
              alt=""
              className="lh-art pointer-events-none absolute left-0 top-0 h-full w-full max-h-none"
              style={{
                transform: `translateY(${((Number(m.offset_y_mm) || 0) / 297) * 100}%)`,
                opacity: Math.min(1, Math.max(0.1, Number(m.opacity ?? 1))),
              }}
            />
          )}

          {/* Visual Margin Guidelines overlay */}
          {showGuides && (
            <div
              className="guide-box pointer-events-none absolute border border-dashed border-primary/60 bg-primary/[0.03] z-10"
              style={{
                top: `${(m.top / 210) * 100}%`,
                bottom: `${(m.bottom / 210) * 100}%`,
                left: `${(m.left / 210) * 100}%`,
                right: `${(m.right / 210) * 100}%`,
              }}
            >
              <span className="absolute -top-3 left-1 text-[9px] font-mono text-primary bg-background/80 px-1 rounded border border-primary/20">
                Top: {m.top}mm | L: {m.left}mm | R: {m.right}mm | B: {m.bottom}mm
              </span>
            </div>
          )}

          {/* Pre-printed stationery clearance banner indicator in preview */}
          {isPreprinted && (
            <div className="guide-badge mb-2 rounded border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-center text-[10px] font-medium text-amber-700 dark:text-amber-300">
              Pre-printed letterhead clearance: {m.top}mm top margin active
            </div>
          )}

          {/* Header block (controlled by hasDigitalHeader) */}
          {hasDigitalHeader ? (
            <div className="lh-header mb-3">
              {artworkUrl ? (
                <div className="mb-2 flex items-start justify-end text-xs text-muted-foreground">
                  <p>Date: {new Date().toLocaleDateString()}</p>
                </div>
              ) : (
                <>
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-3">
                      {data.logoUrl ? (
                        <img
                          src={data.logoUrl}
                          alt={`${data.clinicName ?? 'Clinic'} logo`}
                          className="h-14 w-14 rounded-md object-contain"
                        />
                      ) : (
                        <div className="flex h-14 w-14 items-center justify-center rounded-md border border-dashed border-border text-[10px] text-muted-foreground">
                          No logo
                        </div>
                      )}
                      <div>
                        <p className="text-base font-semibold">{data.clinicName || 'Clinic name'}</p>
                        <p className="lh-muted text-xs text-muted-foreground">
                          {data.address || 'Clinic address not set'}
                        </p>
                        <p className="lh-muted text-xs text-muted-foreground">{contact || 'Phone / email not set'}</p>
                      </div>
                    </div>
                    <div className="text-right text-xs text-muted-foreground">
                      {data.gstin ? <p>GSTIN: {data.gstin}</p> : <p>GSTIN not set</p>}
                      <p>Date: {new Date().toLocaleDateString()}</p>
                    </div>
                  </div>

                  {data.headerHtml ? (
                    <div
                      className="mt-3 text-xs text-muted-foreground"
                      dangerouslySetInnerHTML={{ __html: data.headerHtml }}
                    />
                  ) : null}

                  <hr className="my-3 border-border" />
                </>
              )}
            </div>
          ) : (
            <div className="mb-2 flex items-start justify-end text-xs text-muted-foreground">
              <p>Date: {new Date().toLocaleDateString()}</p>
            </div>
          )}

          {/* Patient Details & Prescription Content */}
          <div className="space-y-1 text-xs">
            <p>
              <span className="text-muted-foreground">Patient:</span> Sample Patient (32 / F) ·{' '}
              <span className="text-muted-foreground">ID:</span> 2608-0001
            </p>
            <p>
              <span className="text-muted-foreground">Diagnosis:</span> Acne vulgaris, moderate
            </p>
          </div>

          <table className="mt-4 w-full text-xs">
            <thead>
              <tr className="border-b border-border text-muted-foreground">
                <th className="py-1 text-left">Medicine</th>
                <th className="py-1 text-left">Dose</th>
                <th className="py-1 text-left">Duration</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="py-1">Tab. Doxycycline 100 mg</td>
                <td className="py-1">1-0-0</td>
                <td className="py-1">14 days</td>
              </tr>
              <tr>
                <td className="py-1">Adapalene 0.1% gel</td>
                <td className="py-1">Night</td>
                <td className="py-1">8 weeks</td>
              </tr>
            </tbody>
          </table>

          {rxStyle?.instructions?.trim() ? (
            <div className="mt-3 border-t border-dashed border-border pt-1.5 text-xs">
              <strong>Instructions</strong>
              <div className="whitespace-pre-wrap">{rxStyle.instructions.trim()}</div>
            </div>
          ) : null}

          {(rxStyle?.show_signature ?? true) || (rxStyle?.show_doctor_name ?? true) || (rxStyle?.show_doctor_credentials ?? true) ? (
            <div className="mt-6 text-right text-xs">
              {(rxStyle?.show_signature ?? true) && (
                <p className="italic opacity-60" style={{ fontFamily: 'cursive' }}>~ signature ~</p>
              )}
              {(rxStyle?.show_doctor_name ?? true) && (
                <p className="font-medium">Dr. Sample Dermatologist</p>
              )}
              {(rxStyle?.show_doctor_credentials ?? true) && (
                <p className="opacity-70">MD (Dermatology) · Reg. no. 00000</p>
              )}
            </div>
          ) : null}

          {(rxStyle?.body_diagrams ?? []).map((d) => (
            <div
              key={d.id}
              data-rx-body-diagram
              className={onDiagramMove ? 'cursor-move touch-none select-none' : undefined}
              style={{ position: 'absolute', left: `${d.x}%`, top: `${d.y}%`, width: `${(d.widthMm / 210) * 100}%`, zIndex: 20 }}
              onPointerDown={(e) => {
                if (!onDiagramMove || !sheetRef.current) return;
                e.preventDefault();
                const rect = sheetRef.current.getBoundingClientRect();
                const startX = e.clientX, startY = e.clientY, ox = d.x, oy = d.y;
                const move = (ev: PointerEvent) => {
                  const nx = Math.min(95, Math.max(0, ox + ((ev.clientX - startX) / rect.width) * 100));
                  const ny = Math.min(95, Math.max(0, oy + ((ev.clientY - startY) / rect.height) * 100));
                  onDiagramMove(d.id, Math.round(nx * 10) / 10, Math.round(ny * 10) / 10);
                };
                const up = () => {
                  window.removeEventListener('pointermove', move);
                  window.removeEventListener('pointerup', up);
                };
                window.addEventListener('pointermove', move);
                window.addEventListener('pointerup', up);
              }}
            >
              <div dangerouslySetInnerHTML={{ __html: bodyDiagramSvg(d.view) }} />
              <div className="text-center text-[9px] opacity-70">{BODY_VIEW_LABELS[d.view]}</div>
            </div>
          ))}

          {/* Footer block (controlled by hasDigitalFooter) */}
          {hasDigitalFooter ? (
            <div className="lh-footer mt-4">
              {data.footerHtml ? (
                <div
                  className="border-t border-border pt-2 text-[10px] text-muted-foreground"
                  dangerouslySetInnerHTML={{ __html: data.footerHtml }}
                />
              ) : (
                <p className="border-t border-border pt-2 text-[10px] text-muted-foreground">
                  Footer block: Clinic timings, disclaimers, or signature line.
                </p>
              )}
            </div>
          ) : null}
        </div>
      </div>

      {hideActions ? null : (
        <div className="flex justify-end">
          <Button variant="outline" size="sm" onClick={testPrint}>
            <Printer className="mr-1.5 h-4 w-4" />
            Test print
          </Button>
        </div>
      )}
    </div>
  );
}
