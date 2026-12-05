import React, { useMemo, useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { format } from 'date-fns';
import { AlertTriangle, Clock, Search, Send, ShieldCheck, ShieldAlert, Tablet, Loader2 } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { SignaturePad } from '@/components/signature/SignaturePad';
import { supabase } from '@/integrations/supabase/client';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import EntityDetailSheet from '../EntityDetailSheet';
import { ConsentQRGenerator } from '../ConsentQRGenerator';
import {
  useConsentCoverage,
  type ConsentCoverageRow,
  type ConsentRowStatus,
} from '../hooks/useConsentCoverage';
import { cn } from '@/lib/utils';
import { fillConsentText } from '@/lib/consent/fillConsentText';

interface Props { patientId: string; appointmentId?: string | null; }

const STATUS_META: Record<ConsentRowStatus, { label: string; className: string; Icon: React.ElementType }> = {
  signed: { label: 'Signed', className: 'bg-scoring-excellent/10 text-scoring-excellent border-scoring-excellent/30', Icon: ShieldCheck },
  pending: { label: 'Pending signature', className: 'bg-scoring-average/10 text-scoring-average border-scoring-average/30', Icon: Clock },
  missing: { label: 'Not started', className: 'bg-scoring-poor/10 text-scoring-poor border-scoring-poor/30', Icon: AlertTriangle },
  withdrawn: { label: 'Withdrawn', className: 'bg-scoring-poor/10 text-scoring-poor border-scoring-poor/30', Icon: ShieldAlert },
  expired: { label: 'Expired', className: 'bg-muted text-muted-foreground border-border', Icon: ShieldAlert },
};

type Filter = 'all' | 'outstanding' | 'signed';

const ConsentFormsTab: React.FC<Props> = ({ patientId, appointmentId }) => {
  const [detail, setDetail] = useState<any | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');
  const [sendRow, setSendRow] = useState<ConsentCoverageRow | null>(null);
  const [tabletRow, setTabletRow] = useState<ConsentCoverageRow | null>(null);
  const [tabletText, setTabletText] = useState('');
  const [signerName, setSignerName] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [savingSig, setSavingSig] = useState(false);
  const [tabletPeople, setTabletPeople] = useState<{ patient: string | null; clinic: string | null; doctor: string | null; procedure: string | null }>({ patient: null, clinic: null, doctor: null, procedure: null });
  const qc = useQueryClient();

  const { rows, signedCount, pendingCount, missingCount, isLoading, uncoveredProcedures, clinicId } = useConsentCoverage(patientId);
  const [generatingId, setGeneratingId] = useState<string | null>(null);

  // KAN-66: create a consent form on the spot for a procedure that has none.
  const generateFor = async (proc: { id: string; name: string }) => {
    if (!clinicId) { toast.error('This patient is not linked to a clinic yet'); return; }
    setGeneratingId(proc.id);
    try {
      const { data: auth } = await supabase.auth.getUser();
      const { data, error } = await supabase.functions.invoke('ai-generate-consent', {
        body: { procedureName: proc.name },
      });
      if (error) throw error;
      const gen = (data as any)?.data;
      if (!gen) throw new Error((data as any)?.error || 'Consent generation is unavailable right now');
      const { data: tpl, error: tErr } = await supabase.from('consent_templates').insert({
        clinic_id: clinicId,
        doctor_id: auth.user?.id,
        procedure_id: proc.id,
        template_name: gen.template_name || `${proc.name} consent`,
        template_content: gen.template_content,
        signature_requirements: gen.signature_requirements,
        requires_witness: gen.requires_witness,
        is_active: true,
      } as any).select('id').single();
      if (tErr) throw tErr;
      const { error: cErr } = await supabase.from('patient_consents').insert({
        patient_id: patientId, template_id: tpl.id, doctor_id: auth.user?.id,
        consent_status: 'pending', consent_content: gen.template_content, signature_data: '',
      } as any);
      if (cErr) throw cErr;
      toast.success(`Consent form created for ${proc.name}`);
      qc.invalidateQueries({ queryKey: ['patient-consent-coverage', patientId] });
    } catch (e: any) {
      toast.error(e?.message || 'Could not create the consent form');
    } finally {
      setGeneratingId(null);
    }
  };

  const openTablet = async (row: ConsentCoverageRow) => {
    setTabletRow(row); setAgreed(false); setSignerName(''); setTabletText('');
    let text: any = row.consent?.consent_templates?.template_content;
    if (!text && row.templateId) {
      const { data } = await supabase.from('consent_templates').select('template_content, procedure_id').eq('id', row.templateId).maybeSingle();
      text = (data as any)?.template_content;
    }
    // KAN-89: fill in the known patient, clinic, doctor and procedure details.
    const [{ data: patient }, { data: clinic }, { data: auth }] = await Promise.all([
      supabase.from('profiles').select('full_name, phone, gender, birth_date').eq('id', patientId).maybeSingle(),
      clinicId ? supabase.from('clinics').select('clinic_name').eq('id', clinicId).maybeSingle() : Promise.resolve({ data: null } as any),
      supabase.auth.getUser(),
    ]);
    let doctorName: string | null = null;
    let docUser: string | null = null;
    const linkedAppointmentId = row.consent?.appointment_id || appointmentId;
    if (linkedAppointmentId) {
      const { data } = await supabase.from('appointments').select('doctor_id').eq('id', linkedAppointmentId).eq('patient_id', patientId).maybeSingle();
      docUser = data?.doctor_id || null;
    }
    if (!docUser && row.consent?.procedure_session_id) {
      const { data } = await supabase.from('procedure_sessions').select('procedure_bookings(doctor_id)').eq('id', row.consent.procedure_session_id).maybeSingle();
      docUser = (data?.procedure_bookings as { doctor_id?: string } | null)?.doctor_id || null;
    }
    docUser ||= row.consent?.doctor_id || auth.user?.id || null;
    if (docUser) {
      const { data: d } = await supabase.from('doctor_profiles').select('user_id').or(`user_id.eq.${docUser},id.eq.${docUser}`).maybeSingle();
      if (d?.user_id) {
        const { data: profile } = await supabase.from('profiles').select('full_name').eq('id', d.user_id).maybeSingle();
        doctorName = profile?.full_name || null;
      }
    }
    let code: string | null = null;
    if (clinicId) {
      const { data: rel } = await supabase.from('clinic_patient_relationships').select('*').eq('patient_id', patientId).eq('clinic_id', clinicId).maybeSingle();
      code = (rel as any)?.clinic_patient_id || (rel as any)?.patient_code || null;
    }
    const p: any = patient || {};
    const age = p.birth_date ? Math.floor((Date.now() - new Date(p.birth_date).getTime()) / 31557600000) : null;
    const plain = fillConsentText(text || '', {
      patient_name: p.full_name, patient_phone: p.phone, patient_gender: p.gender, patient_age: age, patient_code: code,
      clinic_name: (clinic as any)?.clinic_name, doctor_name: doctorName,
      procedure_name: row.procedureName || row.name, date: format(new Date(), 'dd MMM yyyy'),
    });
    setSignerName(p.full_name || '');
    setTabletPeople({ patient: p.full_name || null, clinic: (clinic as any)?.clinic_name || null, doctor: doctorName, procedure: row.procedureName || null });
    setTabletText(plain || 'No consent text has been added to this form.');
  };

  const saveTabletSignature = async (signatureData: string) => {
    if (!tabletRow?.templateId) return;
    setSavingSig(true);
    try {
      const now = new Date().toISOString();
      const payload: any = {
        consent_status: 'signed', signature_data: signatureData, signature_timestamp: now,
        consent_content: { text: tabletText, signed_by: signerName.trim(), method: 'in_clinic_tablet' },
      };
      if (tabletRow.consent?.id) {
        const { error } = await supabase.from('patient_consents').update(payload).eq('id', tabletRow.consent.id);
        if (error) throw error;
      } else {
        const { data: auth } = await supabase.auth.getUser();
        const { error } = await supabase.from('patient_consents').insert({
          ...payload, patient_id: patientId, template_id: tabletRow.templateId, doctor_id: auth.user?.id,
        });
        if (error) throw error;
      }
      toast.success('Consent signed');
      qc.invalidateQueries({ queryKey: ['patient-consent-coverage', patientId] });
      qc.invalidateQueries({ queryKey: ['patient-procedure-consents', patientId] });
      setTabletRow(null);
    } catch (e: any) {
      toast.error(e?.message || 'Could not save the signature');
    } finally {
      setSavingSig(false);
    }
  };

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (filter === 'signed' && r.status !== 'signed') return false;
      if (filter === 'outstanding' && !['pending', 'missing', 'expired'].includes(r.status)) return false;
      if (q && !`${r.name} ${r.procedureName || ''}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [rows, filter, search, ]);

  if (isLoading) return <div className="text-sm text-muted-foreground">Loading consent forms...</div>;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-lg font-semibold text-foreground">Consents</h3>
        <Badge variant="outline" className={STATUS_META.signed.className}>{signedCount} signed</Badge>
        {pendingCount > 0 && (
          <Badge variant="outline" className={STATUS_META.pending.className}>{pendingCount} pending</Badge>
        )}
        {missingCount > 0 && (
          <Badge variant="outline" className={STATUS_META.missing.className}>{missingCount} not started</Badge>
        )}
      </div>

      {missingCount > 0 && (
        <div className="flex items-start gap-2 rounded-lg border border-scoring-poor/30 bg-scoring-poor/5 p-3">
          <AlertTriangle className="h-4 w-4 text-scoring-poor mt-0.5 shrink-0" />
          <p className="text-sm text-foreground">
            {missingCount === 1 ? '1 consent has' : `${missingCount} consents have`} not been started for this
            patient's procedures. Send them before the treatment.
          </p>
        </div>
      )}

      {uncoveredProcedures.length > 0 && (
        <div className="rounded-lg border border-scoring-average/30 bg-scoring-average/5 p-3 space-y-2">
          <p className="text-sm text-foreground">
            These procedures don't have a consent form yet. Create one now and it will be ready to sign.
          </p>
          <div className="flex flex-wrap gap-2">
            {uncoveredProcedures.map((p) => (
              <Button key={p.id} size="sm" variant="outline" disabled={!!generatingId} onClick={() => generateFor(p)} className="gap-1.5">
                {generatingId === p.id && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {generatingId === p.id ? 'Writing the form… about 30 seconds' : `Generate consent: ${p.name}`}
              </Button>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {([
          { key: 'all', label: `All (${rows.length})` },
          { key: 'outstanding', label: `Outstanding (${pendingCount + missingCount})` },
          { key: 'signed', label: `Signed (${signedCount})` },
        ] as { key: Filter; label: string }[]).map((chip) => (
          <Button
            key={chip.key}
            size="sm"
            variant={filter === chip.key ? 'default' : 'outline'}
            className="rounded-full h-9"
            onClick={() => setFilter(chip.key)}
          >
            {chip.label}
          </Button>
        ))}
        <div className="relative ml-auto w-full sm:w-64">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search consents"
            className="pl-8 h-9"
          />
        </div>
      </div>

      {!visible.length && (
        <p className="text-muted-foreground text-sm">No consent forms match this view.</p>
      )}

      <div className="space-y-2">
        {visible.map((row) => {
          const meta = STATUS_META[row.status];
          const Icon = meta.Icon;
          return (
            <Card key={row.key} className={cn('transition-colors', row.consent && 'cursor-pointer hover:bg-muted/40')}>
              <CardContent className="p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div
                  className="min-w-0 flex items-start gap-3"
                  onClick={() => row.consent && setDetail(row.consent)}
                >
                  <Icon className={cn('h-4 w-4 mt-0.5 shrink-0', meta.className.split(' ')[1])} />
                  <div className="min-w-0">
                    <p className="font-medium truncate">{row.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {[
                        row.procedureName ? `For ${row.procedureName}` : null,
                        row.status === 'signed' && row.signedAt
                          ? `Signed ${format(new Date(row.signedAt), 'dd MMM yyyy')}`
                          : row.createdAt
                            ? `Created ${format(new Date(row.createdAt), 'dd MMM yyyy')}`
                            : 'Never sent',
                        row.witnessName ? `Witness: ${row.witnessName}` : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Badge variant="outline" className={cn('capitalize', meta.className)}>{meta.label}</Badge>
                  {row.status !== 'signed' && row.templateId && (
                    <>
                      <Button size="sm" variant="outline" className="h-9" onClick={() => setSendRow(row)}>
                        <Send className="h-3.5 w-3.5 mr-1.5" />Send link
                      </Button>
                      <Button size="sm" className="h-9" onClick={() => openTablet(row)}>
                        <Tablet className="h-3.5 w-3.5 mr-1.5" />Sign on tablet
                      </Button>
                    </>
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <EntityDetailSheet
        open={!!detail}
        onOpenChange={(o) => !o && setDetail(null)}
        title={detail?.consent_templates?.template_name || 'Consent Form'}
        subtitle={detail?.created_at ? format(new Date(detail.created_at), 'dd MMM yyyy') : ''}
        entity={detail}
        type="consent"
      />

      {sendRow?.templateId && (
        <ConsentQRGenerator
          open
          onClose={() => setSendRow(null)}
          patientId={patientId}
          templateId={sendRow.templateId}
          bookingId="none"
          templateName={sendRow.name}
        />
      )}

      <Dialog open={!!tabletRow} onOpenChange={(o) => !o && setTabletRow(null)}>
        <DialogContent className="max-w-2xl max-h-[92vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{tabletRow?.name}</DialogTitle></DialogHeader>
          <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm rounded-lg border border-border p-3">
            <span className="text-muted-foreground">Patient</span><span className="font-medium">{tabletPeople.patient || '—'}</span>
            <span className="text-muted-foreground">Procedure</span><span className="font-medium">{tabletPeople.procedure || tabletRow?.name || '—'}</span>
            <span className="text-muted-foreground">Doctor</span><span className="font-medium">{tabletPeople.doctor ? `Dr. ${tabletPeople.doctor}` : '—'}</span>
            <span className="text-muted-foreground">Clinic</span><span className="font-medium">{tabletPeople.clinic || '—'}</span>
          </div>
          <p className="text-xs text-muted-foreground">Hand the tablet to the patient. They read the form, confirm their name and sign below.</p>
          <div className="rounded-xl border border-border bg-muted/30 p-4 max-h-[40vh] overflow-y-auto text-sm whitespace-pre-wrap text-foreground">
            {tabletText || 'Loading consent text…'}
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">Patient full name</label>
            <Input className="h-10" value={signerName} onChange={(e) => setSignerName(e.target.value)} placeholder="Type full name" />
          </div>
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-1" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
            I have read and understood this consent and agree to the treatment.
          </label>
          {agreed && signerName.trim() ? (
            <SignaturePad onSave={saveTabletSignature} onCancel={() => setTabletRow(null)} width={560} height={180} title="" description="Patient signature" />
          ) : <p className="text-xs text-muted-foreground">Enter the name and tick the box to sign.</p>}
          {savingSig && <p className="text-xs text-muted-foreground">Saving signature…</p>}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default ConsentFormsTab;
