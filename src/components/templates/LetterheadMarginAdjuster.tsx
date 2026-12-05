/**
 * A4 letterhead preview with adjustable print margins.
 *
 * The uploaded letterhead (image or PDF) is rendered to scale behind a sample
 * prescription body so the clinic can push the content area below the printed
 * header and above the printed footer until it sits centred on the page.
 * Margins are remembered per template so print settings survive a reload.
 */
import { useEffect, useMemo, useState } from 'react';
import { Printer, RotateCcw, Save, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';

const A4_W_MM = 210;
const A4_H_MM = 297;

export interface LetterheadMargins {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

export const DEFAULT_LETTERHEAD_MARGINS: LetterheadMargins = {
  top: 40,
  bottom: 30,
  left: 15,
  right: 15,
};

const storageKey = (id?: string | null) =>
  `medikno.letterhead.margins.${id || 'default'}`;

interface Props {
  /** Object URL or signed URL of the letterhead artwork. */
  url: string;
  isPdf?: boolean;
  /** Stable id (file path or name) used to remember the margins. */
  templateKey?: string | null;
  /** Margins already saved for this letterhead (from the database). */
  initialMargins?: LetterheadMargins | null;
  /** Persist the margins for the whole clinic (shown as a Save button). */
  onSave?: (margins: LetterheadMargins) => Promise<unknown> | void;
  saving?: boolean;
}

export function LetterheadMarginAdjuster({
  url,
  isPdf,
  templateKey,
  initialMargins,
  onSave,
  saving,
}: Props) {
  const [margins, setMargins] = useState<LetterheadMargins>(
    initialMargins ?? DEFAULT_LETTERHEAD_MARGINS,
  );
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    setDirty(false);
    if (initialMargins) {
      setMargins({ ...DEFAULT_LETTERHEAD_MARGINS, ...initialMargins });
      return;
    }
    try {
      const raw = localStorage.getItem(storageKey(templateKey));
      if (raw) setMargins({ ...DEFAULT_LETTERHEAD_MARGINS, ...JSON.parse(raw) });
      else setMargins(DEFAULT_LETTERHEAD_MARGINS);
    } catch {
      setMargins(DEFAULT_LETTERHEAD_MARGINS);
    }
  }, [templateKey, initialMargins]);

  const update = (patch: Partial<LetterheadMargins>) => {
    const next = { ...margins, ...patch };
    setMargins(next);
    setDirty(true);
    try {
      localStorage.setItem(storageKey(templateKey), JSON.stringify(next));
    } catch {
      /* storage unavailable — margins stay session-only */
    }
  };

  const save = async () => {
    if (!onSave) return;
    await onSave(margins);
    setDirty(false);
  };


  const contentHeight = A4_H_MM - margins.top - margins.bottom;
  const contentWidth = A4_W_MM - margins.left - margins.right;

  const inset = useMemo(
    () => ({
      top: `${(margins.top / A4_H_MM) * 100}%`,
      bottom: `${(margins.bottom / A4_H_MM) * 100}%`,
      left: `${(margins.left / A4_W_MM) * 100}%`,
      right: `${(margins.right / A4_W_MM) * 100}%`,
    }),
    [margins],
  );

  const testPrint = () => {
    const win = window.open('', '_blank', 'width=880,height=1100');
    if (!win) return;
    win.document.write(`<!doctype html><html><head><title>Letterhead print test</title>
      <style>
        @page { size: A4; margin: 0; }
        html, body { margin: 0; padding: 0; }
        .sheet { position: relative; width: ${A4_W_MM}mm; height: ${A4_H_MM}mm; }
        .bg { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
        .body { position: absolute;
          top: ${margins.top}mm; bottom: ${margins.bottom}mm;
          left: ${margins.left}mm; right: ${margins.right}mm;
          font-family: Inter, system-ui, sans-serif; font-size: 11pt; color: #171717; }
        table { width: 100%; border-collapse: collapse; font-size: 10pt; }
        th, td { text-align: left; padding: 3px 0; }
        thead tr { border-bottom: 1px solid #ddd; }
        .guide { position: absolute; inset: 0; outline: 1px dashed #ccc; }
      </style></head><body>
      <div class="sheet">
        <img class="bg" src="${url}" />
        <div class="body">
          <div class="guide"></div>
          <p><strong>Patient:</strong> Sample Patient (32 / F) &middot; <strong>ID:</strong> 2608-0001</p>
          <p><strong>Diagnosis:</strong> Acne vulgaris, moderate</p>
          <table><thead><tr><th>Medicine</th><th>Dose</th><th>Duration</th></tr></thead>
          <tbody>
            <tr><td>Tab. Doxycycline 100 mg</td><td>1-0-0</td><td>14 days</td></tr>
            <tr><td>Adapalene 0.1% gel</td><td>Night</td><td>8 weeks</td></tr>
          </tbody></table>
          <p style="margin-top:24mm;text-align:right">Dr. Sample Dermatologist</p>
        </div>
      </div>
      </body></html>`);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 400);
  };

  return (
    <div className="grid gap-4 p-4 lg:grid-cols-[minmax(0,1fr)_260px]">
      <div className="mx-auto w-full max-w-[520px]">
        <div
          className="relative w-full overflow-hidden rounded-lg border border-border bg-background shadow-sm"
          style={{ aspectRatio: `${A4_W_MM} / ${A4_H_MM}` }}
        >
          {isPdf ? (
            <object
              data={`${url}#toolbar=0&navpanes=0&view=Fit`}
              type="application/pdf"
              className="absolute inset-0 h-full w-full"
              aria-label="Letterhead background"
            />
          ) : (
            <img
              src={url}
              alt="Letterhead background"
              className="absolute inset-0 h-full w-full object-cover"
            />
          )}

          <div
            className="pointer-events-none absolute border border-dashed border-primary/70 bg-primary/5"
            style={inset}
          >
            <div className="space-y-1 p-2 text-[8px] leading-tight text-foreground">
              <p>
                <strong>Patient:</strong> Sample Patient (32 / F) · <strong>ID:</strong> 2608-0001
              </p>
              <p>
                <strong>Diagnosis:</strong> Acne vulgaris, moderate
              </p>
              <p className="pt-1">Tab. Doxycycline 100 mg — 1-0-0 — 14 days</p>
              <p>Adapalene 0.1% gel — Night — 8 weeks</p>
            </div>
          </div>
        </div>
        <p className="mt-2 text-center text-body-xs text-muted-foreground">
          Content area {contentWidth} × {contentHeight} mm on A4 — the dashed box is where the
          prescription body prints.
        </p>
      </div>

      <div className="space-y-4 rounded-lg border border-border bg-muted/30 p-3">
        <p className="text-body-sm font-medium">Print margins (mm)</p>
        {(
          [
            ['top', 'Header space (top)', 0, 90],
            ['bottom', 'Footer space (bottom)', 0, 90],
            ['left', 'Left', 0, 40],
            ['right', 'Right', 0, 40],
          ] as [keyof LetterheadMargins, string, number, number][]
        ).map(([key, label, min, max]) => (
          <div key={key} className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label className="text-body-xs">{label}</Label>
              <span className="text-body-xs tabular-nums text-muted-foreground">
                {margins[key]} mm
              </span>
            </div>
            <Slider
              value={[margins[key]]}
              min={min}
              max={max}
              step={1}
              onValueChange={([v]) => update({ [key]: v } as Partial<LetterheadMargins>)}
            />
          </div>
        ))}

        <div className="flex flex-col gap-2 pt-1">
          {onSave ? (
            <Button size="sm" onClick={save} disabled={!!saving}>
              {saving ? (
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
              ) : (
                <Save className="mr-1.5 h-4 w-4" />
              )}
              {dirty ? 'Save margins' : 'Saved'}
            </Button>
          ) : null}
          <Button variant="outline" size="sm" onClick={testPrint}>
            <Printer className="mr-1.5 h-4 w-4" /> Test print
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => update(DEFAULT_LETTERHEAD_MARGINS)}
          >
            <RotateCcw className="mr-1.5 h-4 w-4" /> Reset
          </Button>
        </div>
        <p className="text-body-xs text-muted-foreground">
          {onSave
            ? 'Saved margins are used by the test print and by every prescription printed on this letterhead.'
            : 'Margins are remembered on this device and reused by the test print.'}
        </p>

      </div>
    </div>
  );
}
