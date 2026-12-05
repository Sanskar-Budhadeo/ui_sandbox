import React, { useEffect, useState } from 'react';
import { appointmentRef } from '@/lib/displayRef';
import { useNavigate, useParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { useToast } from '@/hooks/use-toast';
import { Download, Share2, RefreshCw, ShieldAlert, ShieldCheck, Loader2, AlertTriangle, Leaf, Pill } from 'lucide-react';
import { GPDermaHeader } from '../components/GPDermaHeader';

import { buildGpDermaPdf, GpDermaPdfInput } from '../utils/gpDermaPdf';
import { normalizeGpDermaResult, biopsyVerdict } from '../utils/gpDermaResult';
import { diagnosisText, diagnosisRationale } from '@/gp-derma/utils/diagnosisText';

interface ReportRow {
  id: string;
  scan_type: 'targeted' | 'cancer';
  image_url: string;
  ai_result: GpDermaPdfInput | null;
  created_at: string;
  patient_id: string;
  lesion_location: string | null;
  duration: string | null;
}

const SEVERITY_COLOR: Record<string, string> = {
  mild: 'bg-scoring-excellent text-white',
  moderate: 'bg-scoring-average text-white',
  severe: 'bg-scoring-poor text-white',
  red_flag: 'bg-scoring-critical text-white',
};

export const GPDermaReportPage: React.FC = () => {
  const { reportId } = useParams<{ reportId: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [report, setReport] = useState<ReportRow | null>(null);
  const [patientName, setPatientName] = useState<string>('Anonymous');
  const [loading, setLoading] = useState(true);
  const [sharing, setSharing] = useState(false);

  useEffect(() => {
    if (!reportId) return;
    (async () => {
      const { data, error } = await supabase
        .from('gp_derma_reports')
        .select('id, scan_type, image_url, ai_result, created_at, patient_id, lesion_location, duration')
        .eq('id', reportId)
        .single();
      if (error) {
        toast({ title: 'Could not load report', description: error.message, variant: 'destructive' });
        setLoading(false);
        return;
      }
      setReport(data as ReportRow);
      if ((data as any).patient_id) {
        const { data: p } = await supabase
          .from('gp_patients')
          .select('full_name, is_anonymous')
          .eq('id', (data as any).patient_id)
          .maybeSingle();
        if (p) setPatientName((p as any).is_anonymous ? 'Anonymous' : ((p as any).full_name ?? 'Patient'));
      }
      setLoading(false);
    })();
  }, [reportId]);

  const downloadPdf = async (): Promise<Blob | null> => {
    if (!report?.ai_result) return null;
    return await buildGpDermaPdf(normalizeGpDermaResult(report.ai_result), {
      imageUrl: report.image_url,
      patientName,
      scanType: report.scan_type,
      // ISO string — the document engine formats it for the letterhead.
      createdAt: report.created_at,
      reportId: report.created_at ? appointmentRef(report.created_at, 'GP') : null,
      bodyArea: report.lesion_location,
    });
  };

  const onDownload = async () => {
    const blob = await downloadPdf();
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `gp-derma-${report?.id}.pdf`; a.click();
    URL.revokeObjectURL(url);
  };

  const onWhatsApp = async () => {
    if (!report?.ai_result) return;
    setSharing(true);
    try {
      const blob = await downloadPdf();
      if (blob && (navigator as any).canShare?.({ files: [new File([blob], 'report.pdf', { type: 'application/pdf' })] })) {
        const file = new File([blob], `gp-derma-${report.id}.pdf`, { type: 'application/pdf' });
        await (navigator as any).share({
          files: [file],
          title: 'Skin screening report',
          text: report.ai_result.patient_friendly_summary ?? 'Your skin screening report from Medikno.',
        });
      } else {
        const text = encodeURIComponent(
          (report.ai_result.patient_friendly_summary ?? 'Your skin screening report from Medikno.') +
          '\n\n(Please download and attach the PDF report.)'
        );
        window.open(`https://wa.me/?text=${text}`, '_blank');
        await onDownload();
      }
    } catch (e: any) {
      toast({ title: 'Share failed', description: e?.message ?? 'Try downloading the PDF', variant: 'destructive' });
    } finally {
      setSharing(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[350px] flex items-center justify-center py-12">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }
  if (!report || !report.ai_result) {
    return (
      <div className="min-h-[350px] flex flex-col items-center justify-center gap-3 py-12 text-center">
        <p className="text-muted-foreground">Report not available.</p>
        <Button onClick={() => navigate('/gp-derma')}>Back to dashboard</Button>
      </div>
    );
  }

  const r = normalizeGpDermaResult(report.ai_result);
  const biopsy = !!r.biopsy_recommended;
  const refer = !!r.refer_to_specialist?.recommended;
  const verdict = biopsyVerdict(r);

  return (
    <div className="w-full bg-gradient-to-b from-muted/40 to-background pb-20 md:pb-8">
      <GPDermaHeader
        subtitle="GP Derma report"
        meta={`${patientName} · ${report.scan_type === 'cancer' ? 'Skin cancer' : 'Targeted'}`}
        showBack
        right={
          <Badge className={`${SEVERITY_COLOR[r.severity ?? ''] ?? 'bg-muted text-foreground'} mr-1`}>
            {(r.severity ?? 'n/a').toUpperCase()}
          </Badge>
        }
      />

      <main className="p-4 max-w-2xl mx-auto space-y-4 pb-28">

        <div className="grid md:grid-cols-2 gap-4">
          <img src={report.image_url} alt="lesion" className="w-full rounded-lg border" />
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-base">Diagnosis</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <p className="text-lg font-semibold">{diagnosisText(r.diagnosis) ?? '—'}</p>
              <div>
                <p className="text-xs text-muted-foreground">Confidence: {Math.round(r.confidence ?? 0)}%</p>
                <Progress value={Math.round(r.confidence ?? 0)} className="mt-1" />
              </div>
              <p className="text-sm">{diagnosisRationale(r.rationale) ?? diagnosisRationale(r.diagnosis)}</p>
            </CardContent>
          </Card>
        </div>

        {(report.lesion_location || report.duration) && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Lesion details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              {report.lesion_location && (
                <div>
                  <p className="text-xs text-muted-foreground mb-1.5">Body location</p>
                  <div className="flex flex-wrap gap-1.5">
                    {report.lesion_location.split(',').map((loc) => loc.trim()).filter(Boolean).map((loc) => (
                      <span
                        key={loc}
                        className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200"
                      >
                        {loc}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {report.duration && (
                <div>
                  <p className="text-xs text-muted-foreground">Duration</p>
                  <p className="font-medium">{report.duration}</p>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        <Card className={`border-2 ${biopsy ? 'border-scoring-critical' : 'border-scoring-excellent'}`}>
          <CardContent className="p-4 space-y-1">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Biopsy verdict</p>
            <p className={`text-lg font-bold ${biopsy ? 'text-scoring-critical' : 'text-scoring-excellent'}`}>
              {verdict.label}
            </p>
            {verdict.detail && <p className="text-sm text-muted-foreground">{verdict.detail}</p>}
          </CardContent>
        </Card>

        {(refer || biopsy) && (
          <Card className={`border-2 ${refer || biopsy ? 'border-scoring-critical bg-scoring-critical/5' : 'border-scoring-excellent bg-scoring-excellent/5'}`}>
            <CardContent className="p-4 flex gap-3">
              <ShieldAlert className="w-8 h-8 text-scoring-critical shrink-0" />
              <div className="space-y-2">
                {refer && (
                  <div>
                    <p className="font-semibold">
                      Refer to {r.refer_to_specialist?.specialist ?? 'specialist'} — {r.refer_to_specialist?.urgency ?? 'soon'}
                    </p>
                    <p className="text-sm text-muted-foreground">{r.refer_to_specialist?.rationale}</p>
                  </div>
                )}
                {biopsy && (
                  <div>
                    <p className="font-semibold">Biopsy recommended</p>
                    <p className="text-sm text-muted-foreground">{r.biopsy_rationale}</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        )}
        {!refer && !biopsy && (
          <Card className="border-2 border-scoring-excellent bg-scoring-excellent/5">
            <CardContent className="p-4 flex gap-3">
              <ShieldCheck className="w-8 h-8 text-scoring-excellent shrink-0" />
              <div>
                <p className="font-semibold">No specialist referral or biopsy required at this time</p>
                <p className="text-sm text-muted-foreground">{r.refer_to_specialist?.rationale}</p>
              </div>
            </CardContent>
          </Card>
        )}

        <Card className="border-l-4" style={{ borderLeftColor: '#3b82f6' }}>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <Pill className="w-4 h-4 text-category-cosmetic" /> Allopathy treatment
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p><b>First line:</b> {r.allopathy_treatment?.first_line ?? '—'}</p>
            {r.allopathy_treatment?.adjuncts?.length ? (
              <p><b>Adjuncts:</b> {r.allopathy_treatment.adjuncts.join('; ')}</p>
            ) : null}
            {r.allopathy_treatment?.rationale && (
              <p className="text-muted-foreground">{r.allopathy_treatment.rationale}</p>
            )}
          </CardContent>
        </Card>

        {r.barrier_repair?.length ? (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Barrier repair &amp; supportive care</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="list-disc pl-5 text-sm space-y-1">
                {r.barrier_repair.map((b, i) => <li key={i}>{b}</li>)}
              </ul>
            </CardContent>
          </Card>
        ) : null}

        <Card className="border-l-4" style={{ borderLeftColor: '#f59e0b' }}>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <Leaf className="w-4 h-4 text-category-hair" /> Ayurveda treatment
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p><b>First line:</b> {r.ayurveda_treatment?.first_line ?? '—'}</p>
            {r.ayurveda_treatment?.adjuncts?.length ? (
              <p><b>Lifestyle / adjuncts:</b> {r.ayurveda_treatment.adjuncts.join('; ')}</p>
            ) : null}
            {r.ayurveda_treatment?.rationale && (
              <p className="text-muted-foreground">{r.ayurveda_treatment.rationale}</p>
            )}
          </CardContent>
        </Card>

        {r.red_flags?.length ? (
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-base text-scoring-poor flex items-center gap-2"><AlertTriangle className="w-4 h-4" /> Red flags</CardTitle></CardHeader>
            <CardContent>
              <ul className="list-disc pl-5 text-sm space-y-1">
                {r.red_flags.map((f, i) => <li key={i}>{f}</li>)}
              </ul>
            </CardContent>
          </Card>
        ) : null}

        {r.patient_friendly_summary && (
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-base">For the patient</CardTitle></CardHeader>
            <CardContent><p className="text-sm">{r.patient_friendly_summary}</p></CardContent>
          </Card>
        )}

        <p className="text-[10px] text-muted-foreground text-center">
          AI screening aid. Not a substitute for in-person specialist evaluation.
        </p>
      </main>

      <div className="fixed bottom-0 left-0 right-0 z-40 bg-card/95 backdrop-blur-sm border-t shadow-2xl">
        <div className="max-w-2xl mx-auto grid grid-cols-3 gap-2 px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <Button variant="outline" onClick={() => navigate('/gp-derma')} className="h-11 gap-1 px-2 text-xs sm:text-sm">
            <RefreshCw className="w-4 h-4 shrink-0" /> <span className="truncate">New scan</span>
          </Button>
          <Button variant="outline" onClick={onDownload} className="h-11 gap-1 px-2 text-xs sm:text-sm">
            <Download className="w-4 h-4 shrink-0" /> <span className="truncate">PDF</span>
          </Button>
          <Button onClick={onWhatsApp} disabled={sharing} className="h-11 gap-1 px-2 text-xs sm:text-sm">
            {sharing ? <Loader2 className="w-4 h-4 animate-spin shrink-0" /> : <Share2 className="w-4 h-4 shrink-0" />} <span className="truncate">WhatsApp</span>
          </Button>
        </div>
      </div>
    </div>
  );
};

export default GPDermaReportPage;
