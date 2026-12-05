import { CareDeliveriesList } from '@/clinic-admin/components/care/CareDeliveriesList';
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { format } from 'date-fns';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Stethoscope, Package, FileText, CreditCard, ShieldCheck,
  ScanLine, MessageSquare, Activity, Clock, ClipboardList,
  Pill, Scissors, ChevronDown, ChevronRight, ExternalLink, FlaskConical
} from 'lucide-react';
import DOMPurify from 'dompurify';
import { loadVisitPeople, VISIT_PEOPLE_LABELS } from '@/lib/patients/visitPeople';
import { appointmentRef } from '@/lib/displayRef';

interface Props {
  appointmentId: string;
  patientId: string;
  appointmentDate: string;
}

const AppointmentDetailPanel: React.FC<Props> = ({ appointmentId, patientId, appointmentDate }) => {
  const navigate = useNavigate();
  const dateOnly = appointmentDate ? format(new Date(appointmentDate), 'yyyy-MM-dd') : '';
  const [expandedItem, setExpandedItem] = useState<{ section: string; id: string } | null>(null);

  const toggleItem = (section: string, id: string) => {
    setExpandedItem(prev => prev?.section === section && prev?.id === id ? null : { section, id });
  };

  const isExpanded = (section: string, id: string) =>
    expandedItem?.section === section && expandedItem?.id === id;

  const { data, isLoading } = useQuery({
    queryKey: ['appointment-detail', appointmentId],
    queryFn: async () => {
      const [
        servicesRes, consumablesRes, invoicesRes, consentsRes, scansRes,
        feedbackRes, logsRes, vitalsRes, caseSheetsRes, prescriptionsRes, proceduresRes, labsRes, plansRes, apptRes,
      ] = await Promise.all([
        supabase.from('appointment_services').select('id, service_name, service_category, duration_minutes, price, procedure_id').eq('appointment_id', appointmentId),
        supabase.from('appointment_consumables').select('id, quantity_used, unit_cost, total_cost, charged_price, mrp, is_auto_added, inventory_items(item_name)').eq('appointment_id', appointmentId),
        supabase.from('invoices').select('id, invoice_number, total_amount, paid_amount, balance_amount, payment_status, invoice_date, subtotal, discount_amount, tax_amount, cgst_total, sgst_total, notes, invoice_type, sold_by_user_id, invoice_items(sold_by), payments(id, amount, payment_method, payment_date, status)').eq('token_id', appointmentId),
        supabase.from('patient_consents').select('id, consent_type, status, signed_at, expires_at, consent_status, signature_timestamp, witness_name, consent_content').eq('appointment_id', appointmentId),
        supabase.from('patient_scan_sessions').select('id, session_type, session_status, session_date, session_category, completion_percentage, session_notes, required_analyses, analysis_completion_status, follow_up_status, created_at').eq('appointment_id', appointmentId),
        supabase.from('appointment_feedback').select('id, rating, comments, feedback_type, liked_aspects, disliked_aspects').eq('appointment_id', appointmentId),
        supabase.from('appointment_logs').select('id, action, action_details, created_at, performed_by, performed_by_name, old_value, new_value').eq('appointment_id', appointmentId).order('created_at', { ascending: false }),
        supabase.from('patient_vitals').select('id, weight, weight_unit, height, height_unit, blood_pressure_systolic, blood_pressure_diastolic, pulse_rate, temperature, temperature_unit, oxygen_saturation, respiratory_rate, bmi, created_at').or(`token_id.eq.${appointmentId},and(patient_id.eq.${patientId},created_at.gte.${dateOnly}T00:00:00,created_at.lte.${dateOnly}T23:59:59)`),
        supabase.from('derma_case_sheets').select('id, chief_complaint, history_of_present_illness, skin_examination, treatment_plan, primary_diagnosis, severity_assessment, medications_prescribed, follow_up_date, follow_up_instructions, visit_date, created_at').or(`token_id.eq.${appointmentId},and(patient_id.eq.${patientId},visit_date.gte.${dateOnly}T00:00:00,visit_date.lte.${dateOnly}T23:59:59)`),
        supabase.from('prescriptions').select('id, prescription_number, prescription_html, prescription_metadata, medications, procedures, source_type, pdf_url, validity_date, is_active, created_at, appointment_id').or(`appointment_id.eq.${appointmentId},and(appointment_id.is.null,patient_id.eq.${patientId},created_at.gte.${dateOnly}T00:00:00,created_at.lte.${dateOnly}T23:59:59)`),
        supabase.from('procedure_bookings').select('id, booking_status, total_sessions, completed_sessions, start_date, end_date, notes, created_at, clinic_procedures(procedure_name, procedure_category)').eq('appointment_id', appointmentId),
        supabase.from('lab_test_orders').select('id, order_number, test_name, test_category, priority, status, ordered_at, collected_at, completed_at, clinical_notes').eq('appointment_id', appointmentId),
        supabase.from('patient_treatment_plans').select('id, plan_name, plan_type, total_sessions, completed_sessions, plan_status, total_price, paid_amount, start_date, end_date, notes, appointment_id, created_at').or(`appointment_id.eq.${appointmentId},and(patient_id.eq.${patientId},start_date.gte.${dateOnly},start_date.lte.${dateOnly}),and(patient_id.eq.${patientId},created_at.gte.${dateOnly}T00:00:00,created_at.lte.${dateOnly}T23:59:59)`),
        supabase.from('appointments').select('id, clinic_id, doctor_id, therapist_id, created_by, procedure_session_id').eq('id', appointmentId).maybeSingle(),
      ]);

      const invoiceRows: any[] = invoicesRes.data || [];
      const sellerIds = Array.from(new Set(invoiceRows.flatMap((inv: any) => [
        inv.sold_by_user_id, ...((inv.invoice_items || []).map((it: any) => it.sold_by)),
      ]).filter(Boolean))) as string[];
      const appt: any = apptRes.data || {};
      const logRows: any[] = logsRes.data || [];
      const attribution = appt.clinic_id
        ? await loadVisitPeople(appt.clinic_id, [appt], [...sellerIds, ...logRows.map(l => l.performed_by)])
        : { names: new Map<string, string>(), people: new Map() };
      const sellerNames = attribution.names;
      const invoicesWithSellers = invoiceRows.map((inv: any) => {
        const ids = Array.from(new Set([inv.sold_by_user_id, ...((inv.invoice_items || []).map((it: any) => it.sold_by))].filter(Boolean)));
        return { ...inv, sold_by_names: ids.map((id: any) => sellerNames.get(id)).filter(Boolean).join(', ') || null };
      });

      return {
        services: servicesRes.data || [],
        consumables: consumablesRes.data || [],
        invoices: invoicesWithSellers,
        consents: consentsRes.data || [],
        scans: scansRes.data || [],
        feedback: feedbackRes.data || [],
        logs: logRows.map((l) => ({ ...l, performed_by_name: l.performed_by_name || sellerNames.get(l.performed_by) || null })),
        people: {
          ...attribution.people.get(appointmentId),
          soldBy: sellerIds.map((id) => sellerNames.get(id)).filter(Boolean).join(', ') || null,
        },
        vitals: vitalsRes.data || [],
        caseSheets: caseSheetsRes.data || [],
        prescriptions: prescriptionsRes.data || [],
        procedures: proceduresRes.data || [],
        labs: labsRes.data || [],
        plans: plansRes.data || [],
      };
    },
  });

  const scanIds = (data?.scans || []).map((s: any) => s.id);
  const { data: scanAnalyses } = useQuery({
    queryKey: ['appointment-scan-analyses', appointmentId, scanIds.join(',')],
    enabled: scanIds.length > 0,
    queryFn: async () => {
      const [facialRes, skinRes, hairRes] = await Promise.all([
        supabase.from('comprehensive_facial_analysis')
          .select('id, session_id, primary_diagnosis, severity_assessment, created_at')
          .in('session_id', scanIds),
        supabase.from('targeted_skin_analysis')
          .select('id, session_id, region, primary_diagnosis, created_at')
          .in('session_id', scanIds),
        supabase.from('comprehensive_hair_analysis')
          .select('id, session_id, primary_diagnosis, created_at')
          .in('session_id', scanIds),
      ]);
      const byId: Record<string, { facial: any[]; skin: any[]; hair: any[] }> = {};
      scanIds.forEach((id: string) => { byId[id] = { facial: [], skin: [], hair: [] }; });
      (facialRes.data || []).forEach((r: any) => { if (byId[r.session_id]) byId[r.session_id].facial.push(r); });
      (skinRes.data   || []).forEach((r: any) => { if (byId[r.session_id]) byId[r.session_id].skin.push(r); });
      (hairRes.data   || []).forEach((r: any) => { if (byId[r.session_id]) byId[r.session_id].hair.push(r); });
      return byId;
    },
  });

  if (isLoading) return <div className="p-4 text-sm text-muted-foreground">Loading visit details...</div>;

  const Section = ({ icon: Icon, title, count, children }: { icon: any; title: string; count: number; children: React.ReactNode }) => (
    <Card variant="minimal" padding="none" className="overflow-hidden">
      <CardHeader className="p-3 pb-2 flex-row items-center gap-2 space-y-0">
        <Icon className="h-4 w-4 text-muted-foreground" />
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        {count >= 0 && <Badge variant="secondary" className="ml-auto text-[10px] px-1.5 py-0">{count}</Badge>}
      </CardHeader>
      <CardContent className="p-3 pt-0">
        {count === 0 ? (
          <p className="text-xs text-muted-foreground italic">None</p>
        ) : children}
      </CardContent>
    </Card>
  );

  const DetailRow = ({ label, value }: { label: string; value: any }) => {
    if (value === null || value === undefined || value === '') return null;
    let rendered: React.ReactNode = value;
    if (typeof value === 'object' && !React.isValidElement(value)) {
      if (Array.isArray(value)) {
        if (value.length === 0) return null;
        const allPrimitive = value.every((v) => v === null || ['string', 'number', 'boolean'].includes(typeof v));
        rendered = allPrimitive ? value.join(', ') : `${value.length} items`;
      } else {
        const keys = Object.keys(value);
        if (keys.length === 0) return null;
        const parts = keys
          .map((k) => {
            const v = (value as any)[k];
            if (v === null || typeof v === 'object') return null;
            return `${k}: ${v}`;
          })
          .filter(Boolean);
        rendered = parts.length ? parts.join(', ') : `${keys.length} keys`;
      }
    }
    return (
      <div className="flex justify-between gap-2 py-0.5">
        <span className="text-muted-foreground shrink-0">{label}</span>
        <span className="text-right font-medium">{rendered}</span>
      </div>
    );
  };

  const ExpandableDetail = ({ children }: { children: React.ReactNode }) => (
    <AnimatePresence>
      <motion.div
        initial={{ height: 0, opacity: 0 }}
        animate={{ height: 'auto', opacity: 1 }}
        exit={{ height: 0, opacity: 0 }}
        transition={{ duration: 0.15 }}
        className="overflow-hidden"
      >
        <div className="mt-1.5 p-2 bg-muted/50 border rounded-md text-xs space-y-0.5">
          {children}
        </div>
      </motion.div>
    </AnimatePresence>
  );

  const ClickableRow = ({ section, id, children }: { section: string; id: string; children: React.ReactNode }) => (
    <li
      className="cursor-pointer hover:bg-muted/40 rounded-md p-1 -mx-1 transition-colors"
      onClick={() => toggleItem(section, id)}
    >
      <div className="flex items-start gap-1">
        {isExpanded(section, id) ? (
          <ChevronDown className="h-3 w-3 mt-0.5 text-primary shrink-0" />
        ) : (
          <ChevronRight className="h-3 w-3 mt-0.5 text-muted-foreground shrink-0" />
        )}
        <div className="flex-1 min-w-0">{children}</div>
      </div>
    </li>
  );

  const invoiceTotal = data?.invoices?.reduce((s: number, i: any) => s + (i.total_amount || 0), 0) || 0;
  const paidTotal = data?.invoices?.reduce((s: number, i: any) => s + (i.paid_amount || 0), 0) || 0;
  const allPayments = data?.invoices?.flatMap((i: any) => i.payments || []) || [];

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed': case 'paid': case 'signed': return 'bg-green-100 text-green-700';
      case 'in_progress': return 'bg-blue-100 text-blue-700';
      case 'pending': case 'partially_paid': return 'bg-yellow-100 text-yellow-700';
      case 'cancelled': case 'expired': return 'bg-red-100 text-red-700';
      default: return '';
    }
  };

  const parseMedications = (meds: any) => {
    if (!meds) return [];
    try {
      const parsed = typeof meds === 'string' ? JSON.parse(meds) : meds;
      return Array.isArray(parsed) ? parsed : [];
    } catch { return []; }
  };

  return (
    <div className="p-4 bg-muted/30 border-t">
      <div className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h4 className="text-sm font-semibold text-foreground">Visit {appointmentRef(appointmentDate)}</h4>
        {appointmentDate && <span className="text-xs text-muted-foreground">{format(new Date(appointmentDate), 'dd MMM yyyy, h:mm a')}</span>}
      </div>
      <div className="mb-3 grid grid-cols-2 md:grid-cols-3 gap-2 text-xs">
        {[...VISIT_PEOPLE_LABELS.map(([label, key]) => [label, data?.people?.[key]]), ['Sold by', data?.people?.soldBy]].map(([k, v]) => (
          <div key={k} className="rounded-md border border-border bg-card p-2">
            <div className="text-muted-foreground">{k}</div>
            <div className="font-medium text-foreground break-words">{v || 'Not recorded'}</div>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {/* Clinical Column */}
        <div className="space-y-3">
          <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Clinical</h4>

          <Section icon={Stethoscope} title="Services" count={data?.services?.length || 0}>
            <ul className="space-y-1">
              {data?.services?.map((s: any) => (
                <ClickableRow key={s.id} section="services" id={s.id}>
                  <div className="text-xs flex justify-between">
                    <span className="font-medium">{s.service_name}</span>
                    <span className="text-muted-foreground">{s.price ? `₹${s.price.toLocaleString()}` : ''}</span>
                  </div>
                  {isExpanded('services', s.id) && (
                    <ExpandableDetail>
                      <DetailRow label="Duration" value={`${s.duration_minutes || 0} min`} />
                      <DetailRow label="Category" value={s.service_category} />
                      <DetailRow label="Price" value={s.price ? `₹${s.price.toLocaleString()}` : 'N/A'} />
                    </ExpandableDetail>
                  )}
                </ClickableRow>
              ))}
            </ul>
          </Section>

          <Section icon={Package} title="Consumables" count={data?.consumables?.length || 0}>
            <ul className="space-y-1">
              {data?.consumables?.map((c: any) => (
                <ClickableRow key={c.id} section="consumables" id={c.id}>
                  <div className="text-xs flex justify-between">
                    <span className="font-medium">{(c as any).inventory_items?.item_name || 'Item'}</span>
                    <span className="text-muted-foreground">×{c.quantity_used}</span>
                  </div>
                  {isExpanded('consumables', c.id) && (
                    <ExpandableDetail>
                      <DetailRow label="Unit Cost" value={`₹${(c.unit_cost || 0).toLocaleString()}`} />
                      <DetailRow label="Total Cost" value={`₹${(c.total_cost || 0).toLocaleString()}`} />
                      <DetailRow label="Charged" value={c.charged_price ? `₹${c.charged_price.toLocaleString()}` : 'N/A'} />
                      <DetailRow label="MRP" value={c.mrp ? `₹${c.mrp.toLocaleString()}` : null} />
                      <DetailRow label="Auto-added" value={c.is_auto_added ? 'Yes' : 'No'} />
                    </ExpandableDetail>
                  )}
                </ClickableRow>
              ))}
            </ul>
          </Section>

          <Section icon={ScanLine} title="Scans" count={data?.scans?.length || 0}>
            <ul className="space-y-2">
              {data?.scans?.map((s: any) => {
                const status: Record<string, any> = (s.analysis_completion_status && typeof s.analysis_completion_status === 'object') ? s.analysis_completion_status : {};
                const required: string[] = Array.isArray(s.required_analyses) ? s.required_analyses : [];
                const pct = s.completion_percentage ?? 0;
                const analyses = scanAnalyses?.[s.id] || { facial: [], skin: [], hair: [] };
                const totalAnalyses = analyses.facial.length + analyses.skin.length + analyses.hair.length;
                const isDone = (k: string) => status[k] === true || status[k] === 'completed' || status[k] === 'done';
                const openReport = (e: React.MouseEvent, path: string) => {
                  e.stopPropagation();
                  navigate(path);
                };
                return (
                  <ClickableRow key={s.id} section="scans" id={s.id}>
                    <div className="text-xs">
                      <div className="flex justify-between items-center gap-2">
                        <span className="font-medium capitalize">
                          {s.session_type?.replace(/_/g, ' ') || 'Scan'}
                          {s.session_date && (
                            <span className="ml-1 text-muted-foreground font-normal">· {format(new Date(s.session_date), 'dd MMM')}</span>
                          )}
                        </span>
                        <Badge variant="outline" className={`text-[10px] capitalize ${getStatusColor(s.session_status)}`}>
                          {s.session_status?.replace(/_/g, ' ')}
                        </Badge>
                      </div>
                      <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                        {required.length > 0 ? required.map((k) => (
                          <span
                            key={k}
                            className={`text-[10px] px-1.5 py-0.5 rounded capitalize ${
                              isDone(k)
                                ? 'bg-scoring-excellent/10 text-scoring-excellent'
                                : 'bg-scoring-average/10 text-scoring-average'
                            }`}
                          >
                            {k} {isDone(k) ? '✓' : '·'}
                          </span>
                        )) : (
                          totalAnalyses > 0 && (
                            <span className="text-[10px] text-muted-foreground">{totalAnalyses} analysis{totalAnalyses === 1 ? '' : 'es'}</span>
                          )
                        )}
                        <span className="ml-auto text-[10px] text-muted-foreground">{pct}%</span>
                      </div>
                      <div className="mt-1 h-1 bg-muted rounded overflow-hidden">
                        <div
                          className={`h-full transition-all ${pct >= 100 ? 'bg-scoring-excellent' : pct > 0 ? 'bg-scoring-average' : 'bg-muted-foreground/20'}`}
                          style={{ width: `${Math.max(2, pct)}%` }}
                        />
                      </div>
                    </div>
                    {isExpanded('scans', s.id) && (
                      <ExpandableDetail>
                        <DetailRow label="Category" value={s.session_category} />
                        <DetailRow label="Follow-up" value={s.follow_up_status && s.follow_up_status !== 'none' ? s.follow_up_status : null} />
                        {totalAnalyses === 0 && (
                          <p className="text-muted-foreground italic">No analyses yet for this session.</p>
                        )}
                        {analyses.facial.map((a: any) => (
                          <button
                            key={a.id}
                            onClick={(e) => openReport(e, `/doctor/report/facial/${a.id}?patientId=${patientId}`)}
                            className="w-full flex items-center justify-between gap-2 py-1 px-1.5 rounded hover:bg-category-skin-light text-left"
                          >
                            <span className="flex items-center gap-1.5 min-w-0">
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-category-skin-light text-category-skin shrink-0">Facial</span>
                              <span className="truncate">{a.primary_diagnosis || 'Open report'}</span>
                            </span>
                            <ExternalLink className="h-3 w-3 text-muted-foreground shrink-0" />
                          </button>
                        ))}
                        {analyses.skin.map((a: any) => (
                          <button
                            key={a.id}
                            onClick={(e) => openReport(e, `/doctor/report/skin/${a.id}?patientId=${patientId}&sessionId=${s.id}`)}
                            className="w-full flex items-center justify-between gap-2 py-1 px-1.5 rounded hover:bg-category-skin-light text-left"
                          >
                            <span className="flex items-center gap-1.5 min-w-0">
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-category-skin-light text-category-skin shrink-0">
                                {a.region || 'Skin'}
                              </span>
                              <span className="truncate">{a.primary_diagnosis || 'Open report'}</span>
                            </span>
                            <ExternalLink className="h-3 w-3 text-muted-foreground shrink-0" />
                          </button>
                        ))}
                        {analyses.hair.map((a: any) => (
                          <button
                            key={a.id}
                            onClick={(e) => openReport(e, `/doctor/report/hair/${a.id}?patientId=${patientId}`)}
                            className="w-full flex items-center justify-between gap-2 py-1 px-1.5 rounded hover:bg-category-hair-light text-left"
                          >
                            <span className="flex items-center gap-1.5 min-w-0">
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-category-hair-light text-category-hair shrink-0">Hair</span>
                              <span className="truncate">{a.primary_diagnosis || 'Open report'}</span>
                            </span>
                            <ExternalLink className="h-3 w-3 text-muted-foreground shrink-0" />
                          </button>
                        ))}
                        {s.session_notes && (
                          <div className="pt-1 border-t mt-1">
                            <span className="text-muted-foreground">Notes:</span>
                            <p className="mt-0.5">{s.session_notes}</p>
                          </div>
                        )}
                      </ExpandableDetail>
                    )}
                  </ClickableRow>
                );
              })}
            </ul>
          </Section>

          <Section icon={FlaskConical} title="Lab Orders" count={data?.labs?.length || 0}>
            <ul className="space-y-1.5">
              {data?.labs?.map((l: any) => (
                <ClickableRow key={l.id} section="labs" id={l.id}>
                  <div className="text-xs flex justify-between items-center gap-2">
                    <span className="font-medium truncate">{l.test_name || l.order_number}</span>
                    <Badge variant="outline" className={`text-[10px] capitalize ${getStatusColor(l.status)}`}>
                      {l.status?.replace(/_/g, ' ')}
                    </Badge>
                  </div>
                  {isExpanded('labs', l.id) && (
                    <ExpandableDetail>
                      <DetailRow label="Order #" value={l.order_number} />
                      <DetailRow label="Category" value={l.test_category} />
                      <DetailRow label="Priority" value={l.priority} />
                      <DetailRow label="Ordered" value={l.ordered_at ? format(new Date(l.ordered_at), 'dd MMM yyyy HH:mm') : null} />
                      <DetailRow label="Collected" value={l.collected_at ? format(new Date(l.collected_at), 'dd MMM yyyy HH:mm') : null} />
                      <DetailRow label="Completed" value={l.completed_at ? format(new Date(l.completed_at), 'dd MMM yyyy HH:mm') : null} />
                      {l.clinical_notes && (
                        <div className="pt-1 border-t mt-1">
                          <span className="text-muted-foreground">Notes:</span>
                          <p className="mt-0.5">{l.clinical_notes}</p>
                        </div>
                      )}
                    </ExpandableDetail>
                  )}
                </ClickableRow>
              ))}
            </ul>
          </Section>

          <Section icon={Pill} title="Prescriptions" count={data?.prescriptions?.length || 0}>
            <ul className="space-y-2">
              {data?.prescriptions?.map((rx: any) => {
                const meds = parseMedications(rx.medications);
                return (
                  <ClickableRow key={rx.id} section="prescriptions" id={rx.id}>
                    <div className="text-xs flex justify-between items-center">
                      <span className="font-medium">{rx.prescription_number || 'Rx'}</span>
                      <Badge variant="outline" className={`text-[10px] ${rx.is_active ? 'bg-green-100 text-green-700' : ''}`}>
                        {rx.is_active ? 'Active' : 'Inactive'}
                      </Badge>
                    </div>
                    {isExpanded('prescriptions', rx.id) && (
                      <ExpandableDetail>
                        <DetailRow label="Source" value={rx.source_type} />
                        <DetailRow label="Valid Till" value={rx.validity_date ? format(new Date(rx.validity_date), 'dd MMM yyyy') : null} />
                        {meds.length > 0 && (
                          <div className="pt-1 border-t mt-1">
                            <span className="text-muted-foreground font-medium">Medications:</span>
                            <ul className="mt-0.5 space-y-0.5">
                              {meds.map((m: any, i: number) => (
                                <li key={i} className="pl-2 border-l-2 border-primary/20">
                                  {typeof m === 'string' ? m : (m.name || m.medicine_name || JSON.stringify(m))}
                                  {m.dosage && <span className="text-muted-foreground"> — {m.dosage}</span>}
                                  {m.frequency && <span className="text-muted-foreground"> · {m.frequency}</span>}
                                  {m.duration && <span className="text-muted-foreground"> · {m.duration}</span>}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                        {rx.procedures && (
                          <DetailRow label="Procedures" value={typeof rx.procedures === 'string' ? rx.procedures : JSON.stringify(rx.procedures)} />
                        )}
                        {rx.prescription_html && (
                          <div className="pt-1 border-t mt-1">
                            <span className="text-muted-foreground font-medium">Preview:</span>
                            <div
                              className="mt-1 p-2 bg-background border rounded text-xs max-h-48 overflow-y-auto prose prose-xs"
                              dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(rx.prescription_html) }}
                            />
                          </div>
                        )}
                        {rx.pdf_url && (
                          <a href={rx.pdf_url} target="_blank" rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-primary mt-1 hover:underline">
                            <ExternalLink className="h-3 w-3" /> Open PDF
                          </a>
                        )}
                      </ExpandableDetail>
                    )}
                  </ClickableRow>
                );
              })}
            </ul>
          </Section>

          <Section icon={Scissors} title="Procedures" count={data?.procedures?.length || 0}>
            <ul className="space-y-1.5">
              {data?.procedures?.map((p: any) => (
                <ClickableRow key={p.id} section="procedures" id={p.id}>
                  <div className="text-xs flex justify-between items-center">
                    <span className="font-medium">{(p as any).clinic_procedures?.procedure_name || 'Procedure'}</span>
                    <Badge variant="outline" className={`text-[10px] capitalize ${getStatusColor(p.booking_status)}`}>
                      {p.booking_status?.replace(/_/g, ' ')}
                    </Badge>
                  </div>
                  {isExpanded('procedures', p.id) && (
                    <ExpandableDetail>
                      <DetailRow label="Category" value={(p as any).clinic_procedures?.procedure_category} />
                      <DetailRow label="Sessions" value={`${p.completed_sessions || 0} / ${p.total_sessions || 0}`} />
                      <DetailRow label="Start" value={p.start_date ? format(new Date(p.start_date), 'dd MMM yyyy') : null} />
                      <DetailRow label="End" value={p.end_date ? format(new Date(p.end_date), 'dd MMM yyyy') : null} />
                      {p.notes && (
                        <div className="pt-1 border-t mt-1">
                          <span className="text-muted-foreground">Notes:</span>
                          <p className="mt-0.5">{p.notes}</p>
                        </div>
                      )}
                    </ExpandableDetail>
                  )}
                </ClickableRow>
              ))}
            </ul>
          </Section>

          <Section icon={ClipboardList} title="Treatment Plans" count={data?.plans?.length || 0}>
            <ul className="space-y-1.5">
              {data?.plans?.map((p: any) => (
                <ClickableRow key={p.id} section="plans" id={p.id}>
                  <div className="text-xs flex justify-between items-center gap-2">
                    <span className="font-medium truncate">{p.plan_name || 'Treatment Plan'}</span>
                    <Badge variant="outline" className={`text-[10px] capitalize ${getStatusColor(p.plan_status)}`}>
                      {p.plan_status?.replace(/_/g, ' ')}
                    </Badge>
                  </div>
                  {isExpanded('plans', p.id) && (
                    <ExpandableDetail>
                      <DetailRow label="Type" value={p.plan_type} />
                      <DetailRow label="Sessions" value={`${p.completed_sessions || 0} / ${p.total_sessions || 0}`} />
                      <DetailRow label="Total" value={p.total_price != null ? `₹${Number(p.total_price).toLocaleString()}` : null} />
                      <DetailRow label="Paid" value={p.paid_amount != null ? `₹${Number(p.paid_amount).toLocaleString()}` : null} />
                      <DetailRow label="Start" value={p.start_date ? format(new Date(p.start_date), 'dd MMM yyyy') : null} />
                      <DetailRow label="End" value={p.end_date ? format(new Date(p.end_date), 'dd MMM yyyy') : null} />
                      {p.notes && (
                        <div className="pt-1 border-t mt-1">
                          <span className="text-muted-foreground">Notes:</span>
                          <p className="mt-0.5">{p.notes}</p>
                        </div>
                      )}
                    </ExpandableDetail>
                  )}
                </ClickableRow>
              ))}
            </ul>
          </Section>

          <Section icon={Activity} title="Vitals" count={data?.vitals?.length || 0}>
            <ul className="space-y-1">
              {data?.vitals?.map((v: any) => (
                <ClickableRow key={v.id} section="vitals" id={v.id}>
                  <div className="text-xs text-muted-foreground">
                    {v.created_at ? format(new Date(v.created_at), 'hh:mm a') : 'Vitals recorded'}
                  </div>
                  {isExpanded('vitals', v.id) && (
                    <ExpandableDetail>
                      <div className="grid grid-cols-2 gap-x-4 gap-y-0.5">
                        <DetailRow label="Weight" value={v.weight ? `${v.weight} ${v.weight_unit || 'kg'}` : null} />
                        <DetailRow label="Height" value={v.height ? `${v.height} ${v.height_unit || 'cm'}` : null} />
                        <DetailRow label="BP" value={v.blood_pressure_systolic && v.blood_pressure_diastolic ? `${v.blood_pressure_systolic}/${v.blood_pressure_diastolic}` : null} />
                        <DetailRow label="Pulse" value={v.pulse_rate ? `${v.pulse_rate} bpm` : null} />
                        <DetailRow label="Temp" value={v.temperature ? `${v.temperature}°${v.temperature_unit || 'C'}` : null} />
                        <DetailRow label="SpO₂" value={v.oxygen_saturation ? `${v.oxygen_saturation}%` : null} />
                        <DetailRow label="Resp" value={v.respiratory_rate ? `${v.respiratory_rate}/min` : null} />
                        <DetailRow label="BMI" value={v.bmi || null} />
                      </div>
                    </ExpandableDetail>
                  )}
                </ClickableRow>
              ))}
            </ul>
          </Section>

          <Section icon={ClipboardList} title="Case Sheets" count={data?.caseSheets?.length || 0}>
            <ul className="space-y-1">
              {data?.caseSheets?.map((cs: any) => (
                <ClickableRow key={cs.id} section="caseSheets" id={cs.id}>
                  <div className="text-xs">
                    <span className="font-medium">{cs.chief_complaint || 'Case Sheet'}</span>
                    {cs.diagnosis && <span className="text-muted-foreground ml-1">— {cs.diagnosis}</span>}
                  </div>
                  {isExpanded('caseSheets', cs.id) && (
                    <ExpandableDetail>
                      <DetailRow label="Primary Diagnosis" value={cs.primary_diagnosis} />
                      <DetailRow label="Severity" value={cs.severity_assessment} />
                      {cs.history_of_present_illness && (
                        <div className="pt-1 border-t mt-1">
                          <span className="text-muted-foreground font-medium">History:</span>
                          <p className="mt-0.5">{cs.history_of_present_illness}</p>
                        </div>
                      )}
                      {cs.skin_examination && (
                        <div className="pt-1 border-t mt-1">
                          <span className="text-muted-foreground font-medium">Examination:</span>
                          <p className="mt-0.5">{typeof cs.skin_examination === 'string' ? cs.skin_examination : JSON.stringify(cs.skin_examination)}</p>
                        </div>
                      )}
                      {cs.treatment_plan && (
                        <div className="pt-1 border-t mt-1">
                          <span className="text-muted-foreground font-medium">Treatment Plan:</span>
                          <p className="mt-0.5">{typeof cs.treatment_plan === 'string' ? cs.treatment_plan : JSON.stringify(cs.treatment_plan)}</p>
                        </div>
                      )}
                      {cs.medications_prescribed && (
                        <div className="pt-1 border-t mt-1">
                          <span className="text-muted-foreground font-medium">Medications:</span>
                          <p className="mt-0.5">{typeof cs.medications_prescribed === 'string' ? cs.medications_prescribed : JSON.stringify(cs.medications_prescribed)}</p>
                        </div>
                      )}
                      <DetailRow label="Follow-up" value={cs.follow_up_date ? format(new Date(cs.follow_up_date), 'dd MMM yyyy') : null} />
                      {cs.follow_up_instructions && (
                        <div className="pt-1 border-t mt-1">
                          <span className="text-muted-foreground font-medium">Follow-up Notes:</span>
                          <p className="mt-0.5">{cs.follow_up_instructions}</p>
                        </div>
                      )}
                    </ExpandableDetail>
                  )}
                </ClickableRow>
              ))}
            </ul>
          </Section>
        </div>

        {/* Financial Column */}
        <div className="space-y-3">
          <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Financial</h4>

          <Section icon={FileText} title="Invoices" count={data?.invoices?.length || 0}>
            <ul className="space-y-2">
              {data?.invoices?.map((inv: any) => (
                <ClickableRow key={inv.id} section="invoices" id={inv.id}>
                  <div className="text-xs flex justify-between items-center">
                    <span className="font-medium">{inv.invoice_number || 'Invoice'}</span>
                    <Badge variant="outline" className={`text-[10px] capitalize ${getStatusColor(inv.payment_status)}`}>
                      {inv.payment_status?.replace(/_/g, ' ')}
                    </Badge>
                  </div>
                  <div className="text-xs flex justify-between text-muted-foreground">
                    <span>₹{(inv.total_amount || 0).toLocaleString()}</span>
                    <span>Paid: ₹{(inv.paid_amount || 0).toLocaleString()}</span>
                  </div>
                  {isExpanded('invoices', inv.id) && (
                    <ExpandableDetail>
                      <DetailRow label="Type" value={inv.invoice_type} />
                      <DetailRow label="Sold by" value={inv.sold_by_names} />
                      <DetailRow label="Date" value={inv.invoice_date ? format(new Date(inv.invoice_date), 'dd MMM yyyy') : null} />
                      <DetailRow label="Subtotal" value={inv.subtotal ? `₹${inv.subtotal.toLocaleString()}` : null} />
                      <DetailRow label="Discount" value={inv.discount_amount ? `₹${inv.discount_amount.toLocaleString()}` : null} />
                      <DetailRow label="Tax" value={inv.tax_amount ? `₹${inv.tax_amount.toLocaleString()}` : null} />
                      <DetailRow label="CGST" value={inv.cgst_total ? `₹${inv.cgst_total.toLocaleString()}` : null} />
                      <DetailRow label="SGST" value={inv.sgst_total ? `₹${inv.sgst_total.toLocaleString()}` : null} />
                      <DetailRow label="Total" value={`₹${(inv.total_amount || 0).toLocaleString()}`} />
                      <DetailRow label="Balance" value={(inv.balance_amount || 0) > 0 ? `₹${inv.balance_amount.toLocaleString()}` : null} />
                      {inv.notes && (
                        <div className="pt-1 border-t mt-1">
                          <span className="text-muted-foreground">Notes:</span>
                          <p className="mt-0.5">{inv.notes}</p>
                        </div>
                      )}
                      {inv.payments?.length > 0 && (
                        <div className="pt-1 border-t mt-1">
                          <span className="text-muted-foreground font-medium">Payments:</span>
                          {inv.payments.map((p: any) => (
                            <div key={p.id} className="flex justify-between mt-0.5 pl-2 border-l-2 border-primary/20">
                              <span className="capitalize">{p.payment_method?.replace(/_/g, ' ')}</span>
                              <span>₹{(p.amount || 0).toLocaleString()}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </ExpandableDetail>
                  )}
                </ClickableRow>
              ))}
            </ul>
            {(data?.invoices?.length ?? 0) > 0 && (
              <div className="mt-2 pt-2 border-t text-xs flex justify-between font-medium">
                <span>Total: ₹{invoiceTotal.toLocaleString()}</span>
                <span>Paid: ₹{paidTotal.toLocaleString()}</span>
              </div>
            )}
          </Section>

          <Section icon={CreditCard} title="Payments" count={allPayments.length}>
            <ul className="space-y-1">
              {allPayments.map((p: any) => (
                <ClickableRow key={p.id} section="payments" id={p.id}>
                  <div className="text-xs flex justify-between">
                    <span className="capitalize">{p.payment_method?.replace(/_/g, ' ') || 'Payment'}</span>
                    <span className="font-medium">₹{(p.amount || 0).toLocaleString()}</span>
                  </div>
                  {isExpanded('payments', p.id) && (
                    <ExpandableDetail>
                      <DetailRow label="Method" value={p.payment_method?.replace(/_/g, ' ')} />
                      <DetailRow label="Amount" value={`₹${(p.amount || 0).toLocaleString()}`} />
                      <DetailRow label="Date" value={p.payment_date ? format(new Date(p.payment_date), 'dd MMM yyyy') : null} />
                      <DetailRow label="Status" value={p.status} />
                    </ExpandableDetail>
                  )}
                </ClickableRow>
              ))}
            </ul>
          </Section>
        </div>

        {/* Administration Column */}
        <div className="space-y-3">
          <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Administration</h4>

          <Section icon={ShieldCheck} title="Consents" count={data?.consents?.length || 0}>
            <ul className="space-y-1">
              {data?.consents?.map((c: any) => (
                <ClickableRow key={c.id} section="consents" id={c.id}>
                  <div className="text-xs flex justify-between">
                    <span className="capitalize">{c.consent_type?.replace(/_/g, ' ')}</span>
                    <Badge variant="outline" className={`text-[10px] capitalize ${getStatusColor(c.status || c.consent_status)}`}>
                      {c.status || c.consent_status}
                    </Badge>
                  </div>
                  {isExpanded('consents', c.id) && (
                    <ExpandableDetail>
                      <DetailRow label="Signed" value={c.signed_at || c.signature_timestamp ? format(new Date(c.signed_at || c.signature_timestamp), 'dd MMM yyyy hh:mm a') : null} />
                      <DetailRow label="Expires" value={c.expires_at ? format(new Date(c.expires_at), 'dd MMM yyyy') : null} />
                      <DetailRow label="Witness" value={c.witness_name} />
                      {c.consent_content && (
                        <div className="pt-1 border-t mt-1">
                          <span className="text-muted-foreground font-medium">Content:</span>
                          <div
                            className="mt-1 p-2 bg-background border rounded max-h-40 overflow-y-auto"
                            dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(typeof c.consent_content === 'string' ? c.consent_content : '') }}
                          />
                        </div>
                      )}
                    </ExpandableDetail>
                  )}
                </ClickableRow>
              ))}
            </ul>
          </Section>

          <Section icon={MessageSquare} title="Feedback" count={data?.feedback?.length || 0}>
            <ul className="space-y-1">
              {data?.feedback?.map((f: any) => (
                <ClickableRow key={f.id} section="feedback" id={f.id}>
                  <div className="text-xs flex items-center gap-2">
                    <span className="font-medium capitalize">{f.feedback_type}</span>
                    <span className="text-amber-500">{'★'.repeat(f.rating || 0)}{'☆'.repeat(5 - (f.rating || 0))}</span>
                  </div>
                  {isExpanded('feedback', f.id) && (
                    <ExpandableDetail>
                      <DetailRow label="Rating" value={`${f.rating}/5`} />
                      {f.comments && (
                        <div className="pt-1">
                          <span className="text-muted-foreground">Comments:</span>
                          <p className="mt-0.5">{f.comments}</p>
                        </div>
                      )}
                      {f.liked_aspects?.length > 0 && (
                        <div className="pt-1 border-t mt-1">
                          <span className="text-muted-foreground">Liked:</span>
                          <div className="flex flex-wrap gap-1 mt-0.5">
                            {f.liked_aspects.map((a: string, i: number) => (
                              <Badge key={i} variant="outline" className="text-[10px] bg-green-50 text-green-700">{a}</Badge>
                            ))}
                          </div>
                        </div>
                      )}
                      {f.disliked_aspects?.length > 0 && (
                        <div className="pt-1 border-t mt-1">
                          <span className="text-muted-foreground">Disliked:</span>
                          <div className="flex flex-wrap gap-1 mt-0.5">
                            {f.disliked_aspects.map((a: string, i: number) => (
                              <Badge key={i} variant="outline" className="text-[10px] bg-red-50 text-red-700">{a}</Badge>
                            ))}
                          </div>
                        </div>
                      )}
                    </ExpandableDetail>
                  )}
                </ClickableRow>
              ))}
            </ul>
          </Section>

          <Section icon={Clock} title="Activity Log" count={data?.logs?.length || 0}>
            <ul className="space-y-2 max-h-96 overflow-y-auto pr-1">
              {data?.logs?.map((l: any) => (
                <li key={l.id} className="rounded-md border border-border bg-card p-2 text-xs">
                  <div className="flex justify-between gap-2">
                    <span className="font-medium capitalize">{l.action?.replace(/_/g, ' ')}</span>
                    <span className="text-muted-foreground shrink-0">{l.created_at ? format(new Date(l.created_at), 'dd MMM, hh:mm a') : ''}</span>
                  </div>
                  <div className="text-muted-foreground">Action by <span className="font-medium text-foreground">{l.performed_by_name || (l.performed_by ? 'Name not recorded' : 'System')}</span></div>
                  {l.action_details && <p className="mt-0.5">{l.action_details}</p>}
                </li>
              ))}
            </ul>
          </Section>
          <Section title="Pre & post care messages" icon={MessageSquare} count={-1}>
            <CareDeliveriesList appointmentId={appointmentId} />
          </Section>
        </div>
      </div>
    </div>
  );
};

export default AppointmentDetailPanel;
