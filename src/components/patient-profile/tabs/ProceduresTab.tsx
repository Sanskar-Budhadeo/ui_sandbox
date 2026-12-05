import React, { useState } from 'react';
import { useTabListControls, TabFilterBar, TabPager, countBy } from '../components/TabListControls';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { format } from 'date-fns';
import { QrCode, Eye, FileCheck, FileClock, Clock, CheckCircle, Circle, Plus } from 'lucide-react';
import { ConsentQRGenerator } from '../ConsentQRGenerator';
import { ConsentViewer } from '../ConsentViewer';
import { SessionPhotoGallery } from '../SessionPhotoGallery';
import { TherapistSignaturePad } from '../TherapistSignaturePad';

interface Props { patientId: string; appointmentId?: string | null; }

const ProceduresTab: React.FC<Props> = ({ patientId }) => {
  const navigate = useNavigate();
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [qrState, setQrState] = useState<{ open: boolean; templateId: string; templateName: string; bookingId: string }>({
    open: false, templateId: '', templateName: '', bookingId: '',
  });
  const [viewConsent, setViewConsent] = useState<any>(null);
  const qc = useQueryClient();
  const [logFor, setLogFor] = useState<any | null>(null);
  const [logNotes, setLogNotes] = useState('');
  const [logTherapist, setLogTherapist] = useState('');
  const [logSaving, setLogSaving] = useState(false);

  const saveLog = async () => {
    if (!logFor) return;
    setLogSaving(true);
    try {
      const now = new Date().toISOString();
      const { data: sess } = await supabase
        .from('procedure_sessions')
        .select('id, session_number, status')
        .eq('booking_id', logFor.id)
        .neq('status', 'completed')
        .order('session_number', { ascending: true })
        .limit(1);
      if (sess && sess[0]) {
        const { error } = await supabase.from('procedure_sessions').update({
          status: 'completed', completed_at: now,
          session_notes: logNotes || null, therapist_name: logTherapist || null,
        } as any).eq('id', sess[0].id);
        if (error) throw error;
      } else {
        // No pre-created session row — create one so the log table reflects it
        const { error } = await supabase.from('procedure_sessions').insert({
          booking_id: logFor.id, session_number: (logFor.completed_sessions || 0) + 1,
          scheduled_date: now.slice(0, 10), status: 'completed', completed_at: now,
          session_notes: logNotes || null, therapist_name: logTherapist || null,
        } as any);
        if (error) throw error;
      }
      const done = Math.min((logFor.completed_sessions || 0) + 1, logFor.total_sessions || 9999);
      const upd: any = { completed_sessions: done };
      if (logFor.total_sessions && done >= logFor.total_sessions) upd.booking_status = 'completed';
      const { error: bErr } = await supabase.from('procedure_bookings').update(upd).eq('id', logFor.id);
      if (bErr) throw bErr;
      toast.success(`Session ${done} logged`);
      qc.invalidateQueries({ queryKey: ['patient-procedures-tab', patientId] });
      qc.invalidateQueries({ queryKey: ['session-signatures'] });
      setLogFor(null); setLogNotes(''); setLogTherapist('');
    } catch (e: any) {
      toast.error(e?.message || 'Could not log the session');
    } finally {
      setLogSaving(false);
    }
  };

  const { data: procedures, isLoading, error } = useQuery({
    queryKey: ['patient-procedures-tab', patientId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('procedure_bookings')
        .select('id, procedure_id, booking_status, total_sessions, completed_sessions, created_at, start_date, end_date, clinic_procedures(procedure_name)')
        .eq('patient_id', patientId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
  });

  const procedureIds = procedures?.map((p: any) => p.procedure_id).filter(Boolean) || [];
  const { data: consentTemplates } = useQuery({
    queryKey: ['procedure-consent-templates', procedureIds],
    queryFn: async () => {
      if (!procedureIds.length) return [];
      const { data } = await supabase
        .from('consent_templates')
        .select('id, template_name, procedure_id')
        .in('procedure_id', procedureIds)
        .eq('is_active', true);
      return data || [];
    },
    enabled: procedureIds.length > 0,
  });

  const { data: patientConsents } = useQuery({
    queryKey: ['patient-procedure-consents', patientId],
    queryFn: async () => {
      const { data } = await supabase
        .from('patient_consents')
        .select('id, template_id, consent_status, signature_data, signature_timestamp, consent_content, witness_name, witness_signature_data, created_at')
        .eq('patient_id', patientId);
      return data || [];
    },
  });

  const { data: patientProfile } = useQuery({
    queryKey: ['patient-phone-for-qr', patientId],
    queryFn: async () => {
      const { data } = await supabase.from('profiles').select('phone, full_name').eq('id', patientId).single();
      return data;
    },
  });

  // Fetch sessions for expanded booking
  const { data: expandedSessions } = useQuery({
    queryKey: ['session-signatures', expandedId],
    queryFn: async () => {
      if (!expandedId) return [];
      const { data } = await supabase
        .from('procedure_sessions')
        .select('id, session_number, scheduled_date, completed_at, status, therapist_signature_data, therapist_name, therapist_signed_at, before_photo_url, after_photo_url, session_notes')
        .eq('booking_id', expandedId)
        .order('session_number', { ascending: true });
      return data || [];
    },
    enabled: !!expandedId,
  });

  const getTemplatesForProcedure = (procedureId: string | null) => {
    if (!procedureId || !consentTemplates) return [];
    return consentTemplates.filter((t: any) => t.procedure_id === procedureId);
  };

  const getConsentStatus = (templateId: string) => {
    return patientConsents?.find((c: any) => c.template_id === templateId);
  };

  const getConsentSummary = (procedureId: string | null) => {
    const templates = getTemplatesForProcedure(procedureId);
    if (!templates.length) return null;
    const signed = templates.filter((t: any) => getConsentStatus(t.id)?.consent_status === 'signed').length;
    return { total: templates.length, signed };
  };

  const getSessionStatusIcon = (status: string | null) => {
    switch (status) {
      case 'completed': return <CheckCircle className="h-3.5 w-3.5 text-scoring-excellent" />;
      case 'in_progress': return <Clock className="h-3.5 w-3.5 text-scoring-average" />;
      default: return <Circle className="h-3.5 w-3.5 text-muted-foreground" />;
    }
  };

  const c = useTabListControls<any>(procedures, { getSearchText: (p) => p.clinic_procedures?.procedure_name || '', getStatus: (p: any) => p.booking_status });

  if (isLoading) return <div className="text-sm text-muted-foreground">Loading procedures...</div>;
  if (error) return <div className="text-sm text-scoring-poor">Failed to load procedures: {(error as any)?.message}</div>;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-foreground">Procedures ({procedures?.length || 0})</h3>
        <Button
          size="sm"
          onClick={() => navigate(`/clinic-admin/appointments?patientId=${patientId}`)}
        >
          <Plus className="h-4 w-4 mr-1" />
          New Procedure
        </Button>
      </div>
      {(() => {
        const list = procedures || [];
        const active = list.filter((p: any) => (p.completed_sessions || 0) < (p.total_sessions || 0) && !['cancelled', 'completed'].includes(p.booking_status)).length;
        const done = list.reduce((a: number, p: any) => a + Math.min(p.completed_sessions || 0, p.total_sessions || (p.completed_sessions || 0)), 0);
        const left = list.reduce((a: number, p: any) => a + Math.max(0, (p.total_sessions || 0) - (p.completed_sessions || 0)), 0);
        const pendingConsent = list.filter((p: any) => { const cs = getConsentSummary(p.procedure_id); return cs && cs.signed < cs.total; }).length;
        const cards = [
          { label: 'Active courses', value: active, warn: false },
          { label: 'Sessions done', value: done, warn: false },
          { label: 'Sessions left', value: left, warn: false },
          { label: 'Consent pending', value: pendingConsent, warn: pendingConsent > 0 },
        ];
        return (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {cards.map(k => (
              <div key={k.label} className={`rounded-xl border p-3 ${k.warn ? 'border-scoring-average/40 bg-scoring-average/10' : 'border-border bg-card'}`}>
                <div className="text-xs text-muted-foreground">{k.label}</div>
                <div className={`text-xl font-semibold ${k.warn ? 'text-scoring-average' : 'text-foreground'}`}>{k.value}</div>
              </div>
            ))}
          </div>
        );
      })()}
      <TabFilterBar search={c.search} onSearch={c.setSearch} placeholder="Search procedure" status={c.status} onStatus={c.setStatus} statusOptions={Object.keys(countBy(procedures, (p: any) => p.booking_status)).filter(k => k && k !== 'all').map(k => ({ value: k, label: k.replace(/_/g, ' ') }))} counts={countBy(procedures, (p: any) => p.booking_status)} />
      <div className="grid gap-3 md:grid-cols-2">
        {c.paginatedData.map((proc: any) => {
          const consentSummary = getConsentSummary(proc.procedure_id);
          const total = proc.total_sessions || 0, done = total ? Math.min(proc.completed_sessions || 0, total) : (proc.completed_sessions || 0);
          const pct = total ? Math.min(100, Math.round((done / total) * 100)) : 0;
          const canLog = done < total && proc.booking_status !== 'cancelled';
          return (
            <div key={proc.id} className="rounded-2xl border border-border bg-card p-4 space-y-3 hover:border-primary/40 transition-colors">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-semibold text-foreground truncate">{proc.clinic_procedures?.procedure_name ?? '—'}</div>
                  <div className="text-xs text-muted-foreground">
                    Started {format(new Date(proc.start_date || proc.created_at), 'dd MMM yyyy')}
                  </div>
                </div>
                <Badge variant="outline" className="text-xs capitalize shrink-0">{proc.booking_status?.replace(/_/g, ' ')}</Badge>
              </div>
              <div className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-muted-foreground">{done} of {total} sessions</span>
                  <span className="font-medium text-foreground">{pct}%</span>
                </div>
                <div className="h-2 w-full rounded-full bg-muted overflow-hidden"><div className="h-full bg-primary transition-all" style={{ width: `${pct}%` }} /></div>
              </div>
              <div className="flex items-center justify-between gap-2">
                {consentSummary ? (
                  consentSummary.signed === consentSummary.total
                    ? <span className="text-xs text-scoring-excellent inline-flex items-center gap-1"><FileCheck className="h-3.5 w-3.5" />Consent signed</span>
                    : <span className="text-xs text-scoring-average inline-flex items-center gap-1"><FileClock className="h-3.5 w-3.5" />Consent {consentSummary.signed}/{consentSummary.total}</span>
                ) : <span className="text-xs text-muted-foreground">No consent needed</span>}
                <div className="flex gap-2">
                  <Button size="sm" variant="ghost" className="h-8" onClick={() => setExpandedId(proc.id)}>
                    <Eye className="h-3.5 w-3.5 mr-1" />Session log
                  </Button>
                  {canLog ? (
                    <Button size="sm" className="h-8" onClick={() => setLogFor(proc)}>
                      <Plus className="h-3.5 w-3.5 mr-1" />Log Session
                    </Button>
                  ) : <span className="text-xs text-scoring-excellent inline-flex items-center gap-1"><CheckCircle className="h-3.5 w-3.5" />Done</span>}
                </div>
              </div>
            </div>
          );
        })}
        {!c.filtered.length && (
          <div className="md:col-span-2 text-center text-sm text-muted-foreground py-8 rounded-2xl border border-dashed border-border">No procedures found</div>
        )}
      </div>
      <TabPager currentPage={c.currentPage} pageSize={c.pageSize} totalItems={c.totalItems} onPageChange={c.setCurrentPage} />

      {(() => {
        const proc: any = procedures?.find((p: any) => p.id === expandedId);
        const consentSummary = proc ? getConsentSummary(proc.procedure_id) : null;
        const templates = proc ? getTemplatesForProcedure(proc.procedure_id) : [];
        return (
          <Sheet open={!!proc} onOpenChange={(o) => !o && setExpandedId(null)}>
            <SheetContent className="w-full sm:max-w-3xl overflow-y-auto">
              {proc && (
                <div className="space-y-5">
                  <SheetHeader>
                    <SheetTitle>{proc.clinic_procedures?.procedure_name ?? 'Procedure'}</SheetTitle>
                    <p className="text-xs text-muted-foreground">{Math.min(proc.completed_sessions || 0, proc.total_sessions || (proc.completed_sessions || 0))} of {proc.total_sessions || 0} sessions done</p>
                  </SheetHeader>
                  {templates.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Linked Consent Forms</p>
                      {templates.map((tmpl: any) => {
                        const consent = getConsentStatus(tmpl.id);
                        const isSigned = consent?.consent_status === 'signed';
                        return (
                          <div key={tmpl.id} className="flex items-center justify-between py-1.5 border-b border-border last:border-0">
                            <div className="flex items-center gap-2">
                              {isSigned ? <FileCheck className="h-4 w-4 text-scoring-excellent" /> : <FileClock className="h-4 w-4 text-scoring-average" />}
                              <span className="text-sm">{tmpl.template_name}</span>
                              {isSigned && consent?.signature_timestamp && (
                                <span className="text-xs text-muted-foreground">Signed {format(new Date(consent.signature_timestamp), 'dd MMM yyyy')}</span>
                              )}
                            </div>
                            {isSigned ? (
                              <Button size="sm" variant="ghost" onClick={() => setViewConsent({
                                id: consent.id, consent_status: consent.consent_status, signature_data: consent.signature_data,
                                signature_timestamp: consent.signature_timestamp, consent_content: consent.consent_content,
                                witness_name: consent.witness_name, witness_signature: consent.witness_signature_data,
                                template_name: tmpl.template_name, patient_name: patientProfile?.full_name,
                              })}><Eye className="h-3.5 w-3.5 mr-1" />View</Button>
                            ) : (
                              <Button size="sm" variant="outline" onClick={() => setQrState({ open: true, templateId: tmpl.id, templateName: tmpl.template_name, bookingId: proc.id })}>
                                <QrCode className="h-3.5 w-3.5 mr-1" />Send QR
                              </Button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Session Log</p>
                    {expandedSessions && expandedSessions.length > 0 ? (
                      <div className="rounded-xl border border-border bg-card overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead className="bg-muted/40 text-xs text-muted-foreground">
                            <tr>
                              <th className="text-left p-2">#</th>
                              <th className="text-left p-2">Date</th>
                              <th className="text-left p-2">Status</th>
                              <th className="text-left p-2">Therapist</th>
                              <th className="text-left p-2">Before / After</th>
                              <th className="text-left p-2">Consent</th>
                              <th className="text-left p-2">Notes</th>
                            </tr>
                          </thead>
                          <tbody>
                            {expandedSessions.map((s: any) => {
                              const d = s.completed_at || s.scheduled_date;
                              const consentOk = !consentSummary || consentSummary.signed === consentSummary.total;
                              return (
                                <tr key={s.id} className="border-t border-border">
                                  <td className="p-2 font-medium">{s.session_number}</td>
                                  <td className="p-2 whitespace-nowrap">{d ? format(new Date(d), 'dd MMM yyyy') : '—'}</td>
                                  <td className="p-2"><span className="inline-flex items-center gap-1">{getSessionStatusIcon(s.status)}<span className="capitalize text-xs">{s.status?.replace(/_/g, ' ') || 'scheduled'}</span></span></td>
                                  <td className="p-2">{s.therapist_name || <span className="text-muted-foreground">—</span>}{s.therapist_signed_at && <span className="block text-[11px] text-scoring-excellent">Signed</span>}</td>
                                  <td className="p-2">
                                    <div className="flex gap-1">
                                      {[s.before_photo_url, s.after_photo_url].map((u: string | null, i: number) => u ? (
                                        <a key={i} href={u} target="_blank" rel="noreferrer">
                                          <img src={u} alt={i ? 'After' : 'Before'} className="h-9 w-9 rounded-md object-cover border border-border" />
                                        </a>
                                      ) : (
                                        <div key={i} className="h-9 w-9 rounded-md border border-dashed border-border grid place-items-center text-[10px] text-muted-foreground">{i ? 'After' : 'Before'}</div>
                                      ))}
                                    </div>
                                  </td>
                                  <td className="p-2">
                                    {!consentSummary ? <span className="text-xs text-muted-foreground">Not needed</span>
                                      : consentOk ? <span className="text-xs text-scoring-excellent inline-flex items-center gap-1"><FileCheck className="h-3 w-3" />Signed</span>
                                      : <span className="text-xs text-scoring-average inline-flex items-center gap-1"><FileClock className="h-3 w-3" />Pending</span>}
                                  </td>
                                  <td className="p-2 text-xs text-muted-foreground max-w-[220px] truncate" title={s.session_notes || ''}>{s.session_notes || '—'}</td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    ) : <p className="text-xs text-muted-foreground">No sessions logged yet.</p>}
                  </div>

                  <SessionPhotoGallery bookingId={proc.id} />

                  {expandedSessions && expandedSessions.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Therapist Sign-off</p>
                      {expandedSessions.map((s: any) => (
                        <TherapistSignaturePad key={s.id} session={s} bookingId={proc.id} />
                      ))}
                    </div>
                  )}
                </div>
              )}
            </SheetContent>
          </Sheet>
        );
      })()}

      <ConsentQRGenerator
        open={qrState.open}
        onClose={() => setQrState(prev => ({ ...prev, open: false }))}
        patientId={patientId}
        templateId={qrState.templateId}
        bookingId={qrState.bookingId}
        templateName={qrState.templateName}
        patientPhone={patientProfile?.phone}
      />

      <ConsentViewer open={!!viewConsent} onClose={() => setViewConsent(null)} consent={viewConsent} />
      <Sheet open={!!logFor} onOpenChange={(o) => !o && setLogFor(null)}>
        <SheetContent className="w-full sm:max-w-md space-y-4">
          <SheetHeader>
            <SheetTitle>Log Session</SheetTitle>
          </SheetHeader>
          {logFor && (
            <>
              <div className="rounded-xl border border-border bg-card p-3">
                <div className="text-sm font-medium text-foreground">{logFor.clinic_procedures?.procedure_name}</div>
                <div className="text-xs text-muted-foreground">Logging session {(logFor.completed_sessions || 0) + 1} of {logFor.total_sessions || 0}</div>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">Done by (therapist / doctor)</label>
                <Input className="h-10" value={logTherapist} onChange={(e) => setLogTherapist(e.target.value)} placeholder="Name" />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">Session notes</label>
                <Textarea rows={5} value={logNotes} onChange={(e) => setLogNotes(e.target.value)} placeholder="Settings used, skin response, next steps…" />
              </div>
              <p className="text-xs text-muted-foreground">Photos and signature can be added from the expanded procedure row after saving.</p>
              <Button className="w-full h-10" disabled={logSaving} onClick={saveLog}>{logSaving ? 'Saving…' : 'Mark session done'}</Button>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
};

export default ProceduresTab;
