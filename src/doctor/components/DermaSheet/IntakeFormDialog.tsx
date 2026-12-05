import { useEffect, useState } from 'react';
import { format } from 'date-fns';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { supabase } from '@/integrations/supabase/client';
import { Badge } from '@/components/ui/badge';
import { ShieldCheck, FileCheck } from 'lucide-react';

/** Read-only view of the patient's submitted intake form (current visit first, else latest) with signature and declaration. */
export function IntakeFormDialog({ open, onOpenChange, patientId, clinicId, appointmentId }: {
  open: boolean; onOpenChange: (o: boolean) => void; patientId: string; clinicId: string | null; appointmentId?: string;
}) {
  const [intake, setIntake] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    if (!open || !clinicId) return;
    let stale = false;
    setLoading(true);
    (async () => {
      const base = () => supabase.from('pre_visit_questionnaires').select('*')
        .eq('clinic_id', clinicId).eq('patient_id', patientId).eq('status', 'submitted')
        .order('created_at', { ascending: false }).limit(1);
      let data: any = null;
      if (appointmentId) data = (await base().eq('appointment_id', appointmentId).maybeSingle()).data;
      if (!data) data = (await base().maybeSingle()).data;
      if (!stale) { setIntake(data); setLoading(false); }
    })();
    return () => { stale = true; };
  }, [open, clinicId, patientId, appointmentId]);

  const rawResponses = intake?.responses && typeof intake.responses === 'object' ? intake.responses : {};
  const declarationAgreed = rawResponses['Patient Declaration'] === 'Agreed';
  const declarationText = rawResponses['Declaration Text'];

  // Filter out system declaration keys from general Q&A list for cleaner display
  const regularEntries = Object.entries(rawResponses).filter(
    ([k]) => k !== 'Patient Declaration' && k !== 'Declaration Text'
  );

  const when = intake?.submitted_at || intake?.updated_at || intake?.created_at;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85dvh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileCheck className="h-5 w-5 text-primary" />
            Submitted Intake Form
          </DialogTitle>
        </DialogHeader>

        {loading ? (
          <p className="text-sm text-muted-foreground py-4">Loading…</p>
        ) : !intake ? (
          <p className="text-sm text-muted-foreground py-4">No submitted intake form for this patient.</p>
        ) : (
          <div className="space-y-4">
            {when && (
              <p className="text-xs text-muted-foreground">
                Submitted {format(new Date(when), 'd MMM yyyy, h:mm a')}
                {appointmentId && intake.appointment_id !== appointmentId ? ' · earlier visit' : ''}
              </p>
            )}

            {/* Questions & Answers */}
            <div className="space-y-3 divide-y divide-border/60">
              {regularEntries.map(([k, v]) => {
                const isDetail = k.endsWith(' - Details') || k.endsWith(' (Details)');
                const mainQuestion = isDetail ? k.replace(/ - Details$| \(Details\)$/, '') : k;

                return (
                  <div key={k} className={`pt-2.5 ${isDetail ? 'pl-4 border-l-2 border-primary/40 bg-muted/20 p-2 rounded-r-md' : ''}`}>
                    <dt className="font-medium text-sm text-foreground flex items-center gap-1.5">
                      {isDetail && <Badge variant="secondary" className="text-[10px] px-1.5 py-0 font-normal">Follow-up details</Badge>}
                      <span>{isDetail ? `Specified Details for: "${mainQuestion.replace(/_/g, ' ')}"` : k.replace(/_/g, ' ')}</span>
                    </dt>
                    <dd className="text-sm text-muted-foreground whitespace-pre-wrap mt-0.5">
                      {Array.isArray(v)
                        ? v.join(', ')
                        : typeof v === 'boolean'
                        ? v ? 'Yes' : 'No'
                        : v && typeof v === 'object'
                        ? JSON.stringify(v)
                        : String(v || 'Not answered')}
                    </dd>
                  </div>
                );
              })}
            </div>

            {/* Declaration Section */}
            {declarationAgreed && (
              <div className="rounded-lg border border-primary/20 bg-primary/5 p-3.5 space-y-2 mt-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-primary flex items-center gap-1">
                    <ShieldCheck className="h-4 w-4" /> Patient Declaration
                  </span>
                  <Badge variant="outline" className="text-xs bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300">
                    Agreed & Acknowledged
                  </Badge>
                </div>
                {declarationText && (
                  <p className="text-xs text-muted-foreground whitespace-pre-wrap leading-relaxed">
                    {declarationText}
                  </p>
                )}
              </div>
            )}

            {/* Patient Signature */}
            {intake.signature_data && (
              <div className="rounded-lg border p-3.5 space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Patient Signature
                </p>
                <img
                  src={intake.signature_data}
                  alt="Patient signature"
                  className="max-h-28 object-contain border border-border rounded-md bg-background p-1.5"
                />
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
