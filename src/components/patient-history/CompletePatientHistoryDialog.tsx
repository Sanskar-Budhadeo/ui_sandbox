import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { Loader2, History, Printer } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { resolveHistoryTemplate, columnLabel, type HistoryColumnKey } from '@/lib/patientHistory/historyTemplate';
import { generatePatientHistoryHtml } from '@/lib/patientHistory/patientHistoryPrint';
import { printHtmlDocument } from '@/utils/printHtmlDocument';
import { toast } from 'sonner';

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  patientId: string;
  clinicId?: string | null;
}

const d = (v?: string | null) => (v ? format(new Date(v), 'dd MMM yyyy') : '—');
const money = (n: any) => `₹${Number(n || 0).toLocaleString('en-IN')}`;
const medName = (m: any) => m?.medicine_name || m?.name || m?.medication_name || m?.drug_name || '';
const medLine = (m: any) => [medName(m), m?.dosage || m?.dose, m?.frequency, m?.duration].filter(Boolean).join(' · ');

/** One-click complete history: reads existing records directly, no AI. */
export const CompletePatientHistoryDialog: React.FC<Props> = ({ open, onOpenChange, patientId, clinicId }) => {
  const [printing, setPrinting] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['complete-patient-history', patientId, clinicId],
    enabled: open && !!patientId && !!clinicId,
    staleTime: 60_000,
    queryFn: async () => {
      if (!clinicId) {
        return {
          caseSheets: [],
          prescriptions: [],
          notes: [],
          procedures: [],
          invoices: [],
          appointments: [],
          clinic: null,
          patient: null,
          template: resolveHistoryTemplate(null),
        };
      }
      const sb: any = supabase;
      const [cs, rx, cn, pb, inv, appts, clinicRes, patientRes] = await Promise.all([
        sb.from('derma_case_sheets').select('id, visit_date, created_at, chief_complaint, history_of_present_illness, skin_examination, primary_diagnosis, treatment_plan, medications_prescribed, procedures_planned, follow_up_instructions, follow_up_date').eq('patient_id', patientId).eq('clinic_id', clinicId).order('created_at', { ascending: false }).limit(50),
        sb.from('prescriptions').select('id, created_at, medication_name, medications').eq('patient_id', patientId).eq('clinic_id', clinicId).order('created_at', { ascending: false }).limit(50),
        sb.from('consultation_notes').select('id, visit_date, created_at, chief_complaint, examination_findings, diagnosis, treatment_plan, follow_up_instructions').eq('patient_id', patientId).eq('clinic_id', clinicId).order('created_at', { ascending: false }).limit(50),
        sb.from('procedure_bookings').select('id, booking_status, start_date, total_sessions, completed_sessions, notes, clinic_procedures!inner(procedure_name, clinic_id)').eq('patient_id', patientId).eq('clinic_procedures.clinic_id', clinicId).order('start_date', { ascending: false }).limit(50),
        sb.from('invoices').select('id, invoice_number, created_at, total_amount, paid_amount, balance_amount, status').eq('patient_id', patientId).eq('clinic_id', clinicId).order('created_at', { ascending: false }).limit(50),
        sb.from('appointments').select('id, appointment_date, appointment_type, status, doctor:profiles!appointments_doctor_id_fkey(full_name)').eq('patient_id', patientId).eq('clinic_id', clinicId).order('appointment_date', { ascending: false }).limit(50),
        clinicId ? sb.from('clinics').select('id, name, clinic_name, address, phone, logo_url, history_template').eq('id', clinicId).maybeSingle() : Promise.resolve({ data: null }),
        patientId ? sb.from('profiles').select('id, full_name, phone, gender, date_of_birth, patient_code').eq('id', patientId).maybeSingle() : Promise.resolve({ data: null }),
      ]);
      return {
        caseSheets: cs.data || [],
        prescriptions: rx.data || [],
        notes: cn.data || [],
        procedures: pb.data || [],
        invoices: inv.data || [],
        appointments: appts.data || [],
        clinic: clinicRes?.data || null,
        patient: patientRes?.data || null,
        template: resolveHistoryTemplate(clinicRes?.data?.history_template),
      };
    },
  });

  const handlePrint = () => {
    if (!data) return;
    setPrinting(true);
    try {
      const html = generatePatientHistoryHtml({
        clinic: data.clinic,
        patient: data.patient,
        data,
      });
      const title = `Complete Patient History — ${data.patient?.full_name || 'Patient'}`;
      const opened = printHtmlDocument(html, title);
      if (!opened) {
        toast.error('Print popup blocked. Please allow popups for this site to print patient history.');
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to print patient history');
    } finally {
      setPrinting(false);
    }
  };

  const renderColumn = (k: HistoryColumnKey): React.ReactNode[] => {
    if (!data) return [];
    const sheets = data.caseSheets as any[];
    const notes = data.notes as any[];
    switch (k) {
      case 'timeline':
        return (data.appointments as any[]).map((a) => (
          <div key={a.id}><b>{d(a.appointment_date)}</b> — {a.appointment_type || 'Visit'}<div className="text-muted-foreground">{a.doctor?.full_name || ''} · {String(a.status || '').replace('_', ' ')}</div></div>
        ));
      case 'complaints':
        return [...sheets.filter((s) => s.chief_complaint).map((s) => (
          <div key={s.id}><b>{d(s.visit_date || s.created_at)}</b><div>{s.chief_complaint}</div>{s.history_of_present_illness && <div className="text-muted-foreground">{s.history_of_present_illness}</div>}</div>
        )), ...notes.filter((n) => n.chief_complaint).map((n) => (
          <div key={n.id}><b>{d(n.visit_date || n.created_at)}</b><div>{n.chief_complaint}</div></div>
        ))];
      case 'medicines':
        return (data.prescriptions as any[]).map((r) => {
          const meds = Array.isArray(r.medications) && r.medications.length ? r.medications : (r.medication_name ? [{ name: r.medication_name }] : []);
          return <div key={r.id}><b>{d(r.created_at)}</b><ul className="list-disc pl-4">{meds.map((m: any, i: number) => <li key={i}>{medLine(m)}</li>)}</ul></div>;
        });
      case 'remarks':
        return [...sheets.filter((s) => s.primary_diagnosis || s.skin_examination).map((s) => (
          <div key={s.id}><b>{d(s.visit_date || s.created_at)}</b>{s.primary_diagnosis && <div>Dx: {s.primary_diagnosis}</div>}{s.skin_examination && <div className="text-muted-foreground">{s.skin_examination}</div>}</div>
        )), ...notes.filter((n) => n.examination_findings || n.diagnosis).map((n) => (
          <div key={n.id}><b>{d(n.visit_date || n.created_at)}</b><div>{[n.examination_findings, Array.isArray(n.diagnosis) ? n.diagnosis.join(', ') : n.diagnosis].filter(Boolean).join(' — ')}</div></div>
        ))];
      case 'treatment':
        return (data.procedures as any[]).map((p) => (
          <div key={p.id}><b>{p.clinic_procedures?.procedure_name || p.notes || 'Procedure'}</b><div className="text-muted-foreground">{d(p.start_date)} · {p.completed_sessions || 0}/{p.total_sessions || 0} sessions · {p.booking_status}</div></div>
        ));
      case 'plan':
        return [...sheets, ...notes].filter((s: any) => s.treatment_plan || s.follow_up_instructions).map((s: any) => (
          <div key={s.id}><b>{d(s.visit_date || s.created_at)}</b>{s.treatment_plan && <div>{s.treatment_plan}</div>}{s.follow_up_instructions && <div className="text-muted-foreground">Follow-up: {s.follow_up_instructions}{s.follow_up_date ? ` (${d(s.follow_up_date)})` : ''}</div>}</div>
        ));
      case 'financial': {
        const inv = data.invoices as any[];
        const live = inv.filter((i) => !['void', 'voided', 'cancelled'].includes(String(i.status)));
        const tot = live.reduce((s, i) => s + Number(i.total_amount || 0), 0);
        const paid = live.reduce((s, i) => s + Number(i.paid_amount || 0), 0);
        const bal = live.reduce((s, i) => s + Number(i.balance_amount || 0), 0);
        return [
          <div key="tot" className="rounded-md bg-muted p-2"><div>Billed: <b>{money(tot)}</b></div><div>Paid: <b>{money(paid)}</b></div><div>Due: <b className={bal > 0 ? 'text-destructive' : ''}>{money(bal)}</b></div></div>,
          ...inv.map((i) => <div key={i.id}><b>{i.invoice_number || 'Invoice'}</b> · {d(i.created_at)}<div className="text-muted-foreground">{money(i.total_amount)} · {i.status}</div></div>),
        ];
      }
    }
  };

  // Print only the history (KAN-196): window.print() picked up the case sheet
  // print view behind the dialog, so print a standalone copy in a hidden frame.
  const printHistory = () => {
    const src = document.getElementById('complete-patient-history-print');
    if (!src) return;
    const frame = document.createElement('iframe');
    frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
    document.body.appendChild(frame);
    const doc = frame.contentDocument;
    if (!doc) { frame.remove(); return; }
    const sections = Array.from(src.querySelectorAll('[data-history-column]')).map((col) => {
      const title = col.querySelector('[data-history-title]')?.textContent || '';
      const body = col.querySelector('[data-history-body]')?.innerHTML || '';
      return `<section><h2>${title}</h2><div>${body}</div></section>`;
    }).join('');
    doc.open();
    doc.write(`<!doctype html><html><head><title>Complete Patient History</title><style>
      body{font-family:Inter,Arial,sans-serif;font-size:11px;color:#171717;margin:16px}
      h1{font-size:16px;margin:0 0 12px} h2{font-size:13px;margin:0 0 6px;border-bottom:1px solid #ddd;padding-bottom:4px}
      section{margin-bottom:14px;break-inside:avoid-page} section>div>*{margin-bottom:6px}
      ul{margin:2px 0 0 16px;padding:0}
    </style></head><body><h1>Complete Patient History</h1>${sections}</body></html>`);
    doc.close();
    setTimeout(() => {
      frame.contentWindow?.focus();
      frame.contentWindow?.print();
      setTimeout(() => frame.remove(), 1000);
    }, 200);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[96vw] w-[96vw] h-[90vh] flex flex-col">
        <DialogHeader className="flex-row items-center justify-between space-y-0 pr-8">
          <DialogTitle className="flex items-center gap-2"><History className="h-5 w-5 text-primary" /> Complete Patient History</DialogTitle>
          <Button variant="outline" size="sm" onClick={handlePrint} disabled={isLoading || !data || printing}>
            {printing ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Printer className="h-4 w-4 mr-1" />}
            Print history
          </Button>
        </DialogHeader>
        {isLoading || !data ? (
          <div className="flex-1 flex items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
        ) : (
          <div className="flex-1 min-h-0 overflow-x-auto overflow-y-hidden">
            <div id="complete-patient-history-print" className="flex gap-3 min-w-max h-full pb-2">
              {data.template.columns.map((k) => {
                const items = renderColumn(k);
                return (
                  <div key={k} data-history-column className="w-72 shrink-0 h-full flex flex-col rounded-2xl border border-border bg-card">
                    <div data-history-title className="px-3 py-2 border-b border-border text-sm font-semibold text-foreground shrink-0">{columnLabel(data.template, k)} <span className="text-muted-foreground font-normal">({items.length})</span></div>
                    <div data-history-body className="p-3 space-y-3 text-xs text-foreground flex-1 min-h-0 overflow-y-auto">
                      {items.length ? items : <div className="text-muted-foreground">No records</div>}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};
