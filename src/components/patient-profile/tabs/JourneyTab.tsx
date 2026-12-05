import { formatClinicalSoap } from '@/lib/clinicalSoapSummary';
import { loadClinicConsents } from '@/lib/patients/clinicConsents';
import { patientProfileBase } from '@/lib/patientProfilePath';
import { appointmentServiceLabel, rebookingOrigin } from '@/lib/bookedServiceEntries';
import React, { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Loader2, CalendarDays, ScanLine, Syringe, Receipt, Pill, ScrollText, ChevronDown, Filter,
  NotebookPen, Archive, History,
} from 'lucide-react';
import { fetchAllRowsIn } from '@/lib/supabase/fetchAllRows';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';
import { useClinic } from '@/hooks/useClinic';
import { isMeaningfulScanSession } from '@/lib/scan-session';
import EntityDetailSheet from '../EntityDetailSheet';
import { InvoiceViewDialog } from '@/components/calendar/InvoiceViewDialog';
import { useClinicBranding } from '@/hooks/useClinicBranding';
import { loadVisitPeople, VISIT_PEOPLE_LABELS, type VisitPeople } from '@/lib/patients/visitPeople';

interface JourneyEvent {
  id: string;
  date: string;
  type: 'appointment' | 'scan' | 'procedure' | 'invoice' | 'prescription' | 'consent' | 'note' | 'activity';
  title: string;
  subtitle: string;
  status: string;
  /** Historical record migrated during clinic onboarding (import or prescription scan). */
  historical?: boolean;
  /** Where a migrated record came from, shown on the flag tooltip. */
  historicalSource?: string;
  people?: VisitPeople;
  raw: any;
}

const EVENT_CONFIG: Record<JourneyEvent['type'], { icon: React.ElementType; color: string; bg: string; border: string; label: string }> = {
  appointment: { icon: CalendarDays, color: 'text-blue-600', bg: 'bg-blue-100', border: 'border-l-blue-500', label: 'Appointments' },
  scan: { icon: ScanLine, color: 'text-scoring-excellent', bg: 'bg-scoring-excellent/10', border: 'border-l-scoring-excellent', label: 'Scans' },
  procedure: { icon: Syringe, color: 'text-category-medicine', bg: 'bg-category-medicine-light/30', border: 'border-l-category-medicine', label: 'Procedures' },
  invoice: { icon: Receipt, color: 'text-scoring-average', bg: 'bg-scoring-average/10', border: 'border-l-scoring-average', label: 'Invoices' },
  prescription: { icon: Pill, color: 'text-teal-600', bg: 'bg-teal-100', border: 'border-l-teal-500', label: 'Prescriptions' },
  consent: { icon: ScrollText, color: 'text-muted-foreground', bg: 'bg-muted', border: 'border-l-muted-foreground', label: 'Consents' },
  note: { icon: NotebookPen, color: 'text-indigo-600', bg: 'bg-indigo-100', border: 'border-l-indigo-500', label: 'Clinical notes' },
  activity: { icon: History, color: 'text-muted-foreground', bg: 'bg-muted', border: 'border-l-border', label: 'Staff activity' },
};

type FilterValue = 'all' | JourneyEvent['type'];
const BOOKING_SOURCE_LABEL: Record<string, string> = { walk_in: 'Source: Walk-in', clinic_desk: 'Source: Clinic desk', self_booked: 'Source: Self-booked (online/kiosk)', whatsapp: 'Source: WhatsApp', phone: 'Source: Phone' };
const CLINICAL_TYPES: JourneyEvent['type'][] = ['appointment', 'scan', 'procedure', 'prescription', 'note'];

const PAGE_SIZE = 20;

