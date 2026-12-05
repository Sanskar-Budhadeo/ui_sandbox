import { loadClinicConsents } from '@/lib/patients/clinicConsents';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import QRCode from 'qrcode';
import { ShieldCheck, QrCode, Pen, Check, AlertTriangle, RefreshCw, Plus, Eraser, Trash2, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { supabase } from '@/integrations/supabase/client';

interface ConsentTabProps {
  patientId: string;
  patientName: string;
  doctorId: string;
  appointmentId?: string | null;
  procedureSessionId?: string | null;
  procedureId?: string | null;
  procedureName?: string | null;
  clinicId?: string | null;
}

type ConsentRow = {
  id: string;
  template_id: string;
  consent_status: 'pending' | 'signed' | 'withdrawn' | 'expired';
  signature_data: string | null;
  provider_signature_data: string | null;
  provider_signed_by: string | null;
  provider_signed_at: string | null;
  signature_timestamp: string | null;
  template?: { template_name: string; template_content: any } | null;
};

type TemplateRow = {
  id: string;
  template_name: string;
  template_content: any;
  procedure_id: string | null;
  signature_requirements?: any;
};

const SignaturePad: React.FC<{ onChange: (dataUrl: string | null) => void }> = ({ onChange }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);

  const start = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = canvasRef.current!;
    drawing.current = true;
    const rect = c.getBoundingClientRect();
    const ctx = c.getContext('2d')!;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#0f172a';
    ctx.beginPath();
    ctx.moveTo(e.clientX - rect.left, e.clientY - rect.top);
  };
  const move = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return;
    const c = canvasRef.current!;
    const rect = c.getBoundingClientRect();
    const ctx = c.getContext('2d')!;
    ctx.lineTo(e.clientX - rect.left, e.clientY - rect.top);
    ctx.stroke();
  };
  const end = () => {
    if (!drawing.current) return;
    drawing.current = false;
    onChange(canvasRef.current!.toDataURL('image/png'));
  };
  const clear = () => {
    const c = canvasRef.current!;
    c.getContext('2d')!.clearRect(0, 0, c.width, c.height);
    onChange(null);
  };

  return (
    <div className="space-y-2">
      <canvas
        ref={canvasRef}
        width={520}
        height={140}
        className="w-full rounded-md border border-border bg-background touch-none"
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={end}
        onPointerLeave={end}
      />
      <Button type="button" size="sm" variant="ghost" onClick={clear} className="gap-1.5">
        <Eraser className="h-3.5 w-3.5" /> Clear
      </Button>
    </div>
  );
};

