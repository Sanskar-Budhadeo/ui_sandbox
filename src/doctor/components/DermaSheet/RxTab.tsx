import { useClinic } from '@/hooks/useClinic';
import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Loader2, Pill, Eye, Download, MessageCircle, Plus, FileText, Sparkles, Mic, Pencil, Printer } from 'lucide-react';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { usePrescriptionSafetyChecks } from '@/doctor/hooks/usePrescriptionSafetyChecks';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { PrescriptionSafetyPanel } from '@/doctor/components/prescription/PrescriptionSafetyPanel';
import { resolveFrequencyLabel } from '@/lib/prescriptions/frequencyLabel';

interface RxTabProps {
  patientId: string;
  patientName: string;
  doctorId: string;
  sessionId?: string;
  onOpenCreate: (mode?: 'template' | 'ai' | 'voice' | 'manual') => void;
}

interface RxRow {
  id: string;
  prescription_number: string | null;
  created_at: string;
  source_type: string | null;
  medications: any[] | null;
  procedures: any[] | null;
  session_id: string | null;
  prescription_html: string | null;
  is_active: boolean;
}

export const RxTab: React.FC<RxTabProps> = ({ patientId, patientName, doctorId, sessionId, onOpenCreate }) => {
  const { clinic } = useClinic();
  const clinicId = clinic?.id;
  const activeScope = React.useRef('');
  activeScope.current = `${clinicId}:${patientId}:${doctorId}`;
  const [rows, setRows] = useState<RxRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [viewHtml, setViewHtml] = useState<string | null>(null);
  const handlePrint = async (id: string) => {
    setBusyId(id);
    try {
      const { printPrescriptionDocument } = await import('@/lib/prescriptions/prescriptionTemplate');
      await printPrescriptionDocument(id, rxLang);
    } catch (e: any) {
      toast.error(e.message || 'Could not print the prescription');
    } finally {
      setBusyId(null);
    }
  };
  const handleView = async (id: string) => {
    setBusyId(id);
    try {
      const { buildPrescriptionDocument } = await import('@/lib/prescriptions/prescriptionTemplate');
      const doc = await buildPrescriptionDocument(id, { language: rxLang });
      setViewHtml(doc.html);
    } catch (e: any) {
      toast.error(e.message || 'Could not open the prescription');
    } finally {
      setBusyId(null);
    }
  };
  const [langs, setLangs] = useState<{ code: string; name: string }[]>([]);
  useEffect(() => {
    (supabase as any).from('prescription_languages').select('code, name').eq('is_active', true).order('sort_order')
      .then(({ data }: any) => setLangs(data || []));
  }, []);
  const [rxLang, setRxLang] = useState<string>(() => localStorage.getItem('medikno:rx-lang') || 'en');

  const load = useCallback(async (silent = false) => {
    if (!clinicId) { setRows([]); setLoading(false); return; }
    const scope = activeScope.current;
    if (!silent) { setRows([]); setLoading(true); }
    const { data, error } = await supabase
      .from('prescriptions')
      .select('id, prescription_number, created_at, source_type, medications, procedures, session_id, prescription_html, is_active')
      .eq('patient_id', patientId)
      .eq('doctor_id', doctorId).eq('clinic_id', clinicId)
      .order('created_at', { ascending: false })
      .limit(10);
    if (scope !== activeScope.current) return;
    if (error) {
      console.error('[RxTab] load', error);
      if (!silent) toast.error('Could not load prescriptions');
    }
    if (!error || !silent) setRows((data as any) || []);
    setLoading(false);
  }, [patientId, doctorId, clinicId]);

  useEffect(() => { load(); }, [load]);

  // Refresh instantly whenever a prescription is saved (manual, AI, voice, template, scribe)
  useEffect(() => {
    const onChanged = () => { load(true); };
    window.addEventListener('medikno:prescriptions-changed', onChanged);
    window.addEventListener('focus', onChanged);
    const channel = supabase
      .channel(`rx-tab-${patientId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'prescriptions', filter: `patient_id=eq.${patientId}` }, onChanged)
      .subscribe();
    return () => {
      window.removeEventListener('medikno:prescriptions-changed', onChanged);
      window.removeEventListener('focus', onChanged);
      supabase.removeChannel(channel);
    };
  }, [patientId, load]);

  const handlePdf = async (id: string, sendWhatsApp: boolean) => {
    setBusyId(id);
    try {
      const { downloadPrescriptionPdf, sendPrescriptionOnWhatsApp, shortWhatsAppReason } = await import(
        '@/lib/prescriptions/prescriptionPdf'
      );
      if (sendWhatsApp) {
        const res = await sendPrescriptionOnWhatsApp(id, patientName, rxLang);
        if (res.whatsAppSent) {
          toast.success('Sent on WhatsApp');
        } else {
          toast.error(`WhatsApp: ${shortWhatsAppReason(res.whatsAppError)}`);
        }
      } else {
        await downloadPrescriptionPdf(id, patientName, rxLang);
        toast.success('Prescription PDF downloaded');
      }
    } catch (e: any) {
      if (/dynamically imported module|Importing a module script failed/i.test(e?.message || '')) {
        // An older version of the app is open — reload to get the new files.
        toast.info('Updating to the latest version… please try again in a moment.');
        setTimeout(() => window.location.reload(), 800);
        return;
      }
      toast.error(e.message || 'Action failed');
    } finally {
      setBusyId(null);
    }
  };

  const latest = rows[0];
  const currentVisit = rows.find((r) => r.session_id && r.session_id === sessionId);
  const activeRx = currentVisit || latest;

  const activeMeds = useMemo(() => {
    if (!activeRx?.medications || !Array.isArray(activeRx.medications)) return [];
    return activeRx.medications.map((m: any) => ({
      name: m.name || m.drug_name || m.medicine_name,
      generic_name: m.generic_name || m.composition || m.salt,
    }));
  }, [activeRx]);

  const safety = usePrescriptionSafetyChecks({
    patientId,
    clinicId,
    medications: activeMeds,
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12 text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin mr-2" /> Loading prescriptions…
      </div>
    );
  }


  if (!latest) {
    // No prescriptions yet — show creation options (Quick Rx tabs + Manual)
    return (
      <div className="space-y-4">
        <div className="rounded-lg border border-dashed bg-card/30 p-6 text-center">
          <Pill className="h-8 w-8 mx-auto text-primary/60 mb-2" />
          <h3 className="text-sm font-semibold">No prescription yet</h3>
          <p className="text-xs text-muted-foreground mt-1 mb-4">Choose how you'd like to create one.</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 max-w-xl mx-auto">
            <Button variant="outline" size="sm" onClick={() => onOpenCreate('template')} className="gap-1.5">
              <FileText className="h-3.5 w-3.5" /> Template
            </Button>
            <Button variant="outline" size="sm" onClick={() => onOpenCreate('ai')} className="gap-1.5">
              <Sparkles className="h-3.5 w-3.5" /> AI
            </Button>
            <Button variant="outline" size="sm" onClick={() => onOpenCreate('voice')} className="gap-1.5">
              <Mic className="h-3.5 w-3.5" /> Voice
            </Button>
            <Button variant="default" size="sm" onClick={() => onOpenCreate('manual')} className="gap-1.5">
              <Pencil className="h-3.5 w-3.5" /> Manual
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const renderPreview = (rx: RxRow) => {
    const isCurrentPreview = rx.id === activeRx?.id;
    const meds: any[] = Array.isArray(rx.medications) ? rx.medications : [];
    const procs: any[] = Array.isArray(rx.procedures) ? rx.procedures : [];
    return (
      <Card key={rx.id} className="p-4 space-y-3">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div>
            <div className="flex items-center gap-2">
              <Pill className="h-4 w-4 text-primary" />
              <span className="text-sm font-semibold">{rx.prescription_number || 'Prescription'}</span>
              {rx.source_type && <Badge variant="secondary" className="text-[10px]">{rx.source_type}</Badge>}
              {rx.session_id === sessionId && <Badge className="text-[10px] bg-scoring-excellent text-white">This visit</Badge>}
            </div>
            <div className="text-[11px] text-muted-foreground mt-0.5">
              {format(new Date(rx.created_at), 'PP p')}
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <select
              aria-label="Prescription language"
              value={rxLang}
              onChange={(e) => { setRxLang(e.target.value); localStorage.setItem('medikno:rx-lang', e.target.value); }}
              className="h-8 rounded-md border border-input bg-background px-2 text-xs"
            >
              <option value="en">English only</option>
              {langs.map((l) => (
                <option key={l.code} value={l.code}>{`English + ${l.name}`}</option>
              ))}
            </select>
            <Button size="sm" variant="default" disabled={busyId === rx.id} onClick={() => handleView(rx.id)} className="gap-1.5 text-xs">
              {busyId === rx.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <Eye className="h-3 w-3" />} View
            </Button>
            <Button size="sm" variant="outline" disabled={busyId === rx.id} onClick={() => handlePrint(rx.id)} className="gap-1.5 text-xs" title="Print prescription">
              {busyId === rx.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <Printer className="h-3 w-3" />} Print
            </Button>
            <Button size="sm" variant="outline" disabled={busyId === rx.id} onClick={() => handlePdf(rx.id, false)} className="gap-1.5 text-xs">
              {busyId === rx.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <Download className="h-3 w-3" />} PDF
            </Button>
            <Button size="sm" variant="outline" disabled={busyId === rx.id} onClick={() => handlePdf(rx.id, true)} className="gap-1.5 text-xs">
              <MessageCircle className="h-3 w-3" /> WhatsApp
            </Button>
          </div>
        </div>

        {isCurrentPreview && (safety.findings.length > 0 || safety.checkingInteractions) && (
          <PrescriptionSafetyPanel
            findings={safety.findings}
            loading={safety.loading}
            checkingInteractions={safety.checkingInteractions}
            requiresAcknowledgement={safety.requiresAcknowledgement}
            acknowledged={safety.acknowledged}
            onAcknowledgeChange={safety.setAcknowledged}
          />
        )}

        {meds.length > 0 && (
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">Medications</div>
            <div className="rounded-md border overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-muted/40">
                  <tr>
                    <th className="text-left px-2 py-1 font-semibold">Drug</th>
                    <th className="text-left px-2 py-1 font-semibold">Dose</th>
                    <th className="text-left px-2 py-1 font-semibold">Frequency</th>
                    <th className="text-left px-2 py-1 font-semibold">Timing</th>
                    <th className="text-left px-2 py-1 font-semibold">Duration</th>
                    <th className="text-left px-2 py-1 font-semibold">Where</th>
                    <th className="text-left px-2 py-1 font-semibold">Instructions</th>
                  </tr>
                </thead>
                <tbody>
                  {meds.map((m: any, i: number) => (
                    <tr key={i} className="border-t align-top">
                      <td className="px-2 py-1">{[m.name, m.strength].filter(Boolean).join(' ') || '—'}</td>
                      <td className="px-2 py-1">{m.dosage || m.dose || '—'}</td>
                      <td className="px-2 py-1">
                        <span className="font-mono">{m.frequency || '—'}</span>
                        {(() => {
                          const freqLbl = resolveFrequencyLabel(m.frequency, m.frequency_label);
                          return freqLbl ? <div className="text-[10px] text-muted-foreground">{freqLbl}</div> : null;
                        })()}
                      </td>
                      <td className="px-2 py-1">{m.timing || '—'}</td>
                      <td className="px-2 py-1">{m.duration || '—'}</td>
                      <td className="px-2 py-1">{m.application_method || '—'}</td>
                      <td className="px-2 py-1 text-muted-foreground">{m.instructions || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {procs.length > 0 && (
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">Procedures</div>
            <ul className="text-xs list-disc pl-5 space-y-0.5">
              {procs.map((p: any, i: number) => (
                <li key={i}>
                  {p.name || p.procedure}
                  {p.frequency ? ` — ${p.frequency}` : ''}
                  {p.duration ? ` (${p.duration})` : ''}
                </li>
              ))}
            </ul>
          </div>
        )}
      </Card>
    );
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="text-sm">
          <span className="font-semibold">{rows.length}</span>{' '}
          <span className="text-muted-foreground">prescription{rows.length === 1 ? '' : 's'} on file</span>
          {currentVisit && <Badge className="ml-2 text-[10px] bg-scoring-excellent/10 text-scoring-excellent border-scoring-excellent/30">Current visit linked</Badge>}
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={() => onOpenCreate('manual')} className="gap-1.5">
            <Pencil className="h-3.5 w-3.5" /> Manual Rx
          </Button>
          <Button size="sm" onClick={() => onOpenCreate()} className="gap-1.5">
            <Plus className="h-3.5 w-3.5" /> Generate New
          </Button>
        </div>
      </div>

      {renderPreview(currentVisit || latest)}

      {rows.length > 1 && (
        <details className="rounded-md border bg-card/40">
          <summary className="cursor-pointer px-3 py-2 text-xs font-medium text-muted-foreground hover:text-foreground">
            Previous prescriptions ({rows.length - 1})
          </summary>
          <div className="p-3 space-y-3">
            {rows.filter((r) => r.id !== (currentVisit || latest).id).map(renderPreview)}
          </div>
        </details>
      )}

      <Dialog open={!!viewHtml} onOpenChange={(o) => !o && setViewHtml(null)}>
        <DialogContent className="max-w-4xl h-[90vh] flex flex-col p-4">
          <DialogHeader><DialogTitle>Prescription</DialogTitle></DialogHeader>
          <iframe title="Prescription" srcDoc={viewHtml || ''} className="flex-1 w-full rounded-md border bg-background" />
        </DialogContent>
      </Dialog>
    </div>
  );
};