const JourneyTab = ({ patientId }: { patientId: string; appointmentId?: string | null }) => {
  const navigate = useNavigate();
  const { clinic } = useClinic();
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [eventFilter, setEventFilter] = useState<FilterValue>('all');
  const [clinicalOnly, setClinicalOnly] = useState(false);
  const [detail, setDetail] = useState<JourneyEvent | null>(null);
  const [invoiceView, setInvoiceView] = useState<any | null>(null);
  const { branding: invoiceBranding } = useClinicBranding(invoiceView?.clinic_id);

  const { data: events = [], isLoading } = useQuery({
    queryKey: ['patient-journey', patientId, clinic?.id],
    queryFn: async () => {
      if (!clinic?.id) return [];
      let scansQ = supabase.from('patient_scan_sessions')
        .select('id, created_at, completed_at, completion_percentage, session_type, session_status, clinic_id')
        .eq('patient_id', patientId).eq('clinic_id', clinic.id).order('created_at', { ascending: false }).limit(200);
      if (clinic?.id) scansQ = scansQ.eq('clinic_id', clinic.id);

      const [appts, scans, procedures, invoices, prescriptions, consents, notes] = await Promise.all([
        supabase.from('appointments').select('id, appointment_date, appointment_type, status, visit_type, notes, booking_source, created_by, doctor_id, therapist_id, procedure_session_id, appointment_services(service_name, price, procedure_id)')
          .eq('patient_id', patientId).eq('clinic_id', clinic.id).order('appointment_date', { ascending: false }).limit(200),
        scansQ,
        supabase.from('procedure_bookings').select('id, created_at, booking_status, total_sessions, completed_sessions, clinic_procedures!inner(procedure_name, clinic_id)')
          .eq('patient_id', patientId).eq('clinic_procedures.clinic_id', clinic.id).order('created_at', { ascending: false }).limit(200),
        supabase.from('invoices').select('id, invoice_date, invoice_number, total_amount, payment_status, balance_amount')
          .eq('patient_id', patientId).eq('clinic_id', clinic.id).order('invoice_date', { ascending: false }).limit(200),
        supabase.from('prescriptions').select('id, created_at, prescription_number, medications')
          .eq('patient_id', patientId).eq('clinic_id', clinic.id).order('created_at', { ascending: false }).limit(200),
        loadClinicConsents(patientId, clinic.id, 'id, created_at, consent_status, signature_timestamp, consent_templates(template_name)').then(data => ({ data })),
        supabase.from('consultation_notes')
          .select('id, created_at, visit_date, source, chief_complaint, diagnosis, treatment_plan, examination_findings, attachment_url')
          .eq('patient_id', patientId).eq('clinic_id', clinic.id).order('created_at', { ascending: false }).limit(200),
      ]);

      for (const result of [appts, scans, procedures, invoices, prescriptions, notes]) {
        if (result.error) throw result.error;
      }
      const merged: JourneyEvent[] = [];

      // Who created / changed each appointment (logs belong to this clinic's appointments only).
      const apptLabel = new Map((appts.data || []).map((a: any) => [a.id, appointmentServiceLabel(a)]));
      const { data: logs } = await fetchAllRowsIn(
        (ids) => supabase.from('appointment_logs').select('id, appointment_id, action, action_details, created_at, performed_by, performed_by_name').in('appointment_id', ids),
        [...apptLabel.keys()]);
      const attribution = await loadVisitPeople(clinic.id, appts.data || [], (logs || []).map((l: any) => l.performed_by));
      (logs || []).forEach((l: any) => merged.push({
        id: `log-${l.id}`, date: l.created_at, type: 'activity',
        title: `${String(l.action || 'updated').replace(/_/g, ' ')} · ${apptLabel.get(l.appointment_id) || 'Appointment'}`,
        subtitle: [`Action by: ${l.performed_by_name || attribution.names.get(l.performed_by) || (l.performed_by ? 'Name not recorded' : 'System')}`, l.action_details].filter(Boolean).join(' — '),
        status: 'log', raw: { ...l, id: l.appointment_id },
      }));

      (appts.data || []).forEach((a: any) => merged.push({
        id: a.id, date: a.appointment_date, type: 'appointment',
        title: `${appointmentServiceLabel(a)}${a.visit_type ? ` (${a.visit_type})` : ''}`,
        subtitle: [BOOKING_SOURCE_LABEL[a.booking_source as string], rebookingOrigin(a.notes)].filter(Boolean).join(' · '), status: a.status || 'scheduled', raw: a,
        people: attribution.people.get(a.id),
      }));

      // Hydrate scan sessions with artifact counts so isMeaningfulScanSession
      // recognizes older completed sessions whose completion_percentage is null.
      const scanRows = (scans.data || []) as any[];
      const scanIds = scanRows.map((s) => s.id);
      let artifactsBySession: Record<string, number> = {};
      if (scanIds.length) {
        const tally = (rows: any[] | null | undefined) => {
          (rows || []).forEach((r: any) => {
            if (!r?.session_id) return;
            artifactsBySession[r.session_id] = (artifactsBySession[r.session_id] || 0) + 1;
          });
        };
        const [t1, t2, t3, t4, t5] = await Promise.all([
          supabase.from('scans').select('session_id').in('session_id', scanIds),
          supabase.from('comprehensive_facial_analysis').select('session_id').in('session_id', scanIds),
          supabase.from('comprehensive_hair_analysis').select('session_id').in('session_id', scanIds),
          supabase.from('targeted_skin_analysis').select('session_id').in('session_id', scanIds),
          supabase.from('analysis_results').select('session_id').in('session_id', scanIds),
        ]);
        tally(t1.data); tally(t2.data); tally(t3.data); tally(t4.data); tally(t5.data);
      }

      scanRows
        .map((s: any) => ({ ...s, artifacts_count: artifactsBySession[s.id] || 0 }))
        .filter(isMeaningfulScanSession)
        .forEach((s: any) => {
          const hasResults = (s.artifacts_count || 0) > 0;
          const isDone = hasResults || s.session_status === 'completed' || !!s.completed_at;
          const effectivePct = isDone ? 100 : (s.completion_percentage ?? 0);
          merged.push({
            id: s.id, date: s.created_at, type: 'scan',
            title: `${s.session_type?.replace(/_/g, ' ') || 'AI Scan'} Session`,
            subtitle: `${effectivePct}% complete${hasResults ? ` · ${s.artifacts_count} captures` : ''}`,
            status: isDone ? 'completed' : (s.session_status || 'in progress'),
            raw: s,
          });
        });

      (procedures.data || []).forEach((p: any) => {
        const name = p.procedure_name || (p.clinic_procedures as any)?.procedure_name || 'Procedure';
        merged.push({
          id: p.id, date: p.created_at, type: 'procedure',
          title: name, subtitle: '', status: p.booking_status || p.status || 'booked', raw: p,
        });
      });

      (invoices.data || []).forEach((i: any) => merged.push({
        id: i.id, date: i.invoice_date, type: 'invoice',
        title: `Invoice ${i.invoice_number || ''}`,
        subtitle: `₹${(i.total_amount || 0).toLocaleString()}`,
        status: i.payment_status || 'pending', raw: i,
      }));

      (prescriptions.data || []).forEach((p: any) => merged.push({
        id: p.id, date: p.created_at, type: 'prescription',
        title: p.prescription_number || 'Prescription',
        subtitle: '',
        status: 'issued', raw: p,
      }));

      (consents.data || []).forEach((c: any) => {
        const name = (c.consent_templates as any)?.template_name || 'Consent';
        merged.push({
          id: c.id, date: c.created_at, type: 'consent',
          title: name, subtitle: '', status: c.consent_status || 'pending', raw: c,
        });
      });

      (notes.data || []).forEach((n: any) => {
        const source = n.source || 'clinic_visit';
        const historical = source === 'historical_import' || source === 'prescription_scan';
        const dx = Array.isArray(n.diagnosis) ? n.diagnosis.join(', ') : n.diagnosis;
        const summary = n.chief_complaint || dx || formatClinicalSoap(n.treatment_plan) || '';
        merged.push({
          id: n.id,
          date: n.visit_date || n.created_at,
          type: 'note',
          title: historical ? 'Historical clinical note' : 'Consultation note',
          subtitle: String(summary).replace(/\s+/g, ' ').slice(0, 120),
          status: historical ? 'migrated' : 'clinic note',
          historical,
          historicalSource: source,
          raw: n,
        });
      });

      merged.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
      return merged;
    },
    enabled: !!patientId,
  });

  const handleFilterChange = (v: FilterValue) => {
    setEventFilter(v);
    setVisibleCount(PAGE_SIZE);
  };

  const handleEventClick = (e: JourneyEvent) => {
    switch (e.type) {
      case 'invoice': {
        // Fetch full invoice with items + payments, then open dialog
        supabase
          .from('invoices')
          .select('*, invoice_items(*), payments(*)')
          .eq('id', e.id)
          .maybeSingle()
          .then(({ data }) => {
            if (data) setInvoiceView(data);
            else setDetail(e);
          });
        return;
      }
      case 'scan':
        navigate(`/doctor/scan?patientId=${patientId}&sessionId=${e.id}&sessionType=continue`);
        return;
      case 'procedure':
        navigate(`${patientProfileBase()}/${patientId}?tab=care-plan`);
        return;
      case 'appointment':
        navigate(`${patientProfileBase()}/${patientId}?tab=appointments`);
        return;
      default:
        setDetail(e);
    }
  };

  const filtered = useMemo(
    () => {
      const base = clinicalOnly ? events.filter(e => CLINICAL_TYPES.includes(e.type)) : events;
      return eventFilter === 'all' ? base : base.filter(e => e.type === eventFilter);
    },
    [events, eventFilter, clinicalOnly],
  );
  const visible = filtered.slice(0, visibleCount);

  if (isLoading) {
    return <div className="flex items-center justify-center h-64"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className="space-y-4">
      {/* Single filter dropdown — replaces redundant sub-pills */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <div className="inline-flex rounded-full border border-border bg-muted p-0.5">
            {[{ v: true, l: 'Clinical only' }, { v: false, l: 'All activity' }].map(o => (
              <button key={o.l} type="button" onClick={() => { setClinicalOnly(o.v); setVisibleCount(PAGE_SIZE); }}
                className={`h-7 rounded-full px-3 text-xs font-medium transition-colors ${clinicalOnly === o.v ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'}`}>
                {o.l}
              </button>
            ))}
          </div>
          <div className="text-xs text-muted-foreground">
            {filtered.length} {filtered.length === 1 ? 'event' : 'events'}
          </div>
        </div>
        <Select value={eventFilter} onValueChange={(v) => handleFilterChange(v as FilterValue)}>
          <SelectTrigger className="w-[200px] h-8 text-xs">
            <div className="flex items-center gap-1.5">
              <Filter className="h-3.5 w-3.5 text-muted-foreground" />
              <SelectValue />
            </div>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Show all ({events.length})</SelectItem>
            {(Object.keys(EVENT_CONFIG) as JourneyEvent['type'][]).map(type => {
              const cfg = EVENT_CONFIG[type];
              const count = events.filter(e => e.type === type).length;
              return (
                <SelectItem key={type} value={type}>
                  {cfg.label} ({count})
                </SelectItem>
              );
            })}
          </SelectContent>
        </Select>
      </div>

      {filtered.length === 0 ? (
        <Card padding="lg" className="text-center text-muted-foreground">No events found.</Card>
      ) : (
        <div className="relative">
          <div className="absolute left-5 top-0 bottom-0 w-px bg-border" />

          <div className="space-y-3">
            {visible.map((event) => {
              const cfg = EVENT_CONFIG[event.type];
              const Icon = cfg.icon;
              return (
                <div key={`${event.type}-${event.id}`} className="relative flex items-start gap-4 pl-12">
                  <div className={cn('absolute left-3 top-3 w-5 h-5 rounded-full flex items-center justify-center ring-2 ring-background', cfg.bg)}>
                    <Icon className={cn('h-3 w-3', cfg.color)} />
                  </div>

                  <Card
                    padding="sm"
                    className={cn('flex-1 cursor-pointer hover:bg-muted/40 transition-colors border-l-4', cfg.border)}
                    onClick={() => handleEventClick(event)}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{event.title}</p>
                        {event.subtitle && <p className="text-xs text-muted-foreground">{event.subtitle}</p>}
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {event.date ? format(new Date(event.date), 'dd MMM yyyy, hh:mm a') : '—'}
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        {event.historical && (
                          <Badge
                            variant="secondary"
                            className="text-[10px] gap-1"
                            title={
                              event.historicalSource === 'prescription_scan'
                                ? 'Migrated from a scanned old prescription during onboarding'
                                : 'Migrated from the clinic\u2019s previous records during onboarding'
                            }
                          >
                            <Archive className="h-2.5 w-2.5" />
                            Historical
                          </Badge>
                        )}
                        <Badge variant="outline" className="text-[10px] capitalize">
                          {event.status?.toString().replace(/_/g, ' ')}
                        </Badge>
                      </div>
                    </div>
                    {event.people && (
                      <dl className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 border-t border-border pt-2 text-xs">
                        {VISIT_PEOPLE_LABELS.map(([label, key]) => (
                          <div key={key} className="min-w-0">
                            <dt className="text-muted-foreground">{label}</dt>
                            <dd className="font-medium text-foreground break-words">{event.people?.[key] || 'Not recorded'}</dd>
                          </div>
                        ))}
                      </dl>
                    )}
                  </Card>
                </div>
              );
            })}
          </div>

          {visibleCount < filtered.length && (
            <div className="flex justify-center mt-4">
              <Button variant="outline" size="sm" onClick={() => setVisibleCount(c => c + PAGE_SIZE)}>
                <ChevronDown className="h-4 w-4 mr-1" /> Load more ({filtered.length - visibleCount} remaining)
              </Button>
            </div>
          )}
        </div>
      )}

      <EntityDetailSheet
        open={!!detail}
        onOpenChange={(o) => !o && setDetail(null)}
        title={detail?.title || ''}
        subtitle={detail ? `${EVENT_CONFIG[detail.type].label} · ${detail.date ? format(new Date(detail.date), 'dd MMM yyyy') : ''}` : ''}
        entity={detail?.raw || null}
      />

      {invoiceView && (
        <InvoiceViewDialog
          open={!!invoiceView}
          onClose={() => setInvoiceView(null)}
          invoice={invoiceView}
          clinic={invoiceBranding}
        />
      )}
    </div>
  );
};

export default JourneyTab;