const SetConsentDialog: React.FC<{
  open: boolean;
  onOpenChange: (o: boolean) => void;
  consentId: string;
  templateName: string;
  signLink: string;
  doctorId: string;
  consent: ConsentRow | null;
  onSaved: () => void;
}> = ({ open, onOpenChange, consentId, templateName, signLink, doctorId, consent, onSaved }) => {
  const [tab, setTab] = useState<'qr' | 'patient' | 'provider'>('qr');
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [patientSig, setPatientSig] = useState<string | null>(null);
  const [providerSig, setProviderSig] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    QRCode.toDataURL(signLink, { width: 240, margin: 1 }).then(setQrDataUrl).catch(() => setQrDataUrl(null));
  }, [open, signLink]);

  useEffect(() => {
    if (!open || consent?.consent_status === 'signed') return;
    const id = setInterval(async () => {
      const { data } = await supabase
        .from('patient_consents')
        .select('consent_status')
        .eq('id', consentId)
        .maybeSingle();
      if (data?.consent_status === 'signed') {
        onSaved();
        toast.success('Patient signed consent');
      }
    }, 3000);
    return () => clearInterval(id);
  }, [open, consentId, consent?.consent_status, onSaved]);

  const savePatientSig = async () => {
    if (!patientSig) return toast.error('Please capture patient signature');
    setSaving(true);
    const { data, error } = await supabase
      .from('patient_consents')
      .update({
        signature_data: patientSig,
        signature_timestamp: new Date().toISOString(),
        consent_status: 'signed',
      })
      .eq('id', consentId)
      .select('id');
    setSaving(false);
    if (error) return toast.error(error.message);
    if (!data || data.length === 0) {
      return toast.error('Signature could not be saved — you do not have permission to sign this consent');
    }
    toast.success('Patient signature saved');
    onSaved();
    setTab('provider');
  };

  const saveProviderSig = async () => {
    if (!providerSig) return toast.error('Please capture provider signature');
    setSaving(true);
    const { data, error } = await supabase
      .from('patient_consents')
      .update({
        provider_signature_data: providerSig,
        provider_signed_by: doctorId,
        provider_signed_at: new Date().toISOString(),
      })
      .eq('id', consentId)
      .select('id');
    setSaving(false);
    if (error) return toast.error(error.message);
    if (!data || data.length === 0) {
      return toast.error('Co-signature could not be saved — you do not have permission to sign this consent');
    }
    toast.success('Provider co-signature saved');
    onSaved();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-primary" /> Set Consent — {templateName}
          </DialogTitle>
          <DialogDescription>
            Capture patient signature via QR scan or on-device pad, then co-sign as the provider.
          </DialogDescription>
        </DialogHeader>

        <Tabs value={tab} onValueChange={(v) => setTab(v as any)}>
          <TabsList className="grid h-auto grid-cols-2 sm:grid-cols-3 lg:grid-cols-3 w-full">
            <TabsTrigger value="qr">
              <QrCode className="h-3.5 w-3.5 mr-1" /> QR Scan
              {consent?.consent_status === 'signed' && <Check className="h-3 w-3 ml-1 text-scoring-excellent" />}
            </TabsTrigger>
            <TabsTrigger value="patient">
              <Pen className="h-3.5 w-3.5 mr-1" /> Patient
              {consent?.consent_status === 'signed' && <Check className="h-3 w-3 ml-1 text-scoring-excellent" />}
            </TabsTrigger>
            <TabsTrigger value="provider">
              <Pen className="h-3.5 w-3.5 mr-1" /> Provider
              {consent?.provider_signature_data && <Check className="h-3 w-3 ml-1 text-scoring-excellent" />}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="qr" className="space-y-3 pt-3">
            <div className="flex flex-col items-center text-center space-y-2">
              {qrDataUrl ? (
                <img src={qrDataUrl} alt="Consent QR" className="rounded-md border" />
              ) : (
                <div className="h-60 w-60 bg-muted animate-pulse rounded-md" />
              )}
              <p className="text-xs text-muted-foreground max-w-xs">
                Patient scans this code on their phone to read and sign the consent. Status updates here automatically.
              </p>
              <a href={signLink} target="_blank" rel="noopener noreferrer" className="text-xs text-primary underline break-all">
                {signLink}
              </a>
            </div>
          </TabsContent>

          <TabsContent value="patient" className="space-y-3 pt-3">
            {consent?.consent_status === 'signed' && consent.signature_data ? (
              <div className="text-center space-y-2">
                <img src={consent.signature_data} alt="Patient signature" className="mx-auto max-h-32 rounded-md border bg-background" />
                <Badge variant="outline" className="bg-scoring-excellent/10 text-scoring-excellent border-scoring-excellent/30">
                  <Check className="h-3 w-3 mr-1" /> Signed
                </Badge>
              </div>
            ) : (
              <>
                <p className="text-xs text-muted-foreground">Have the patient sign on this device.</p>
                <SignaturePad onChange={setPatientSig} />
                <Button className="w-full" onClick={savePatientSig} disabled={saving || !patientSig}>
                  Save patient signature
                </Button>
              </>
            )}
          </TabsContent>

          <TabsContent value="provider" className="space-y-3 pt-3">
            {consent?.provider_signature_data ? (
              <div className="text-center space-y-2">
                <img src={consent.provider_signature_data} alt="Provider signature" className="mx-auto max-h-32 rounded-md border bg-background" />
                <Badge variant="outline" className="bg-scoring-excellent/10 text-scoring-excellent border-scoring-excellent/30">
                  <Check className="h-3 w-3 mr-1" /> Co-signed
                </Badge>
              </div>
            ) : (
              <>
                <p className="text-xs text-muted-foreground">
                  Whoever starts this procedure must co-sign to acknowledge consent has been obtained.
                </p>
                <SignaturePad onChange={setProviderSig} />
                <Button className="w-full" onClick={saveProviderSig} disabled={saving || !providerSig}>
                  Save provider signature
                </Button>
              </>
            )}
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
};

