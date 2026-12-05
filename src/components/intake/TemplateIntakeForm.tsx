import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Slider } from '@/components/ui/slider';
import { SignaturePad } from '@/components/signature/SignaturePad';
import { ClipboardList, Loader2, ShieldCheck } from 'lucide-react';
import { ClinicFormHeader, type FormBranding } from './ClinicFormHeader';
import { useClinicWatermarkSettings } from '@/hooks/useClinicWatermarkSettings';
import { useClinic } from '@/hooks/useClinic';
import { WatermarkLayer } from '@/lib/print/watermark';

export interface IntakeField {
  id: string;
  label: string;
  type: string;
  required?: boolean;
  options?: string[];
  placeholder?: string;
  soap_mapping?: string;
  show_when?: { field: string; equals: string };
  followup_if?: { equals: string; label?: string; placeholder?: string };
}

export interface IntakeSection {
  id: string;
  title: string;
  fields: IntakeField[];
  show_when?: { field: string; equals: string };
  is_declaration?: boolean;
  declaration_text?: string;
  signature_required?: boolean;
}

export type IntakeAnswers = Record<string, string | number | boolean | string[]>;

export function matchesCondition(value: unknown, targetEquals: string): boolean {
  const target = targetEquals.trim().toLowerCase();
  if (Array.isArray(value)) {
    return value.some(x => String(x).trim().toLowerCase() === target);
  }
  return String(value ?? '').trim().toLowerCase() === target;
}

export function isFieldVisible(field: IntakeField, answers: IntakeAnswers): boolean {
  if (!field.show_when?.field) return true;
  const v = answers[field.show_when.field];
  return matchesCondition(v, field.show_when.equals);
}

export function isFollowupActive(field: IntakeField, value: unknown): boolean {
  if (!field.followup_if?.equals) return false;
  return matchesCondition(value, field.followup_if.equals);
}

export function visibleSections(sections: IntakeSection[], answers: IntakeAnswers) {
  return sections.filter(s => {
    if (!s.show_when?.field) return true;
    const v = answers[s.show_when.field];
    return matchesCondition(v, s.show_when.equals);
  });
}

export function missingRequired(sections: IntakeSection[], answers: IntakeAnswers) {
  const visible = visibleSections(sections, answers);
  const missing: string[] = [];

  for (const s of visible) {
    if (s.is_declaration) {
      if (answers['Patient Declaration'] !== 'Agreed') {
        missing.push(`${s.title || 'Declaration'} acceptance`);
      }
      continue;
    }

    for (const f of s.fields) {
      if (!isFieldVisible(f, answers)) continue;

      const v = answers[f.label];
      const isEmpty = v === undefined || v === '' || (Array.isArray(v) && v.length === 0);
      if (f.required && isEmpty) {
        missing.push(f.label);
      }

      if (isFollowupActive(f, v)) {
        const detailVal = answers[`${f.label} - Details`];
        const isDetailEmpty = detailVal === undefined || detailVal === '' || (typeof detailVal === 'string' && !detailVal.trim());
        if (isDetailEmpty) {
          missing.push(`${f.label} (Details)`);
        }
      }
    }
  }

  return missing;
}

