import { useClinic } from '@/hooks/useClinic';
import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { TabPager } from '../components/TabListControls';
import { AlertTriangle, FileInput, ShieldCheck, Eye } from 'lucide-react';

interface Props { patientId: string; appointmentId?: string | null; }

type Submission = { id: string; source: string; date: string; status: string; title: string; summary?: string | null; pairs: { q: string; a: string }[] };

const toText = (v: any): string => {
  if (v == null || v === '') return '';
  if (Array.isArray(v)) return v.map(toText).filter(Boolean).join(', ');
  if (typeof v === 'object') return Object.entries(v).map(([k, x]) => `${k}: ${toText(x)}`).join('; ');
  if (typeof v === 'boolean') return v ? 'Yes' : 'No';
  return String(v);
};
const pretty = (k: string) => k.replace(/[_-]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase());

const toPairs = (qa: any): { q: string; a: string }[] => {
  if (!qa) return [];
  if (Array.isArray(qa)) return qa.map((x: any) => ({ q: x.question || x.q || x.label || '', a: toText(x.answer ?? x.a ?? x.value) })).filter(p => p.q && p.a);
  if (typeof qa === 'object') return Object.entries(qa).map(([k, v]) => ({ q: pretty(k), a: toText(v) })).filter(p => p.a);
  return [];
};

const isNone = (s?: string | null) => !s || /^(none|nil|no|na|n\/a|-)$/i.test(s.trim());

