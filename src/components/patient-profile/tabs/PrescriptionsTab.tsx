import React, { useMemo, useState } from 'react';
import { useTabListControls, TabFilterBar, TabPager, countBy } from '../components/TabListControls';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { format } from 'date-fns';
import { Sun, SunMedium, Moon, Repeat, Plus, Pill, FileText, Printer, Download, MessageCircle, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import {
  printPrescriptionDocument,
  downloadPrescriptionDocument,
  whatsappPrescriptionDocument,
} from '@/lib/prescriptions/prescriptionTemplate';

import EntityDetailSheet from '../EntityDetailSheet';
import { deriveMedicationDates, formatDateShort } from '../utils/medicationDates';
import { useClinic } from '@/hooks/useClinic';

interface Props { patientId: string; appointmentId?: string | null; }

interface FlatMed {
  key: string;
  rxId: string;
  rxNumber?: string | null;
  rxCreatedAt: string;
  med: any;
}

type Slot = 'morning' | 'noon' | 'night';
const medicationName = (m: any) => typeof m === 'string' ? m.trim() : String(m?.name || m?.medicine_name || m?.brand_name || m?.generic_name || m?.drug_name || '').trim();
const medicationKey = (m: any) => medicationName(m)
  .normalize('NFKC')
  .replace(/[\u200B-\u200D\uFEFF]/g, '')
  .replace(/[^\p{L}\p{N}]+/gu, ' ')
  .trim()
  .toLocaleLowerCase();

const slotsOf = (m: any): Slot[] => {
  const f = `${m?.frequency || ''} ${m?.frequency_label || ''} ${m?.timing || ''} ${m?.dose || ''} ${m?.instructions || ''}`.toLowerCase();
  const pat = f.match(/(\d)\s*-\s*(\d)\s*-\s*(\d)/);
  if (pat) {
    const out: Slot[] = [];
    if (pat[1] !== '0') out.push('morning');
    if (pat[2] !== '0') out.push('noon');
    if (pat[3] !== '0') out.push('night');
    return out;
  }
  if (/\b(tds|tid|thrice|three times)\b/.test(f)) return ['morning', 'noon', 'night'];
  if (/\b(bd|bid|twice)\b/.test(f)) return ['morning', 'night'];
  if (/\b(hs|bedtime|night)\b/.test(f)) return ['night'];
  if (/\b(od|once|morning|daily)\b/.test(f)) return ['morning'];
  return [];
};
const SLOT_META: Record<Slot, { label: string; icon: any }> = {
  morning: { label: 'Morning', icon: Sun },
  noon: { label: 'Afternoon', icon: SunMedium },
  night: { label: 'Night', icon: Moon },
};

const PrescriptionsTab: React.FC<Props> = ({ patientId, appointmentId }) => {
  const { clinic } = useClinic();
  const navigate = useNavigate();
  const [detail, setDetail] = useState<any | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const qc = useQueryClient();

  const repeatRx = async (rxId: string, opts?: { silent?: boolean }): Promise<{ newId: string; src: any } | null> => {
    setBusyId(rxId);
    try {
      const { data: auth } = await supabase.auth.getUser();
      const { data: src, error } = await supabase.from('prescriptions').select('*').eq('id', rxId).single();
      if (error || !src) throw error || new Error('Prescription not found');
      const { id, created_at, updated_at, prescription_number, pdf_url, ...rest } = src as any;
      const { data: ins, error: insErr } = await supabase.from('prescriptions').insert({
        ...rest,
        doctor_id: auth.user?.id || rest.doctor_id,
        validity_date: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
        is_active: true,
      } as any).select('id').single();
      if (insErr) throw insErr;
      if (!opts?.silent) toast.success('Prescription repeated for today');
      qc.invalidateQueries({ queryKey: ['patient-prescriptions-tab', patientId] });
      return { newId: (ins as any).id, src };
    } catch (e: any) {
      toast.error(e?.message || 'Could not repeat the prescription');
      return null;
    } finally {
      setBusyId(null);
    }
  };

  const { data: refills } = useQuery({
    queryKey: ['patient-refill-requests', patientId],
    queryFn: async () => {
      const { data } = await (supabase as any).from('prescription_refill_requests')
        .select('*').eq('patient_id', patientId).order('created_at', { ascending: false }).limit(20);
      return (data || []) as any[];
    },
  });
  const pendingRefillFor = (rxId: string) => (refills || []).some(r => r.source_prescription_id === rxId && r.status === 'pending');

  const requestRefill = async (rxId: string, names: string[]) => {
    const rx = (data || []).find((r: any) => r.id === rxId) as any;
    const { error } = await (supabase as any).from('prescription_refill_requests').insert({
      patient_id: patientId, source_prescription_id: rxId, clinic_id: rx?.clinic_id || null, medicine_names: names,
    });
    if (error) return toast.error(error.message);
    toast.success('Refill request sent to the doctor');
    qc.invalidateQueries({ queryKey: ['patient-refill-requests', patientId] });
  };

  const reviewRefill = async (req: any, approve: boolean) => {
    const { data: auth } = await supabase.auth.getUser();
    const upd: any = { status: approve ? 'approved' : 'rejected', reviewed_by: auth.user?.id, reviewed_at: new Date().toISOString() };
    if (approve) {
      const res = await repeatRx(req.source_prescription_id, { silent: true });
      if (!res) return;
      upd.new_prescription_id = res.newId;
      // Auto-schedule the review visit a few days before the new course runs out
      const visit = new Date(Date.now() + 27 * 86400000).toISOString().slice(0, 10);
      if (res.src.clinic_id && res.src.patient_id) {
        const { data: appt, error: aErr } = await supabase.from('appointments').insert({
          clinic_id: res.src.clinic_id, branch_id: (res.src as any)?.prescription_metadata?.branch_id || null,
          doctor_id: auth.user?.id || res.src.doctor_id, patient_id: res.src.patient_id,
          appointment_date: visit, appointment_time: '10:00', notes: 'Follow-up after prescription refill',
        } as any).select('id').single();
        if (aErr) toast.warning(`Refill approved, but the follow-up visit could not be booked: ${aErr.message}`);
        else { upd.follow_up_appointment_id = (appt as any).id; toast.success(`Refill approved · follow-up booked for ${format(new Date(visit), 'dd MMM')}`); }
      } else toast.success('Refill approved');
    } else toast.success('Refill request rejected');
    const { error } = await (supabase as any).from('prescription_refill_requests').update(upd).eq('id', req.id);
    if (error) toast.error(error.message);
    qc.invalidateQueries({ queryKey: ['patient-refill-requests', patientId] });
  };

  const runAction = async (rxId: string, action: 'print' | 'download' | 'whatsapp') => {
    setBusyId(rxId);
    try {
      if (action === 'print') {
        const doc = await printPrescriptionDocument(rxId);
        if (doc.missingBranding.length) {
          toast.info(`Add the clinic ${doc.missingBranding.join(', ')} in Settings for a complete letterhead.`);
        }
      } else if (action === 'download') {
        await downloadPrescriptionDocument(rxId);
        toast.success('Prescription PDF downloaded');
      } else {
        const doc = await whatsappPrescriptionDocument(rxId);
        toast.success(`Prescription sent on WhatsApp${doc.patientName ? ` to ${doc.patientName}` : ''}`);
      }
    } catch (e: any) {
      toast.error(e?.message || 'Could not prepare the prescription');
    } finally {
      setBusyId(null);
    }
  };



  const { data, isLoading } = useQuery({
    queryKey: ['patient-prescriptions-tab', patientId, clinic?.id],
    enabled: !!clinic?.id,
    queryFn: async () => {
      if (!clinic?.id) return [];
      const { data, error } = await supabase
        .from('prescriptions')
        .select('id, created_at, clinic_id, prescription_number, prescription_metadata, medications, prescription_html, source_type, pdf_url')
        .eq('patient_id', patientId)
        .eq('clinic_id', clinic.id)
        .order('created_at', { ascending: false });
      if (error) console.error('[PrescriptionsTab] query error:', error);
      return data || [];
    },
  });

  const flatMeds: FlatMed[] = useMemo(() => {
    const out: FlatMed[] = [];
    (data || []).forEach((rx: any) => {
      if (Array.isArray(rx.medications)) {
        rx.medications.forEach((m: any, i: number) => {
          out.push({
            key: `${rx.id}:${i}`,
            rxId: rx.id,
            rxNumber: rx.prescription_number,
            rxCreatedAt: rx.created_at,
            med: m,
          });
        });
      }
    });
    // Sort by derived start date desc
    return out.sort((a, b) => {
      const da = deriveMedicationDates(a.med, a.rxCreatedAt).startDate?.getTime() || 0;
      const db = deriveMedicationDates(b.med, b.rxCreatedAt).startDate?.getTime() || 0;
      return db - da;
    });
  }, [data]);

  const activeCount = useMemo(
    () => flatMeds.filter(f => deriveMedicationDates(f.med, f.rxCreatedAt).isActive).length,
    [flatMeds]
  );

  const mc = useTabListControls<any>(flatMeds, { getSearchText: (f) => `${f.med?.name || f.med?.medicine_name || ''} ${f.med?.dosage || ''} ${f.rxNumber || ''}`, getStatus: (f: any) => (deriveMedicationDates(f.med, f.rxCreatedAt).isActive ? 'active' : 'past') });
  const rc = useTabListControls<any>(data, { getSearchText: (rx: any) => `${rx.prescription_number || ''} ${Array.isArray(rx.medications) ? rx.medications.map(medicationName).join(' ') : ''}` });

  if (isLoading) return <div className="text-sm text-muted-foreground">Loading prescriptions...</div>;

  const openSourceRx = (rxId: string) => {
    const rx = (data || []).find((r: any) => r.id === rxId);
    if (rx) setDetail(rx);
  };

  const fmtFreq = (m: any) => {
    const parts: string[] = [];
    if (m.frequency_label) parts.push(m.frequency_label);
    if (m.frequency && m.frequency !== m.frequency_label) parts.push(`(${m.frequency})`);
    if (m.timing) parts.push(`· ${m.timing}`);
    return parts.join(' ') || m.dose || '—';
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-foreground">
          Medications <span className="text-muted-foreground font-normal">({flatMeds.length} total · {activeCount} active)</span>
        </h3>
        <Button
          size="sm"
          onClick={() => navigate(`/doctor/case-sheet/${patientId}${appointmentId ? `?appointmentId=${appointmentId}` : ''}`)}
        >
          <Plus className="h-4 w-4 mr-1" />
          New Prescription
        </Button>
      </div>

      {(() => {
        const seen = new Set<string>();
        const active = flatMeds.filter(f => {
          if (!deriveMedicationDates(f.med, f.rxCreatedAt).isActive) return false;
          const k = medicationKey(f.med);
          if (!k || seen.has(k)) return false;
          seen.add(k);
          return true;
        });
        const asDirected = active.filter(f => slotsOf(f.med).length === 0);
        const latestRx = data?.[0];
        return (
          <div className="rounded-2xl border border-primary/20 bg-accent/40 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-sm font-semibold text-foreground">Active Daily Regimen</div>
                <div className="text-xs text-muted-foreground">{active.length ? `${active.length} medicine${active.length > 1 ? 's' : ''} currently taken` : 'No active medicines'}</div>
              </div>
              {latestRx && (
                <Button size="sm" variant="outline" disabled={busyId === latestRx.id} onClick={() => repeatRx(latestRx.id)}>
                  {busyId === latestRx.id ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Repeat className="h-4 w-4 mr-1" />}
                  Repeat last Rx
                </Button>
              )}
            </div>
            {active.length > 0 && (
              <div className="grid gap-2 sm:grid-cols-3">
                {(['morning', 'noon', 'night'] as Slot[]).map(slot => {
                  const Icon = SLOT_META[slot].icon;
                  const meds = active.filter(f => slotsOf(f.med).includes(slot));
                  return (
                    <div key={slot} className="rounded-xl bg-card border border-border p-3">
                      <div className="flex items-center gap-1.5 text-xs font-medium text-primary mb-2"><Icon className="h-3.5 w-3.5" />{SLOT_META[slot].label}</div>
                      {meds.length ? meds.map(f => (
                        <div key={f.key} className="text-sm text-foreground truncate">{f.med.name || f.med.medicine_name}<span className="text-xs text-muted-foreground"> {f.med.dosage || f.med.dose || ''}</span></div>
                      )) : <div className="text-xs text-muted-foreground">—</div>}
                    </div>
                  );
                })}
              </div>
            )}
            {asDirected.length > 0 && (
              <div className="text-xs text-muted-foreground">
                As directed: {asDirected.map(f => medicationName(f.med)).join(', ')}
              </div>
            )}
            {active.length > 0 && (() => {
              const today = new Date(); today.setHours(0, 0, 0, 0);
              const rows = active.map(f => {
                const { endDate } = deriveMedicationDates(f.med, f.rxCreatedAt);
                const refill = endDate ? new Date(endDate.getTime() - 3 * 86400000) : null;
                const daysLeft = endDate ? Math.ceil((endDate.getTime() - today.getTime()) / 86400000) : null;
                return { f, endDate, refill, daysLeft };
              });
              const dueSoon = rows.filter(r => r.daysLeft !== null && r.daysLeft <= 7);
              const dueByRx = dueSoon.reduce<Record<string, string[]>>((acc, r) => { (acc[r.f.rxId] ||= []).push(medicationName(r.f.med)); return acc; }, {});
              return (
                <>
                  <div className="rounded-xl bg-card border border-border overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-muted/40 text-xs text-muted-foreground">
                        <tr><th className="text-left p-2">Medicine</th><th className="text-left p-2">When</th><th className="text-left p-2">Frequency</th><th className="text-left p-2">Duration</th><th className="text-left p-2">Days left</th><th className="text-left p-2">Next refill</th></tr>
                      </thead>
                      <tbody>
                        {rows.map(({ f, refill, daysLeft }) => (
                          <tr key={f.key} className="border-t border-border">
                            <td className="p-2 font-medium">{medicationName(f.med)}</td>
                            <td className="p-2"><div className="flex gap-1">{slotsOf(f.med).length ? slotsOf(f.med).map(s => { const I = SLOT_META[s].icon; return <span key={s} className="inline-flex items-center gap-1 rounded-full bg-primary/10 text-primary px-2 py-0.5 text-[11px]"><I className="h-3 w-3" />{SLOT_META[s].label}</span>; }) : <span className="text-xs text-muted-foreground">As directed</span>}</div></td>
                            <td className="p-2 text-xs">{fmtFreq(f.med)}</td>
                            <td className="p-2 text-xs">{f.med.duration || 'Ongoing'}</td>
                            <td className={`p-2 text-xs ${daysLeft !== null && daysLeft <= 7 ? 'text-scoring-average font-medium' : ''}`}>{daysLeft === null ? '—' : daysLeft <= 0 ? 'Finished' : `${daysLeft} d`}</td>
                            <td className="p-2 text-xs">{refill ? format(refill, 'dd MMM yyyy') : '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {Object.entries(dueByRx).map(([rxId, names]) => (
                    <div key={rxId} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-scoring-average/40 bg-scoring-average/10 p-3">
                      <div className="text-sm"><span className="font-medium text-foreground">Refill due soon:</span> <span className="text-muted-foreground">{names.join(', ')}</span></div>
                      {pendingRefillFor(rxId)
                        ? <Badge variant="outline" className="text-xs">Awaiting doctor approval</Badge>
                        : <Button size="sm" variant="outline" onClick={() => requestRefill(rxId, names)}><Repeat className="h-4 w-4 mr-1" />Request refill</Button>}
                    </div>
                  ))}
                </>
              );
            })()}
          </div>
        );
      })()}

      {(refills || []).length > 0 && (
        <div className="rounded-2xl border border-border bg-card p-4 space-y-2">
          <div className="text-sm font-semibold text-foreground">Refill requests</div>
          {(refills || []).map((r: any) => (
            <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2 first:border-0 first:pt-0">
              <div className="text-sm">
                <div className="text-foreground">{(r.medicine_names || []).join(', ') || 'Prescription refill'}</div>
                <div className="text-xs text-muted-foreground">Requested {format(new Date(r.created_at), 'dd MMM yyyy')}{r.follow_up_appointment_id ? ' · follow-up visit booked' : ''}</div>
              </div>
              {r.status === 'pending' ? (
                <div className="flex gap-1">
                  <Button size="sm" disabled={busyId === r.source_prescription_id} onClick={() => reviewRefill(r, true)}>Approve & repeat</Button>
                  <Button size="sm" variant="ghost" onClick={() => reviewRefill(r, false)}>Reject</Button>
                </div>
              ) : (
                <Badge variant="outline" className={`text-xs capitalize ${r.status === 'approved' ? 'text-scoring-excellent border-scoring-excellent/30' : 'text-scoring-poor border-scoring-poor/30'}`}>{r.status}</Badge>
              )}
            </div>
          ))}
        </div>
      )}

      <Tabs defaultValue="medications">
        <TabsList>
          <TabsTrigger value="medications" className="gap-1.5">
            <Pill className="h-3.5 w-3.5" /> Medications
          </TabsTrigger>
          <TabsTrigger value="prescriptions" className="gap-1.5">
            <FileText className="h-3.5 w-3.5" /> Prescriptions ({data?.length || 0})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="medications" className="mt-4 space-y-3">
          <TabFilterBar search={mc.search} onSearch={mc.setSearch} placeholder="Search medicine" status={mc.status} onStatus={mc.setStatus} statusOptions={[{value:'active',label:'Active'},{value:'past',label:'Past'}]} counts={countBy(flatMeds, (f: any) => (deriveMedicationDates(f.med, f.rxCreatedAt).isActive ? 'active' : 'past'))} />
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Medicine</TableHead>
                <TableHead>Dosage</TableHead>
                <TableHead>Frequency</TableHead>
                <TableHead>Start</TableHead>
                <TableHead>End</TableHead>
                <TableHead>Duration</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Source Rx</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {mc.paginatedData.map(({ key, rxId, rxNumber, rxCreatedAt, med }) => {
                const { startDate, endDate, isOngoing, isActive } = deriveMedicationDates(med, rxCreatedAt);
                return (
                  <TableRow key={key} className="hover:bg-muted/40">
                    <TableCell className="text-sm">
                      <div className="font-medium">{med.name || med.medicine_name || '—'}</div>
                      {med.strength && <div className="text-xs text-muted-foreground">{med.strength}</div>}
                    </TableCell>
                    <TableCell className="text-sm">{med.dosage || med.dose || '—'}</TableCell>
                    <TableCell className="text-xs">{fmtFreq(med)}</TableCell>
                    <TableCell className="text-sm">{formatDateShort(startDate)}</TableCell>
                    <TableCell className="text-sm">
                      {endDate ? formatDateShort(endDate) : <span className="text-muted-foreground italic">Ongoing</span>}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">{med.duration || '—'}</TableCell>
                    <TableCell>
                      {isActive ? (
                        <Badge variant="outline" className="bg-scoring-excellent/10 text-scoring-excellent border-scoring-excellent/30 text-xs">Active</Badge>
                      ) : isOngoing ? (
                        <Badge variant="outline" className="bg-scoring-average/10 text-scoring-average border-scoring-average/30 text-xs">Ongoing</Badge>
                      ) : (
                        <Badge variant="outline" className="bg-muted text-muted-foreground text-xs">Completed</Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      <Button variant="link" size="sm" className="h-auto p-0 text-xs" onClick={() => openSourceRx(rxId)}>
                        {rxNumber || format(new Date(rxCreatedAt), 'dd MMM yyyy')}
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
              {!mc.filtered.length && (
                <TableRow><TableCell colSpan={8} className="text-center text-muted-foreground py-8">No medications recorded</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
          <TabPager currentPage={mc.currentPage} pageSize={mc.pageSize} totalItems={mc.totalItems} onPageChange={mc.setCurrentPage} />
        </TabsContent>

        <TabsContent value="prescriptions" className="mt-4 space-y-3">
          <TabFilterBar search={rc.search} onSearch={rc.setSearch} placeholder="Search Rx # or medicine" />
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Rx #</TableHead>
                <TableHead>Medications</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rc.paginatedData.map((rx: any) => (
                <TableRow
                  key={rx.id}
                  className="cursor-pointer hover:bg-muted/40"
                  onClick={() => setDetail(rx)}
                >
                  <TableCell className="text-sm">{format(new Date(rx.created_at), 'dd MMM yyyy')}</TableCell>
                  <TableCell className="text-sm font-medium">{rx.prescription_number || '-'}</TableCell>
                  <TableCell className="text-sm max-w-xs truncate">
                    {Array.isArray(rx.medications) ? rx.medications.map(medicationName).filter(Boolean).join(', ') : '-'}
                  </TableCell>
                  <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                    <div className="flex items-center justify-end gap-1">
                      <Button variant="ghost" size="sm" className="h-9 px-2" disabled={busyId === rx.id} onClick={(e) => { e.stopPropagation(); repeatRx(rx.id); }} title="Repeat this prescription">
                        <Repeat className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-9 px-2"
                        disabled={busyId === rx.id}
                        onClick={() => runAction(rx.id, 'print')}
                        title="Print prescription"
                      >
                        <Printer className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-9 px-2"
                        disabled={busyId === rx.id}
                        onClick={() => runAction(rx.id, 'download')}
                        title="Download PDF"
                      >
                        <Download className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-9 px-2 text-scoring-excellent"
                        disabled={busyId === rx.id}
                        onClick={() => runAction(rx.id, 'whatsapp')}
                        title="Send on WhatsApp"
                      >
                        {busyId === rx.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <MessageCircle className="h-4 w-4" />}
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {!rc.filtered.length && (
                <TableRow><TableCell colSpan={4} className="text-center text-muted-foreground py-8">No prescriptions found</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
          <TabPager currentPage={rc.currentPage} pageSize={rc.pageSize} totalItems={rc.totalItems} onPageChange={rc.setCurrentPage} />
        </TabsContent>

      </Tabs>

      <EntityDetailSheet
        open={!!detail}
        onOpenChange={(o) => !o && setDetail(null)}
        title={detail?.prescription_number ? `Rx ${detail.prescription_number}` : 'Prescription'}
        subtitle={detail?.created_at ? format(new Date(detail.created_at), 'dd MMM yyyy') : ''}
        entity={detail}
        type="prescription"
      />
    </div>
  );
};

export default PrescriptionsTab;