/** Mobile-first renderer for a clinic's own intake template, with conditional follow-ups, declaration, and optional signature. */
export function TemplateIntakeForm({ name, sections, signatureRequired, submitting, onSubmit, branding }: {
  branding?: FormBranding | null;
  name: string; sections: IntakeSection[]; signatureRequired: boolean; submitting: boolean;
  onSubmit: (answers: IntakeAnswers, signature: string | null) => void;
}) {
  const [answers, setAnswers] = useState<IntakeAnswers>({});
  const [signature, setSignature] = useState<string | null>(null);
  const { clinic } = useClinic();
  const effectiveClinicId = (branding as any)?.clinic_id || clinic?.id;
  const { watermarkSettings } = useClinicWatermarkSettings(effectiveClinicId);
  const set = (label: string, v: IntakeAnswers[string]) => setAnswers(p => ({ ...p, [label]: v }));
  const missing = missingRequired(sections, answers);

  const visible = visibleSections(sections, answers);
  const declarationSection = visible.find(s => s.is_declaration || !!s.declaration_text);
  const isSignatureNeeded = signatureRequired || !!declarationSection?.signature_required;
  const isDeclarationAgreed = !declarationSection || answers['Patient Declaration'] === 'Agreed';

  return (
    <div className="min-h-screen bg-background relative overflow-hidden">
      <WatermarkLayer
        scope="patient_intake_forms"
        settings={watermarkSettings}
        clinicLogoUrl={branding?.clinic_logo_url}
        clinicName={branding?.clinic_name}
      />
      <div className="relative z-10">
        <ClinicFormHeader branding={branding} />
        <div className="bg-primary text-primary-foreground py-6 px-4">
          <div className="max-w-lg mx-auto flex items-center gap-3">
            <ClipboardList className="h-6 w-6" />
            <h1 className="text-xl font-bold">{name}</h1>
          </div>
        </div>
        <div className="max-w-lg mx-auto p-4 space-y-4 pb-8">
        {visible.map(section => {
          if (section.is_declaration || section.declaration_text) {
            return (
              <Card key={section.id} className="border-primary/20 bg-primary/5">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-semibold flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-primary" /> {section.title || 'Patient Declaration'}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-sm text-muted-foreground whitespace-pre-wrap leading-relaxed">
                    {section.declaration_text || 'I hereby declare that all information provided in this questionnaire is true, complete, and accurate to the best of my knowledge.'}
                  </p>
                  <label className="flex items-start gap-2.5 text-sm cursor-pointer pt-1 group">
                    <Checkbox
                      checked={answers['Patient Declaration'] === 'Agreed'}
                      onCheckedChange={c => {
                        set('Patient Declaration', c ? 'Agreed' : '');
                        if (section.declaration_text) {
                          set('Declaration Text', section.declaration_text);
                        }
                      }}
                      className="mt-0.5"
                    />
                    <span className="font-medium group-hover:text-primary transition-colors">
                      I confirm that I have read and agree to this declaration *
                    </span>
                  </label>
                </CardContent>
              </Card>
            );
          }

          return (
            <Card key={section.id}>
              <CardHeader className="pb-3"><CardTitle className="text-sm">{section.title}</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                {section.fields.filter(f => isFieldVisible(f, answers)).map(f => {
                  const v = answers[f.label];
                  const hasFollowup = isFollowupActive(f, v);

                  return (
                    <div key={f.id} className="space-y-2">
                      <Label>{f.label}{f.required && ' *'}</Label>
                      {f.type === 'textarea' && <Textarea value={(v as string) || ''} placeholder={f.placeholder} onChange={e => set(f.label, e.target.value)} />}
                      {(f.type === 'text' || f.type === 'number') && <Input className="h-11" type={f.type} value={(v as string) ?? ''} placeholder={f.placeholder} onChange={e => set(f.label, f.type === 'number' && e.target.value !== '' ? Number(e.target.value) : e.target.value)} />}
                      {(f.type === 'select' || f.type === 'radio') && (
                        <div className="flex flex-wrap gap-2">
                          {(f.options || []).map(o => (
                            <Button key={o} type="button" size="sm" className="h-10" variant={v === o ? 'default' : 'outline'} onClick={() => set(f.label, o)}>{o}</Button>
                          ))}
                        </div>
                      )}
                      {f.type === 'checkbox' && ((f.options?.length ? f.options : ['Yes'])).map(o => {
                        const arr = Array.isArray(v) ? v : [];
                        return (
                          <label key={o} className="flex items-center gap-3 min-h-10">
                            <Checkbox checked={arr.includes(o)} onCheckedChange={c => set(f.label, c ? [...arr, o] : arr.filter(x => x !== o))} />
                            <span className="text-sm">{o}</span>
                          </label>
                        );
                      })}
                      {f.type === 'scale' && (
                        <div className="flex items-center gap-3">
                          <Slider min={1} max={10} step={1} value={[typeof v === 'number' ? v : 5]} onValueChange={([n]) => set(f.label, n)} className="flex-1" />
                          <span className="w-8 text-right text-sm font-medium">{typeof v === 'number' ? v : '-'}</span>
                        </div>
                      )}

                      {/* Conditional Follow-up Section / Input */}
                      {hasFollowup && (
                        <div className="mt-2 pl-3 border-l-2 border-primary/50 space-y-1.5 animate-in fade-in-50">
                          <Label className="text-xs font-medium text-foreground">
                            {f.followup_if?.label || 'Please specify details'} *
                          </Label>
                          <Textarea
                            className="text-sm min-h-[64px]"
                            placeholder={f.followup_if?.placeholder || 'Specify details here...'}
                            value={(answers[`${f.label} - Details`] as string) || ''}
                            onChange={e => set(`${f.label} - Details`, e.target.value)}
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          );
        })}

        {isSignatureNeeded && (
          <section className="space-y-2">
            <Label>Patient signature *</Label>
            {signature ? (
              <div className="space-y-2">
                <img src={signature} alt="Your signature" className="max-h-32 object-contain border rounded-md p-1 bg-background" />
                <Button variant="outline" size="sm" onClick={() => setSignature(null)}>Change signature</Button>
              </div>
            ) : (
              <SignaturePad onSave={setSignature} title="Patient signature" />
            )}
          </section>
        )}

        {missing.length > 0 && <p className="text-xs text-muted-foreground">Still needed: {missing.slice(0, 3).join(', ')}</p>}
        <Button
          className="w-full h-12 text-base"
          disabled={submitting || missing.length > 0 || !isDeclarationAgreed || (isSignatureNeeded && !signature)}
          onClick={() => onSubmit(answers, signature)}
        >
          {submitting && <Loader2 className="h-5 w-5 mr-2 animate-spin" />} Submit form
        </Button>
      </div>
    </div>
  </div>
  );
}
