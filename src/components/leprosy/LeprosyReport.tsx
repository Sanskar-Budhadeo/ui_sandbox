import React, { useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { toast } from 'sonner';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { buildLeprosyReportPdf } from '@/lib/reports/pdf/leprosyReportPdf';
import { sharePdfBlob, savePdfBlob, describePdfSave, describePdfShare } from '@/lib/reports/savePdfFile';
import { AlertTriangle, CheckCircle2, FileText, Loader2, MessageCircle, Printer, RefreshCw, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';
import { MORPH_KEY_ROWS, MORPH_LABELS, type LeprosyResult, type LeprosyView, type MorphField } from './leprosyTypes';

interface Props {
  result: LeprosyResult;
  view: LeprosyView;
  images: Record<string, string>;
  patientName?: string;
  patientPhone?: string;
  screeningId?: string;
  onRetake?: () => void;
  onDone?: () => void;
}

const riskTone: Record<string, string> = {
  low: 'bg-scoring-excellent/10 text-scoring-excellent border-scoring-excellent/30',
  moderate: 'bg-scoring-average/10 text-scoring-average border-scoring-average/30',
  high: 'bg-scoring-poor/10 text-scoring-poor border-scoring-poor/30',
  urgent: 'bg-scoring-critical/10 text-scoring-critical border-scoring-critical/30',
};
const statusTone: Record<string, string> = {
  present: 'text-scoring-critical', absent: 'text-scoring-excellent', cannot_assess: 'text-muted-foreground',
};
const certaintyLabel: Record<string, string> = { seen: 'Seen', possible: 'Possible', not_visible: 'Not visible' };

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <section className="min-w-0 overflow-hidden rounded-2xl border border-border bg-card p-4 space-y-2 break-inside-avoid">
    <h3 className="text-sm font-semibold text-foreground">{title}</h3>
    {children}
  </section>
);

const txt = (v: unknown) => (typeof v === 'string' ? v : v == null ? '' : typeof v === 'object' ? (v as MorphField).finding ?? '' : String(v));

export const LeprosyReport: React.FC<Props> = ({ result: r, view, images, patientName, patientPhone, screeningId, onRetake, onDone }) => {
  const prob = Math.max(0, Math.min(100, Math.round(Number(r.leprosy_probability ?? 0))));
  const risk = r.risk_level ?? 'low';
  const isKiosk = view === 'kiosk';
  const isDoctor = view === 'doctor';
  const reaction = r.reaction?.type && r.reaction.type !== 'none';
  const urgent = risk === 'urgent' || risk === 'high' || reaction;
  const morphKeys = Object.keys(MORPH_LABELS).filter((k) => (isDoctor ? true : MORPH_KEY_ROWS.includes(k)));

  // KAN-92: Fallback to result.patient_name if patientName prop is missing
  const effectivePatientName = (r as any)?.patient_name || patientName || 'Patient';

  // KAN-93: WhatsApp sharing attaching secure report URL
  const shareWhatsApp = () => {
    const reportUrl = screeningId
      ? `${window.location.origin}/report/leprosy/${screeningId}`
      : window.location.href;
    const lines = [
      `Skin patch screening${effectivePatientName ? ` — ${effectivePatientName}` : ''}`,
      r.patient_summary ?? '',
      urgent ? 'Please see a doctor soon.' : '',
      `View Report: ${reportUrl}`,
      'AI screening support, not a diagnosis.',
    ].filter(Boolean).join('\n\n');
    const phone = (patientPhone || '').replace(/\D/g, '');
    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(lines)}`, '_blank', 'noopener');
  };

  const isNative = Capacitor.isNativePlatform();
  const [busy, setBusy] = useState<'pdf' | 'share' | null>(null);
  const filename = `Leprosy_Screening_${(effectivePatientName || 'Patient').replace(/[^A-Za-z0-9]+/g, '_')}_${new Date().toISOString().slice(0, 10)}.pdf`;
  const makePdf = () => buildLeprosyReportPdf({ result: r, images, patientName: effectivePatientName, screeningId, isDoctor });

  const downloadPdf = async () => {
    if (!isNative) {
      window.print();
      return;
    }
    setBusy('pdf');
    try {
      const doc = await makePdf();
      const res = await savePdfBlob(doc.blob(), filename);
      if (res.ok === false) toast.error(describePdfSave(res, 'Report')); else toast.success(describePdfSave(res, 'Report'));
    } catch (e: any) { toast.error(e?.message || 'Could not create the PDF'); }
    finally { setBusy(null); }
  };

  const sharePdf = async () => {
    setBusy('share');
    try {
      const doc = await makePdf();
      const msg = describePdfShare(await sharePdfBlob(doc.blob(), filename, "Hansen's disease screening"), 'Screening report');
      if (msg) (msg.failed ? toast.error : toast.success)(msg.title, { description: msg.description });
    } catch (e: any) { toast.error(e?.message || 'Could not share the PDF'); }
    finally { setBusy(null); }
  };

  return (
    <div id="leprosy-report-root" className="mx-auto w-full max-w-3xl min-w-0 space-y-4 overflow-x-hidden p-4 print:p-0 print:max-w-none">
      {/* Media print styles to isolate report during browser print (KAN-93) */}
      <style>{`
        @media print {
          nav, header, aside, .print\\:hidden, [role="navigation"] { display: none !important; }
          body { background: #fff !important; }
          #leprosy-report-root { width: 100% !important; max-width: 100% !important; margin: 0 !important; padding: 0 !important; }
        }
      `}</style>

      {/* A. Header */}
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Hansen's disease screening</p>
          <h2 className="text-xl font-semibold text-foreground">{effectivePatientName}</h2>
          <p className="text-xs text-muted-foreground">
            {new Date().toLocaleString()} · {view} {screeningId ? `· ID ${screeningId.slice(0, 8)}` : ''}
          </p>
        </div>
        {!isKiosk && r.image_quality && (
          <div className="flex flex-wrap gap-1">
            {Object.entries(r.image_quality).filter(([k]) => k !== 'notes').map(([k, v]) => (
              <Badge key={k} variant="outline" className="text-[10px]">{k}: {txt(v)}</Badge>
            ))}
          </div>
        )}
      </header>

      {/* F. Reaction / urgent banner */}
      {(reaction || (isKiosk && urgent)) && (
        <div className="flex items-start gap-2 rounded-2xl border border-scoring-critical/40 bg-scoring-critical/10 p-3 text-scoring-critical">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
          <p className="text-sm font-medium">
            {isKiosk
              ? 'Please speak to the doctor today before you leave.'
              : `Possible ${r.reaction?.type === 'type2' ? 'Type 2 (ENL)' : r.reaction?.type === 'type1' ? 'Type 1 (reversal)' : ''} reaction — urgent review. ${r.reaction?.note ?? ''}`}
          </p>
        </div>
      )}

      {/* B. Result */}
      <section className={cn('rounded-2xl border p-4', riskTone[risk])}>
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] opacity-80">{isKiosk ? 'Result' : 'Leprosy probability'}</p>
            {!isKiosk && <p className="text-3xl font-bold">{prob}%</p>}
          </div>
          <Badge className={cn('border capitalize', riskTone[risk])} variant="outline">{risk} {isKiosk ? 'concern' : 'risk'}</Badge>
        </div>
        {!isKiosk && <Progress value={prob} className="mt-2 h-2" />}
        <p className="mt-2 text-sm text-foreground">{isKiosk ? r.patient_summary : r.screening_impression}</p>
      </section>

      {/* Photos / Lesion Patch Cards - Overflow-x-auto flex-nowrap with snap alignment (KAN-92) */}
      <div className="overflow-x-auto flex flex-nowrap gap-3 pb-2 snap-x scrollbar-thin">
        {Object.entries(images).map(([k, v]) => (
          <figure key={k} className="w-28 shrink-0 snap-start overflow-hidden rounded-lg border border-border shadow-sm bg-card">
            <img src={v} alt={k} className="aspect-square w-full object-cover" />
            <figcaption className="px-1.5 py-1 text-center text-[10px] font-medium text-muted-foreground truncate">{k.replace('_', ' ')}</figcaption>
          </figure>
        ))}
      </div>

      {/* D. Morphology */}
      {isKiosk ? (
        r.patient_morphology_simple && <Section title="What the patch looks like"><p className="text-sm">{r.patient_morphology_simple}</p></Section>
      ) : (
        <Section title="Morphological features">
          {r.morphology?.pattern_summary && <p className="rounded-lg bg-accent px-3 py-2 text-sm text-accent-foreground">{txt(r.morphology.pattern_summary)}</p>}
          <div className="divide-y divide-border overflow-x-auto">
            {morphKeys.map((k) => {
              const f = r.morphology?.[k] as MorphField | string | undefined;
              if (!f) return null;
              const obj = typeof f === 'string' ? { finding: f } : f;
              return (
                <div key={k} className="grid min-w-0 grid-cols-[minmax(80px,110px)_minmax(0,1fr)_auto] items-start gap-2 py-1.5 text-sm">
                  <span className="text-muted-foreground">{MORPH_LABELS[k]}</span>
                  <span className="min-w-0 break-words text-foreground">{obj.finding || '—'}</span>
                  <span className="text-right text-[10px] text-muted-foreground">
                    {obj.certainty ? certaintyLabel[obj.certainty] ?? obj.certainty : ''}{obj.source_image ? ` · ${obj.source_image}` : ''}
                  </span>
                </div>
              );
            })}
          </div>
        </Section>
      )}

      {/* C. Cardinal signs */}
      {!isKiosk && r.cardinal_signs?.length ? (
        <Section title="WHO cardinal signs">
          {r.cardinal_signs.map((s, i) => (
            <div key={i} className="flex items-start justify-between gap-2 text-sm">
              <span className="min-w-0 break-words text-foreground">{s.sign}{s.note ? <span className="block text-xs text-muted-foreground">{s.note}</span> : null}</span>
              <span className={cn('shrink-0 text-xs font-medium capitalize', statusTone[s.status])}>
                {s.status.replace('_', ' ')}{s.source ? ` · ${s.source}` : ''}
              </span>
            </div>
          ))}
        </Section>
      ) : null}

      {/* E, G. Classification & disability */}
      {!isKiosk && (r.classification || r.disability_grade) && (
        <div className="grid gap-3 sm:grid-cols-2">
          {r.classification && r.classification.who_operational !== 'not_applicable' && (
            <Section title="Classification (if suspected)">
              <p className="text-sm">WHO: <b>{r.classification.who_operational ?? '—'}</b> · Ridley-Jopling: <b>{r.classification.ridley_jopling ?? '—'}</b></p>
              {isDoctor && r.classification.reasoning && <p className="text-xs text-muted-foreground">{r.classification.reasoning}</p>}
            </Section>
          )}
          {r.disability_grade && (
            <Section title="WHO disability grade">
              <p className="text-2xl font-bold text-foreground">{r.disability_grade.grade ?? '—'}</p>
              {r.disability_grade.note && <p className="text-xs text-muted-foreground">{r.disability_grade.note}</p>}
            </Section>
          )}
        </div>
      )}

      {/* H. Differentials */}
      {!isKiosk && r.differential_diagnoses?.length ? (
        <Section title="Differential diagnosis">
          {r.differential_diagnoses.slice(0, isDoctor ? 6 : 3).map((d, i) => (
            <div key={i} className="space-y-1">
              <div className="flex justify-between gap-2 text-sm"><span className="min-w-0 break-words">{d.name}</span><span className="text-muted-foreground">{Math.round(d.likelihood ?? 0)}%</span></div>
              <Progress value={d.likelihood ?? 0} className="h-1.5" />
              {isDoctor && d.distinguishing_features && <p className="text-xs text-muted-foreground">{d.distinguishing_features}</p>}
            </div>
          ))}
        </Section>
      ) : null}

      {/* I. If not leprosy */}
      {!isKiosk && prob < 50 && r.if_not_leprosy && (
        <Section title="If not leprosy">
          <p className="text-sm">Most likely: <b>{r.if_not_leprosy.most_likely ?? '—'}</b></p>
          {r.if_not_leprosy.other_skin_checks?.length ? (
            <ul className="list-disc pl-5 text-sm">{r.if_not_leprosy.other_skin_checks.map((c, i) => <li key={i}>{c}</li>)}</ul>
          ) : null}
        </Section>
      )}

      {/* J. Bedside checks */}
      {!isKiosk && r.bedside_checks?.length ? (
        <Section title="Next bedside checks">
          <ol className="list-decimal pl-5 text-sm space-y-0.5">{r.bedside_checks.map((c, i) => <li key={i}>{c}</li>)}</ol>
        </Section>
      ) : null}

      {/* K. Recommendations */}
      {!isKiosk && (r.recommendations?.length || r.referral) && (
        <Section title="Recommendations & referral">
          {r.referral && (
            <p className="text-sm">
              <Badge variant="outline" className="mr-2 capitalize">{r.referral.urgency ?? 'routine'}</Badge>
              {r.referral.to}{isDoctor && r.referral.reason ? ` — ${r.referral.reason}` : ''}
            </p>
          )}
          {isDoctor && r.recommendations?.length ? <ul className="list-disc pl-5 text-sm">{r.recommendations.map((c, i) => <li key={i}>{c}</li>)}</ul> : null}
          <p className="text-xs text-muted-foreground">MDT (rifampicin, dapsone, clofazimine) is started only after clinical confirmation.</p>
        </Section>
      )}

      {/* L. Patient summary */}
      {!isKiosk && r.patient_summary && (
        <Section title="For the patient"><p className="text-sm">{r.patient_summary}</p></Section>
      )}

      {/* M. Disclaimer */}
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <ShieldCheck className="h-3.5 w-3.5" /> AI screening support, not a diagnosis. {isKiosk ? 'The doctor will check this with you.' : 'Clinical correlation required.'}
      </p>

      <div className="flex flex-wrap gap-2 print:hidden">
        {!isKiosk && (
          <Button variant="outline" onClick={downloadPdf} disabled={!!busy} className="gap-2">
            {busy === 'pdf' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Printer className="h-4 w-4" />} {isNative ? 'Save PDF' : 'Print / PDF'}
          </Button>
        )}
        {!isKiosk && !isNative && <Button variant="outline" onClick={shareWhatsApp} className="gap-2"><MessageCircle className="h-4 w-4" /> WhatsApp</Button>}
        {!isKiosk && isNative && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" disabled={!!busy} className="gap-2">
                {busy === 'share' ? <Loader2 className="h-4 w-4 animate-spin" /> : <MessageCircle className="h-4 w-4" />} Share
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuItem onClick={sharePdf}><FileText className="mr-2 h-4 w-4" /> Share report PDF</DropdownMenuItem>
              <DropdownMenuItem onClick={shareWhatsApp}><MessageCircle className="mr-2 h-4 w-4" /> Send text message on WhatsApp</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        {onRetake && <Button variant="outline" onClick={onRetake} className="gap-2"><RefreshCw className="h-4 w-4" /> Retake</Button>}
        {onDone && <Button onClick={onDone} className="flex-1 gap-2"><CheckCircle2 className="h-4 w-4" /> Done</Button>}
      </div>
    </div>
  );
};

export default LeprosyReport;
