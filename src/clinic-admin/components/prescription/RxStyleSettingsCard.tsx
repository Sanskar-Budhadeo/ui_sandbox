import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Type, Trash2, PersonStanding } from 'lucide-react';
import { BODY_VIEW_LABELS, RX_FONTS, type RxPrintStyle } from '@/lib/prescriptions/rxPrintStyle';
import type { BodyView } from '@/components/doctor/HumanBodyFigure';

interface Props {
  value: RxPrintStyle;
  onChange: (next: RxPrintStyle) => void;
}

export function RxStyleSettingsCard({ value, onChange }: Props) {
  const [languages, setLanguages] = useState<{ code: string; name: string }[]>([]);
  const [languageError, setLanguageError] = useState(false);
  const loadLanguages = async () => {
    const { data, error } = await supabase.from('prescription_languages').select('code,name').eq('is_active', true).order('sort_order');
    setLanguageError(!!error);
    if (!error) setLanguages(data || []);
  };
  useEffect(() => { void loadLanguages(); }, []);
  const set = (patch: Partial<RxPrintStyle>) => onChange({ ...value, ...patch });
  const addDiagram = (view: BodyView) =>
    set({
      body_diagrams: [
        ...(value.body_diagrams ?? []),
        { id: crypto.randomUUID(), view, x: 65, y: 40, widthMm: view === 'face' ? 45 : 35 },
      ],
    });

  return (
    <Card className="border-border">
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Type className="h-4 w-4 text-primary" /> Print content & style
        </CardTitle>
        <CardDescription>Choose what prints on every prescription and how the text looks.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <section className="space-y-3 border-b border-border pb-4">
          <h3 className="text-sm font-semibold">Prescription languages</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="rx-default-language">Default language</Label>
              <Select value={value.multilingual.default_language} onValueChange={default_language => set({ multilingual: { ...value.multilingual, default_language } })}>
                <SelectTrigger id="rx-default-language"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="en">English</SelectItem>
                  {languages.filter(l => l.code !== 'en').map(l => <SelectItem key={l.code} value={l.code}>{l.name}</SelectItem>)}
                  {value.multilingual.default_language !== 'en' && !languages.some(l => l.code === value.multilingual.default_language) && <SelectItem value={value.multilingual.default_language} disabled>Saved language (unavailable)</SelectItem>}
                </SelectContent>
              </Select>
              {languageError && <Button type="button" variant="link" size="sm" onClick={() => void loadLanguages()}>Retry loading languages</Button>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="rx-language-mode">Printed language</Label>
              <Select value={value.multilingual.mode} disabled={value.multilingual.default_language === 'en'} onValueChange={mode => set({ multilingual: { ...value.multilingual, mode: mode === 'single' ? 'single' : 'dual' } })}>
                <SelectTrigger id="rx-language-mode"><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="dual">English + selected language</SelectItem><SelectItem value="single">Selected language only</SelectItem></SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {([
              ['translate_instructions', 'Medicine instructions'], ['translate_dosage_duration', 'Dosage, frequency, timing & duration'],
              ['translate_headers', 'Section & column headings'], ['translate_advice', 'Advice & precautions'],
              ['translate_diagnosis', 'Diagnosis'], ['translate_lab_advice', 'Lab preparation & instructions'],
            ] as const).map(([key, label]) => <label key={key} className="flex items-center gap-2 text-sm">
              <Checkbox checked={value.multilingual[key]} onCheckedChange={checked => set({ multilingual: { ...value.multilingual, [key]: checked === true } })} />{label}
            </label>)}
          </div>
          <p className="text-xs text-muted-foreground">Medicine names, generic names, strengths and patient details remain in English.</p>
        </section>
        <div className="space-y-1.5">
          <Label htmlFor="rx-lab-display">Lab test layout</Label>
          <Select value={value.lab_display} onValueChange={(v) => set({ lab_display: v === 'inline' ? 'inline' : 'table' })}>
            <SelectTrigger id="rx-lab-display" className="h-10"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="table">Table</SelectItem>
              <SelectItem value="inline">Single-line (compact)</SelectItem>
            </SelectContent>
          </Select>
          {value.lab_display === 'inline' && <p className="text-sm text-muted-foreground">Lab tests advised: CBC; Lipid profile (fasting); TSH</p>}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="flex items-center gap-2 rounded-lg border border-border p-3 cursor-pointer">
            <Checkbox checked={value.show_doctor_name} onCheckedChange={(c) => set({ show_doctor_name: !!c })} />
            <span className="text-sm">Print doctor name</span>
          </label>
          <label className="flex items-center gap-2 rounded-lg border border-border p-3 cursor-pointer">
            <Checkbox checked={value.show_doctor_credentials} onCheckedChange={(c) => set({ show_doctor_credentials: !!c })} />
            <span className="text-sm">Print credentials & reg. no</span>
          </label>
          <label className="flex items-center gap-2 rounded-lg border border-border p-3 cursor-pointer">
            <Checkbox checked={value.show_signature} onCheckedChange={(c) => set({ show_signature: !!c })} />
            <span className="text-sm">Print doctor signature</span>
          </label>
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs font-semibold">Instructions printed on every prescription</Label>
          <Textarea
            rows={3}
            value={value.instructions}
            onChange={(e) => set({ instructions: e.target.value })}
            placeholder="e.g. Apply sunscreen every 3 hours. Bring this prescription on your next visit."
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Font</Label>
            <Select value={value.font_family} onValueChange={(v) => set({ font_family: v })}>
              <SelectTrigger className="h-10"><SelectValue /></SelectTrigger>
              <SelectContent>
                {RX_FONTS.map((f) => (
                  <SelectItem key={f.value} value={f.value}>
                    <span style={{ fontFamily: f.value }}>{f.label}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Text colour</Label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                aria-label="Text colour"
                value={value.text_color}
                onChange={(e) => set({ text_color: e.target.value })}
                className="h-10 w-12 cursor-pointer rounded-md border border-border bg-background"
              />
              <Input value={value.text_color} onChange={(e) => set({ text_color: e.target.value })} className="h-10 font-mono" />
            </div>
          </div>
        </div>

        <div className="space-y-2 rounded-lg border border-border p-3">
          <div className="flex items-center gap-2 text-sm font-medium">
            <PersonStanding className="h-4 w-4 text-primary" /> Body diagrams
          </div>
          <p className="text-xs text-muted-foreground">Add a diagram, then drag it on the preview to where it should print.</p>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(BODY_VIEW_LABELS) as BodyView[]).map((v) => (
              <Button key={v} type="button" variant="outline" size="sm" onClick={() => addDiagram(v)}>
                + {BODY_VIEW_LABELS[v]}
              </Button>
            ))}
          </div>
          {(value.body_diagrams ?? []).map((d) => (
            <div key={d.id} className="flex items-center gap-3 rounded-md bg-muted/40 p-2">
              <span className="w-32 text-xs font-medium">{BODY_VIEW_LABELS[d.view]}</span>
              <Slider
                className="flex-1"
                min={20}
                max={90}
                step={1}
                value={[d.widthMm]}
                onValueChange={([w]) =>
                  set({ body_diagrams: value.body_diagrams.map((x) => (x.id === d.id ? { ...x, widthMm: w } : x)) })
                }
              />
              <span className="w-12 text-right font-mono text-xs">{d.widthMm}mm</span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Remove diagram"
                onClick={() => set({ body_diagrams: value.body_diagrams.filter((x) => x.id !== d.id) })}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