export const ConsentTab: React.FC<ConsentTabProps> = ({
  patientId,
  patientName,
  doctorId,
  appointmentId,
  procedureSessionId,
  procedureId,
  procedureName,
  clinicId,
}) => {
  const qc = useQueryClient();
  const [activeConsentId, setActiveConsentId] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [searchLibrary, setSearchLibrary] = useState('');

  // Fetch all active consent templates from clinic library
  const allTemplatesQuery = useQuery({
    queryKey: ['consent-templates-all-active', clinicId],
    queryFn: async (): Promise<TemplateRow[]> => {
      if (!clinicId) return [];
      const { data, error } = await supabase
        .from('consent_templates')
        .select('id, template_name, template_content, procedure_id, signature_requirements')
        .or(clinicId ? `clinic_id.eq.${clinicId},clinic_id.is.null` : 'clinic_id.is.null')
        .eq('is_active', true)
        .order('template_name', { ascending: true });
      if (error) throw error;
      return data || [];
    },
  });

  // Fetch existing consent records for this patient / session / appointment
  const consentsQuery = useQuery({
    queryKey: ['consent-records', patientId, procedureSessionId, appointmentId, clinicId],
    queryFn: async (): Promise<ConsentRow[]> => {
      return loadClinicConsents(patientId, clinicId, '*, template:consent_templates(id, template_name, template_content, procedure_id)');
    },
  });

  const libraryTemplates = allTemplatesQuery.data || [];
  const consents = consentsQuery.data || [];

  // Scoped templates for this case sheet / consultation
  const templates = useMemo<TemplateRow[]>(() => {
    const existingTemplateIds = new Set(consents.map((c) => c.template_id));

    // 1. If procedureId provided, find templates matching procedureId
    const matchingProcedure = procedureId
      ? libraryTemplates.filter((t) => t.procedure_id === procedureId)
      : [];

    // 2. Also match by procedureName if available and not already matched
    const matchingName = procedureName
      ? libraryTemplates.filter((t) =>
          !matchingProcedure.some((m) => m.id === t.id) &&
          t.template_name.toLowerCase().includes(procedureName.toLowerCase())
        )
      : [];

    // 3. Templates that already have existing consent records for this patient
    const withRecords: TemplateRow[] = [];
    existingTemplateIds.forEach((tmplId) => {
      const fromLib = libraryTemplates.find((t) => t.id === tmplId);
      if (fromLib) {
        withRecords.push(fromLib);
      } else {
        const c = consents.find((row) => row.template_id === tmplId);
        if (c?.template) {
          withRecords.push({
            id: tmplId,
            template_name: c.template.template_name,
            template_content: c.template.template_content,
            procedure_id: (c.template as any).procedure_id || null,
          });
        }
      }
    });

    // Combine these relevant templates
    const combined = new Map<string, TemplateRow>();
    [...matchingProcedure, ...matchingName, ...withRecords].forEach((t) => combined.set(t.id, t));

    // 4. If nothing matched and no consents exist yet, include default general consent templates
    if (combined.size === 0 && !procedureId) {
      const general = libraryTemplates.filter((t) =>
        t.template_name.toLowerCase().includes('general') ||
        t.template_name.toLowerCase().includes('consultation')
      );
      general.slice(0, 2).forEach((t) => combined.set(t.id, t));
    }

    return Array.from(combined.values());
  }, [libraryTemplates, consents, procedureId, procedureName]);

  const consentByTemplate = useMemo(() => {
    const m = new Map<string, ConsentRow>();
    consents.forEach((c) => {
      const existing = m.get(c.template_id);
      if (!existing) {
        m.set(c.template_id, c);
      } else {
        // Prioritize record matching the specific procedure session or appointment
        const existingMatchesSession = procedureSessionId && (existing as any).procedure_session_id === procedureSessionId;
        const currentMatchesSession = procedureSessionId && (c as any).procedure_session_id === procedureSessionId;
        const existingMatchesAppt = appointmentId && (existing as any).appointment_id === appointmentId;
        const currentMatchesAppt = appointmentId && (c as any).appointment_id === appointmentId;

        if (!existingMatchesSession && currentMatchesSession) {
          m.set(c.template_id, c);
        } else if (!existingMatchesAppt && currentMatchesAppt) {
          m.set(c.template_id, c);
        } else if (existing.consent_status !== 'signed' && c.consent_status === 'signed') {
          m.set(c.template_id, c);
        }
      }
    });
    return m;
  }, [consents, procedureSessionId, appointmentId]);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['consent-records', patientId] });
  };

  const generateMissing = async () => {
    setGenerating(true);
    try {
      const missing = templates.filter((t) => !consentByTemplate.has(t.id));
      if (missing.length === 0) {
        toast.info('All consent records already created');
        return;
      }
      const inserts = missing.map((t) => ({
        patient_id: patientId,
        template_id: t.id,
        doctor_id: doctorId,
        procedure_session_id: procedureSessionId || null,
        appointment_id: appointmentId || null,
        consent_status: 'pending' as const,
        consent_content: t.template_content || {},
        signature_data: '',
      }));
      const { error } = await supabase.from('patient_consents').insert(inserts);
      if (error) throw error;
      toast.success(`${missing.length} consent form(s) generated`);
      refresh();
    } catch (e: any) {
      toast.error(e.message || 'Failed to generate consents');
    } finally {
      setGenerating(false);
    }
  };

  const handleAddTemplate = async (template: TemplateRow) => {
    try {
      const { error } = await supabase.from('patient_consents').insert({
        patient_id: patientId,
        template_id: template.id,
        doctor_id: doctorId,
        procedure_session_id: procedureSessionId || null,
        appointment_id: appointmentId || null,
        consent_status: 'pending',
        consent_content: template.template_content || {},
        signature_data: '',
      });
      if (error) throw error;
      toast.success(`Added ${template.template_name}`);
      setAddDialogOpen(false);
      refresh();
    } catch (err: any) {
      toast.error(err.message || 'Failed to add consent template');
    }
  };

  const handleRemoveConsent = async (consentId: string, templateName: string) => {
    try {
      const { error } = await supabase.from('patient_consents').delete().eq('id', consentId).eq('patient_id', patientId);
      if (error) throw error;
      toast.success(`Removed ${templateName}`);
      refresh();
    } catch (err: any) {
      toast.error(err.message || 'Failed to remove consent');
    }
  };

  const buildSignLink = (templateId: string) => {
    const bookingScope = procedureSessionId || appointmentId || patientId;
    return `${window.location.origin}/consent-sign/${patientId}/${templateId}/${bookingScope}`;
  };

  const pendingCount = templates.filter((t) => {
    const c = consentByTemplate.get(t.id);
    return !c || c.consent_status !== 'signed' || !c.provider_signature_data;
  }).length;

  const availableFromLibrary = libraryTemplates.filter((t) => {
    const alreadyPresent = templates.some((st) => st.id === t.id);
    if (alreadyPresent) return false;
    if (!searchLibrary.trim()) return true;
    return t.template_name.toLowerCase().includes(searchLibrary.toLowerCase());
  });

  // Rendered in both layouts: the empty-state button used to open a window that was never drawn (KAN-154).
  const addFromLibraryDialog = (
    <>
      {/* Add from Library Dialog */}
      <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Plus className="h-4 w-4 text-primary" /> Add Consent from Library
            </DialogTitle>
            <DialogDescription>
              Select an additional consent form template to attach to this patient's case.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 pt-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search templates..."
                value={searchLibrary}
                onChange={(e) => setSearchLibrary(e.target.value)}
                className="pl-9"
              />
            </div>
            <ScrollArea className="h-64 rounded-md border p-2">
              <div className="space-y-1">
                {availableFromLibrary.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between p-2 rounded hover:bg-muted text-xs cursor-pointer"
                    onClick={() => handleAddTemplate(t)}
                  >
                    <span className="font-medium truncate mr-2">{t.template_name}</span>
                    <Button size="sm" variant="ghost" className="h-7 px-2 text-xs">
                      Add
                    </Button>
                  </div>
                ))}
                {availableFromLibrary.length === 0 && (
                  <div className="text-center text-xs text-muted-foreground py-8">
                    {libraryTemplates.length === 0
                      ? 'Your clinic has no consent forms yet. Add them in Settings → Consent Library.'
                      : 'No matching templates found.'}
                  </div>
                )}
              </div>
            </ScrollArea>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );

  if (allTemplatesQuery.isLoading || consentsQuery.isLoading) {
    return <div className="text-sm text-muted-foreground">Loading consents…</div>;
  }

  if (templates.length === 0) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-sm text-muted-foreground space-y-3">
          <ShieldCheck className="h-8 w-8 mx-auto mb-2 opacity-40" />
          <p>
            {procedureId
              ? 'No consent templates linked to this procedure.'
              : 'No general consent templates configured.'}
          </p>
          <Button size="sm" variant="outline" onClick={() => setAddDialogOpen(true)} className="gap-1.5">
            <Plus className="h-3.5 w-3.5" /> Add Consent from Library
          </Button>
        </CardContent>
        {addFromLibraryDialog}
      </Card>
    );
  }

  const activeConsent = consents.find((c) => c.id === activeConsentId) || null;
  const activeTemplate = activeConsent ? templates.find((t) => t.id === activeConsent.template_id) : null;

  return (
    <div className="space-y-3">
      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-primary" /> Consent Forms
              {procedureName && <Badge variant="secondary" className="text-xs">{procedureName}</Badge>}
            </CardTitle>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className={cn('text-xs', pendingCount === 0 ? 'bg-scoring-excellent/10 text-scoring-excellent border-scoring-excellent/30' : 'bg-scoring-average/10 text-scoring-average border-scoring-average/30')}>
                {pendingCount === 0 ? 'All signed' : `${pendingCount} pending`}
              </Badge>
              <Button size="sm" variant="outline" onClick={refresh} title="Refresh"><RefreshCw className="h-3.5 w-3.5" /></Button>
              <Button size="sm" variant="outline" onClick={() => setAddDialogOpen(true)} className="gap-1.5">
                <Plus className="h-3.5 w-3.5" /> Add from Library
              </Button>
              {templates.some((t) => !consentByTemplate.has(t.id)) && (
                <Button size="sm" onClick={generateMissing} disabled={generating} className="gap-1.5">
                  <Plus className="h-3.5 w-3.5" /> Generate pending
                </Button>
              )}
            </div>
          </div>
        </CardHeader>
      </Card>

      {pendingCount > 0 && (
        <div className="flex items-start gap-2 rounded-md border border-scoring-poor/30 bg-scoring-poor/5 p-2.5 text-xs">
          <AlertTriangle className="h-4 w-4 text-scoring-poor shrink-0 mt-0.5" />
          <span>
            Procedure cannot be started until <span className="font-medium text-scoring-poor">all required consents are signed</span> by both the patient and the provider.
          </span>
        </div>
      )}

      <ScrollArea className="max-h-[calc(100vh-280px)]">
        <div className="space-y-2">
          {templates.map((t) => {
            const c = consentByTemplate.get(t.id);
            const status = c?.consent_status || 'not_created';
            const providerSigned = !!c?.provider_signature_data;
            const fullySigned = status === 'signed' && providerSigned;
            return (
              <Card key={t.id} className={cn(fullySigned && 'border-scoring-excellent/40 bg-scoring-excellent/5')}>
                <CardContent className="py-3 flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium truncate">{t.template_name}</div>
                    <div className="text-xs text-muted-foreground flex items-center gap-2 mt-0.5">
                      <Badge variant="outline" className={cn(
                        'text-[10px] capitalize',
                        status === 'signed' && 'bg-scoring-good/10 text-scoring-good border-scoring-good/30',
                        status === 'pending' && 'bg-scoring-average/10 text-scoring-average border-scoring-average/30',
                        status === 'not_created' && 'bg-muted text-muted-foreground',
                      )}>
                        Patient: {status === 'not_created' ? 'not started' : status}
                      </Badge>
                      <Badge variant="outline" className={cn(
                        'text-[10px]',
                        providerSigned ? 'bg-scoring-excellent/10 text-scoring-excellent border-scoring-excellent/30' : 'bg-muted text-muted-foreground',
                      )}>
                        Provider: {providerSigned ? 'co-signed' : 'pending'}
                      </Badge>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {c?.id && !fullySigned && (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive"
                        title="Remove consent"
                        onClick={() => handleRemoveConsent(c.id, t.template_name)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant={fullySigned ? 'outline' : 'default'}
                      className="gap-1.5"
                      onClick={async () => {
                        let id = c?.id;
                        if (!id) {
                          const { data, error } = await supabase
                            .from('patient_consents')
                            .insert({
                              patient_id: patientId,
                              template_id: t.id,
                              doctor_id: doctorId,
                              procedure_session_id: procedureSessionId || null,
                              appointment_id: appointmentId || null,
                              consent_status: 'pending',
                              consent_content: t.template_content || {},
                              signature_data: '',
                            })
                            .select('id')
                            .single();
                          if (error) return toast.error(error.message);
                          id = data!.id;
                          refresh();
                        }
                        setActiveConsentId(id!);
                      }}
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      {fullySigned ? 'View / Re-sign' : 'Set Consent'}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </ScrollArea>

      {addFromLibraryDialog}

      {activeConsent && activeTemplate && (
        <SetConsentDialog
          open={!!activeConsentId}
          onOpenChange={(o) => !o && setActiveConsentId(null)}
          consentId={activeConsent.id}
          templateName={activeTemplate.template_name}
          signLink={buildSignLink(activeTemplate.id)}
          doctorId={doctorId}
          consent={activeConsent}
          onSaved={refresh}
        />
      )}
    </div>
  );
};

export default ConsentTab;