const FormsTab: React.FC<Props> = ({ patientId }) => {
  const { clinic } = useClinic();
  const clinicId = clinic?.id;
  const [open, setOpen] = useState<Submission | null>(null);
  const [page, setPage] = useState(1);
  const PAGE = 8;

  const { data: skin } = useQuery({
    queryKey: ['patient-skin-alerts', patientId, clinicId],
    queryFn: async () => {
      if (!clinicId) return null;
      const { data } = await supabase.from('patient_skin_profiles')
        .select('known_allergies, contraindications, current_medications, active_conditions, pregnancy_status, keloid_history, herpes_history')
        .eq('patient_id', patientId).eq('clinic_id', clinicId).order('updated_at', { ascending: false }).limit(1).maybeSingle();
      return data as any;
    },
  });

  const { data: subs, isLoading } = useQuery({
    queryKey: ['patient-intake-forms', patientId, clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const [a, b] = await Promise.all([
        supabase.from('appointment_previsit_intake').select('id, created_at, reason, summary, qa, structured').eq('patient_id', patientId).eq('clinic_id', clinicId).order('created_at', { ascending: false }).limit(50),
        supabase.from('pre_visit_questionnaires').select('id, created_at, submitted_at, status, responses').eq('patient_id', patientId).eq('clinic_id', clinicId).order('created_at', { ascending: false }).limit(50),
      ]);
      const list: Submission[] = [
        ...((a.data || []) as any[]).map(r => ({
          id: r.id, source: 'Pre-visit intake', date: r.created_at, status: 'submitted',
          title: r.reason || 'Pre-visit intake', summary: r.summary,
          pairs: [...toPairs(r.qa), ...toPairs(r.structured)],
        })),
        ...((b.data || []) as any[]).map(r => ({
          id: r.id, source: 'Questionnaire', date: r.submitted_at || r.created_at, status: r.status || (r.submitted_at ? 'submitted' : 'pending'),
          title: 'Pre-visit questionnaire', pairs: toPairs(r.responses),
        })),
      ];
      const seen = new Set<string>();
      return list.sort((x, y) => +new Date(y.date) - +new Date(x.date)).filter(r => {
        const k = [r.title, r.summary || '', r.date.slice(0, 10), r.pairs.map(p => p.a).join('|')].join('~');
        if (seen.has(k)) return false; seen.add(k); return true;
      });
    },
  });

  const alerts: { label: string; value: string }[] = [];
  if (skin) {
    if (!isNone(skin.known_allergies)) alerts.push({ label: 'Allergies', value: skin.known_allergies });
    if (!isNone(skin.contraindications)) alerts.push({ label: 'Contraindications', value: skin.contraindications });
    if (skin.pregnancy_status && !/^(no|not|none|na)/i.test(skin.pregnancy_status)) alerts.push({ label: 'Pregnancy', value: skin.pregnancy_status });
    if (skin.keloid_history) alerts.push({ label: 'Keloid history', value: 'Yes' });
    if (skin.herpes_history) alerts.push({ label: 'Herpes history', value: 'Yes' });
    if (!isNone(skin.current_medications)) alerts.push({ label: 'Current medicines', value: skin.current_medications });
    if (!isNone(skin.active_conditions)) alerts.push({ label: 'Active conditions', value: skin.active_conditions });
  }

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold text-foreground">Intake Forms ({subs?.length || 0})</h3>

      {alerts.length > 0 ? (
        <div className="rounded-2xl border border-scoring-poor/40 bg-scoring-poor/10 p-4">
          <div className="flex items-center gap-2 text-scoring-poor font-semibold text-sm mb-2">
            <AlertTriangle className="h-4 w-4" /> Medical alerts — check before any procedure
          </div>
          <div className="flex flex-wrap gap-2">
            {alerts.map(a => (
              <span key={a.label} className="rounded-full border border-scoring-poor/30 bg-background px-3 py-1 text-xs">
                <span className="font-semibold text-scoring-poor">{a.label}:</span> <span className="text-foreground">{a.value}</span>
              </span>
            ))}
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-border bg-card p-3 flex items-center gap-2 text-sm text-muted-foreground">
          <ShieldCheck className="h-4 w-4 text-scoring-excellent" /> No allergies or medical alerts recorded.
        </div>
      )}

      {isLoading ? <p className="text-sm text-muted-foreground">Loading forms…</p> : subs && subs.length ? (
        <div className="grid gap-3 md:grid-cols-2">
          {subs.slice((page - 1) * PAGE, page * PAGE).map(s => (
            <div key={s.id} className="rounded-2xl border border-border bg-card p-4 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-semibold text-foreground truncate">{s.title}</div>
                  <div className="text-xs text-muted-foreground">{s.source} · {format(new Date(s.date), 'dd MMM yyyy')}</div>
                </div>
                <Badge variant="outline" className="text-xs capitalize">{s.status}</Badge>
              </div>
              {s.summary && <p className="text-xs text-muted-foreground line-clamp-2">{s.summary}</p>}
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground">{s.pairs.length} answers</span>
                <Button size="sm" variant="ghost" className="h-8" onClick={() => setOpen(s)}><Eye className="h-3.5 w-3.5 mr-1" />View answers</Button>
              </div>
            </div>
          ))}
          <div className="md:col-span-2"><TabPager currentPage={page} pageSize={PAGE} totalItems={subs.length} onPageChange={setPage} /></div>
        </div>
      ) : (
        <Card>
          <CardContent className="p-8 text-center">
            <FileInput className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
            <p className="text-muted-foreground text-sm">No intake forms have been submitted by this patient.</p>
          </CardContent>
        </Card>
      )}

      <Sheet open={!!open} onOpenChange={o => !o && setOpen(null)}>
        <SheetContent className="w-full sm:max-w-lg overflow-y-auto">
          {open && (
            <div className="space-y-4">
              <SheetHeader>
                <SheetTitle>{open.title}</SheetTitle>
                <p className="text-xs text-muted-foreground">{open.source} · {format(new Date(open.date), 'dd MMM yyyy, HH:mm')}</p>
              </SheetHeader>
              {open.summary && <div className="rounded-xl bg-muted p-3 text-sm">{open.summary}</div>}
              <div className="divide-y divide-border rounded-xl border border-border">
                {open.pairs.length ? open.pairs.map((p, i) => (
                  <div key={i} className="p-3">
                    <div className="text-xs text-muted-foreground">{p.q}</div>
                    <div className="text-sm text-foreground">{p.a}</div>
                  </div>
                )) : <p className="p-3 text-sm text-muted-foreground">No answers recorded.</p>}
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
};

export default FormsTab;
