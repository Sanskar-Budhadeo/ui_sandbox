import React, { useEffect, useMemo, useState } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { FileSignature, Sparkles, Loader2, QrCode, ExternalLink, AlertCircle, CheckCircle2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { StepModalProps } from '@/lib/visitWorkflowStepRegistry';
import { ConsentQRGenerator } from '@/components/patient-profile/ConsentQRGenerator';

interface AppointmentContext {
  procedureId: string | null;
  procedureName: string | null;
  procedureSessionId: string | null;
  doctorId: string | null;
  doctorName: string | null;
  clinicId: string | null;
  clinicName: string | null;
  patientName: string | null;
  patientPhone: string | null;
  appointmentDate: string | null;
}

const fetchContext = async (patientId: string, appointmentId: string): Promise<AppointmentContext> => {
  const { data: appt } = await supabase
    .from('appointments')
    .select('id, doctor_id, clinic_id, appointment_date, procedure_session_id')
    .eq('id', appointmentId)
    .maybeSingle();

  // Patient
  const { data: patient } = await supabase
    .from('profiles')
    .select('full_name, phone')
    .eq('id', patientId)
    .maybeSingle();

  // Procedure (via procedure_bookings linked by appointment or by session)
  let procedureId: string | null = null;
  let procedureName: string | null = null;

  const { data: pbByAppt } = await supabase
    .from('procedure_bookings')
    .select('procedure_id')
    .eq('appointment_id', appointmentId)
    .maybeSingle();
  if (pbByAppt?.procedure_id) procedureId = pbByAppt.procedure_id;

  if (!procedureId && appt?.procedure_session_id) {
    const { data: ps } = await supabase
      .from('procedure_sessions')
      .select('booking_id')
      .eq('id', appt.procedure_session_id)
      .maybeSingle();
    if (ps?.booking_id) {
      const { data: pb } = await supabase
        .from('procedure_bookings')
        .select('procedure_id')
        .eq('id', ps.booking_id)
        .maybeSingle();
      if (pb?.procedure_id) procedureId = pb.procedure_id;
    }
  }

  if (procedureId) {
    const { data: proc } = await supabase
      .from('clinic_procedures')
      .select('procedure_name')
      .eq('id', procedureId)
      .maybeSingle();
    procedureName = proc?.procedure_name ?? null;
  }

  // Doctor name (KAN-89: resolve through profiles)
  let doctorName: string | null = null;
  if (appt?.doctor_id) {
    const { data: doc } = await supabase
      .from('profiles')
      .select('full_name')
      .eq('id', appt.doctor_id)
      .maybeSingle();
    doctorName = doc?.full_name ?? null;

    if (!doctorName) {
      const { data: docProfile } = await supabase
        .from('doctor_profiles')
        .select('id, user_id, profiles(full_name)')
        .eq('id', appt.doctor_id)
        .maybeSingle();
      doctorName = (docProfile as any)?.profiles?.full_name ?? null;
    }
  }

  // Clinic name (KAN-89: column is clinic_name)
  let clinicName: string | null = null;
  if (appt?.clinic_id) {
    const { data: c } = await supabase
      .from('clinics')
      .select('clinic_name')
      .eq('id', appt.clinic_id)
      .maybeSingle();
    clinicName = (c as any)?.clinic_name ?? null;
  }

  return {
    procedureId,
    procedureName,
    procedureSessionId: appt?.procedure_session_id ?? null,
    doctorId: appt?.doctor_id ?? null,
    doctorName,
    clinicId: appt?.clinic_id ?? null,
    clinicName,
    patientName: (patient as any)?.full_name ?? null,
    patientPhone: (patient as any)?.phone ?? null,
    appointmentDate: appt?.appointment_date ?? null,
  };
};

export const ConsentStepModal: React.FC<StepModalProps> = ({ open, onClose, patientId, appointmentId, onCompleted }) => {
  const qc = useQueryClient();
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [qrTarget, setQrTarget] = useState<{ templateId: string; templateName: string } | null>(null);

  const ctxQuery = useQuery({
    queryKey: ['consent-step-ctx', patientId, appointmentId],
    queryFn: () => fetchContext(patientId, appointmentId),
    enabled: open,
  });

  const ctx = ctxQuery.data;

  const templatesQuery = useQuery({
    queryKey: ['consent-step-templates', ctx?.procedureId, patientId, appointmentId],
    queryFn: async () => {
      const byProc = ctx?.procedureId
        ? (await supabase
            .from('consent_templates')
            .select('id, template_name, template_content, signature_requirements, requires_witness')
            .eq('procedure_id', ctx.procedureId)
            .eq('is_active', true)).data || []
        : [];

      // Also pull templates referenced by patient_consents for this appointment
      const { data: pcRows } = await supabase
        .from('patient_consents')
        .select('template_id')
        .eq('patient_id', patientId)
        .eq('appointment_id', appointmentId);
      const extraIds = (pcRows || []).map((r: any) => r.template_id).filter(Boolean);
      let extras: any[] = [];
      if (extraIds.length) {
        const { data } = await supabase
          .from('consent_templates')
          .select('id, template_name, template_content, signature_requirements, requires_witness')
          .in('id', extraIds);
        extras = data || [];
      }
      const map = new Map<string, any>();
      [...byProc, ...extras].forEach((t) => map.set(t.id, t));
      return Array.from(map.values());
    },
    enabled: open && !!ctx,
  });

  const consentsQuery = useQuery({
    queryKey: ['consent-step-records', patientId, appointmentId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('patient_consents')
        .select('id, template_id, consent_status, provider_signature_data')
        .eq('patient_id', patientId)
        .eq('appointment_id', appointmentId);
      if (error) throw error;
      return data || [];
    },
    enabled: open,
    // The patient signs in a separate tab — refresh when focus comes back so the
    // status never sticks on "pending" after a completed signature.
    refetchOnWindowFocus: true,
    staleTime: 0,
  });

  const templates = templatesQuery.data || [];
  const consents = consentsQuery.data || [];
  const consentByTemplate = useMemo(() => {
    const m = new Map<string, any>();
    consents.forEach((c: any) => m.set(c.template_id, c));
    return m;
  }, [consents]);

  // Auto-fire onCompleted when all required consents are signed + co-signed
  useEffect(() => {
    if (!templates.length) return;
    const allDone = templates.every((t) => {
      const r = consentByTemplate.get(t.id);
      return r && r.consent_status === 'signed' && !!r.provider_signature_data;
    });
    if (allDone) onCompleted();
  }, [templates, consentByTemplate, onCompleted]);


  const handleGenerate = async () => {
    if (!ctx?.clinicId) {
      toast.error('Clinic context missing for this appointment');
      return;
    }
    setGenerating(true);
    setGenError(null);
    try {
      // No specific procedure: reuse the clinic's existing general form instead of writing a new copy
      if (!ctx.procedureId) {
        const { data: existing } = await supabase
          .from('consent_templates')
          .select('id, template_content')
          .eq('clinic_id', ctx.clinicId)
          .is('procedure_id', null)
          .eq('is_active', true)
          .order('created_at', { ascending: true })
          .limit(1)
          .maybeSingle();
        if (existing) {
          const { error: cErr } = await supabase.from('patient_consents').insert({
            patient_id: patientId,
            template_id: existing.id,
            doctor_id: ctx.doctorId,
            appointment_id: appointmentId,
            procedure_session_id: ctx?.procedureSessionId ?? null,
            consent_status: 'pending',
            consent_content: existing.template_content,
            signature_data: '',
          });
          if (cErr) throw cErr;
          await Promise.all([templatesQuery.refetch(), consentsQuery.refetch()]);
          toast.success('Consent form ready to sign');
          return;
        }
      }
      const { data, error } = await supabase.functions.invoke('ai-generate-consent', {
        body: {
          procedureName: ctx.procedureName || 'General Procedure',
          patientName: ctx.patientName,
          doctorName: ctx.doctorName,
          clinicName: ctx.clinicName,
          appointmentDate: ctx.appointmentDate,
        },
      });
      if (error) throw error;
      if ((data as any)?.fallback || !(data as any)?.data) {
        throw new Error((data as any)?.error || 'AI generation unavailable');
      }
      const gen = (data as any).data;

      // Insert template
      const { data: newTpl, error: tErr } = await supabase
        .from('consent_templates')
        .insert({
          clinic_id: ctx.clinicId,
          doctor_id: ctx.doctorId,
          procedure_id: ctx.procedureId ?? null,
          template_name: `[AI] ${gen.template_name}`,
          template_content: gen.template_content,
          signature_requirements: gen.signature_requirements,
          requires_witness: gen.requires_witness,
          is_active: true,
        })
        .select('id, template_name, template_content')
        .single();
      if (tErr) throw tErr;


      // Insert pending consent record
      const { error: cErr } = await supabase.from('patient_consents').insert({
        patient_id: patientId,
        template_id: newTpl.id,
        doctor_id: ctx.doctorId,
        appointment_id: appointmentId,
        procedure_session_id: ctx?.procedureSessionId ?? null,
        consent_status: 'pending',
        consent_content: newTpl.template_content,
        signature_data: '',
      });
      if (cErr) throw cErr;

      toast.success('AI consent form generated');
      await Promise.all([templatesQuery.refetch(), consentsQuery.refetch()]);
      qc.invalidateQueries({ queryKey: ['consent-templates'] });
      qc.invalidateQueries({ queryKey: ['patient-consents'] });
    } catch (e: any) {
      setGenError(e.message || 'Failed to generate consent');
      toast.error(e.message || 'Failed to generate consent');
    } finally {
      setGenerating(false);
    }
  };

  const openSignPage = (templateId: string) => {
    const url = `/consent-sign/${patientId}/${templateId}/${appointmentId}`;
    window.open(url, '_blank');
  };

  const loading = ctxQuery.isLoading || templatesQuery.isLoading || consentsQuery.isLoading;
  const hasProcedure = !!ctx?.procedureId;
  const showEmptyGenerate = !loading && templates.length === 0;

  return (
    <DialogPrimitive.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[200] bg-black/80 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content
          className={cn(
            'fixed left-[50%] top-[50%] z-[201] flex flex-col w-full max-w-2xl max-h-[90svh] overflow-y-auto translate-x-[-50%] translate-y-[-50%] gap-4 border bg-background p-6 shadow-lg sm:rounded-lg',
            'data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95',
          )}
        >
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileSignature className="h-4 w-4 text-primary" /> Procedure Consent
            </DialogTitle>
            <DialogDescription>
              {ctx?.procedureName ? `For: ${ctx.procedureName}` : 'Review or generate consent forms for this visit.'}
              {ctx?.clinicName ? ` • ${ctx.clinicName}` : ''}
            </DialogDescription>
          </DialogHeader>

          {loading && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground py-8 justify-center">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading consent details…
            </div>
          )}

          {!loading && !hasProcedure && (
            <div className="rounded-md border border-dashed border-scoring-average/40 bg-scoring-average/5 p-3 flex gap-2 text-xs">
              <AlertCircle className="h-4 w-4 text-scoring-average shrink-0 mt-0.5" />
              <span className="text-muted-foreground">
                No procedure linked to this appointment. A <strong>generic consent</strong> will be generated with patient, doctor, clinic and date filled in.
              </span>
            </div>
          )}

          {showEmptyGenerate && (
            <div className="rounded-md border border-dashed p-6 text-center space-y-3 bg-muted/30">
              <Sparkles className="h-6 w-6 mx-auto text-primary" />
              <div className="text-sm font-medium">
                {hasProcedure ? 'No consent forms mapped to this procedure' : 'No consent form yet for this visit'}
              </div>
              <p className="text-xs text-muted-foreground">
                Generate one automatically with AI. It will include patient name, doctor name, procedure and date — ready to sign.
              </p>
              <Button onClick={handleGenerate} disabled={generating || !ctx?.clinicId} className="gap-2">
                {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                {generating ? 'Generating…' : 'Generate with AI'}
              </Button>
              {genError && (
                <p className="text-xs text-scoring-poor">{genError}</p>
              )}
            </div>
          )}


          {!loading && templates.length > 0 && (
            <div className="space-y-2">
              {templates.map((t: any) => {
                const rec = consentByTemplate.get(t.id);
                const signed = rec?.consent_status === 'signed';
                const cosigned = signed && !!rec?.provider_signature_data;
                const status = cosigned ? 'Completed' : signed ? 'Awaiting doctor co-sign' : rec ? 'Pending patient signature' : 'Not started';
                const tone = cosigned ? 'bg-scoring-excellent/10 text-scoring-excellent' : signed ? 'bg-scoring-good/10 text-scoring-good' : 'bg-scoring-average/10 text-scoring-average';
                return (
                  <div key={t.id} className="border rounded-md p-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate">{t.template_name}</div>
                      <Badge variant="secondary" className={cn('mt-1 text-[10px]', tone)}>{status}</Badge>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Button size="sm" variant="outline" className="gap-1" onClick={() => setQrTarget({ templateId: t.id, templateName: t.template_name })}>
                        <QrCode className="h-3.5 w-3.5" /> QR
                      </Button>
                      <Button size="sm" variant={cosigned ? 'ghost' : 'default'} className="gap-1" onClick={() => openSignPage(t.id)}>
                        {cosigned ? <CheckCircle2 className="h-3.5 w-3.5" /> : <ExternalLink className="h-3.5 w-3.5" />}
                        {cosigned ? 'View' : 'Sign'}
                      </Button>
                    </div>
                  </div>
                );
              })}

              <div className="pt-2">
                <Button variant="outline" size="sm" onClick={handleGenerate} disabled={generating} className="gap-2">
                  {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                  Add another AI-generated consent
                </Button>
                {genError && <p className="text-xs text-scoring-poor mt-2">{genError}</p>}
              </div>
            </div>
          )}

          <div className="flex justify-end pt-2 border-t">
            <Button variant="outline" onClick={onClose}>Close</Button>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>

      {qrTarget && (
        <ConsentQRGenerator
          open={!!qrTarget}
          onClose={() => setQrTarget(null)}
          patientId={patientId}
          templateId={qrTarget.templateId}
          bookingId={appointmentId}
          templateName={qrTarget.templateName}
          patientPhone={ctx?.patientPhone ?? null}
        />
      )}
    </DialogPrimitive.Root>
  );
};

export default ConsentStepModal;
