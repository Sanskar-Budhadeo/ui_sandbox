import React, { useState, useEffect, useRef } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { supabase } from '@/integrations/supabase/client';
import { Sparkles, RefreshCw, Save, Loader2, GitCompare } from 'lucide-react';
import { BeforeAfterPanel } from '@/components/visit-workflow/BeforeAfterPanel';
import { toast } from 'sonner';
import ReactMarkdown from 'react-markdown';
import { useClinicAdminAuth } from '@/shared/hooks/useClinicAdminAuth';
import { Badge } from '@/components/ui/badge';

interface PatientAISummaryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  patientId: string;
  clinicId?: string;
  patientProfile?: any;
}

export const PatientAISummaryDialog: React.FC<PatientAISummaryDialogProps> = ({
  open,
  onOpenChange,
  patientId,
  clinicId: clinicIdProp,
  patientProfile,
}) => {
  // KAN-214: callers often omit clinicId; fall back to the signed-in clinic context.
  const { clinicId: activeClinicId, loading: clinicLoading } = useClinicAdminAuth();
  const clinicId = clinicIdProp || activeClinicId || undefined;
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [summary, setSummary] = useState<string | null>(null);
  const [savedSummaryId, setSavedSummaryId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const activeRequest = useRef<AbortController | null>(null);
  const scope = `${open}:${patientId}:${clinicId}`;
  const currentScope = useRef(scope);
  currentScope.current = scope;

  // Load existing saved summary on open
  useEffect(() => {
    activeRequest.current?.abort();
    setSummary(null); setSavedSummaryId(null); setErrorMsg(null); setLoading(false); setUpdating(false);
    if (!open) return;
    if (!clinicId) { if (!clinicLoading) setErrorMsg('Clinic context is missing. Please reopen this patient from your clinic portal.'); return; }
    let cancelled = false;
    const controller = new AbortController();
    activeRequest.current = controller;
    const timeout = setTimeout(() => controller.abort(), 15000);
    (async () => {
      try {
      const { data, error } = await supabase
        .from('patient_ai_summaries' as any)
        .select('id, summary_text')
        .eq('patient_id', patientId).eq('clinic_id', clinicId)
        .order('generated_at', { ascending: false })
        .limit(1)
        .abortSignal(controller.signal)
        .maybeSingle();
      if (cancelled) return;
      clearTimeout(timeout);
      if (error) throw error;
      if (data && (data as any).summary_text) {
        setSummary((data as any).summary_text);
        setSavedSummaryId((data as any).id);
        setIsFirst(false);
        // Quietly fold in any records added since — returns instantly if none.
        generateSummary(false, true);
      } else {
        setIsFirst(true);
        generateSummary();
      }
      } catch (error) {
        if (!cancelled) setErrorMsg(controller.signal.aborted ? 'Loading the saved summary timed out. Please try Generate again.' : 'Could not load the saved summary. Please try Generate again.');
      }
    })();
    return () => { cancelled = true; clearTimeout(timeout); controller.abort(); activeRequest.current?.abort(); };
  }, [open, patientId, clinicId, clinicLoading]);

  const [isFirst, setIsFirst] = useState(true);
  const [updating, setUpdating] = useState(false);
  const generateSummary = async (forceFull = false, background = false) => {
    if (!clinicId) { setErrorMsg('Clinic context is missing. Please reopen this patient from your clinic portal.'); return; }
    activeRequest.current?.abort();
    const controller = new AbortController();
    activeRequest.current = controller;
    const requestScope = scope;
    const isCurrent = () => currentScope.current === requestScope && activeRequest.current === controller;
    const timeout = setTimeout(() => controller.abort(), 90000);
    setErrorMsg(null);
    if (background) setUpdating(true); else { setLoading(true); setSummary(null); }
    try {
      // Pass client-known profile demographics as extraContext as defense-in-depth
      let profilePayload = patientProfile;
      if (!profilePayload && patientId) {
        const { data: prof } = await supabase
          .from('profiles')
          .select('full_name, birth_date, age, gender, phone, blood_group, allergies, medical_conditions, skin_type, hair_type, skin_concerns, hair_concerns')
          .eq('id', patientId)
          .abortSignal(controller.signal)
          .maybeSingle();
        if (prof) profilePayload = prof;
      }

      // Data assembly happens server-side with the service role so partial RLS
      // denials cannot silently produce a "no history" summary.
      const { data, error } = await supabase.functions.invoke('ai-patient-summary', {
        signal: controller.signal,
        body: {
          patientId,
          clinicId: clinicId || null,
          forceFull,
          extraContext: profilePayload ? { clientProfile: profilePayload } : undefined,
        },
      });
      if (!isCurrent()) return;
      if (controller.signal.aborted) throw new Error('AI Summary timed out. Please try again.');
      if (error) {
        const msg = error.message?.includes('non-2xx')
          ? 'AI Summary service is temporarily busy. Please try again shortly.'
          : error.message || 'Failed to generate summary';
        throw new Error(msg);
      }
      if (data?.error) throw new Error(data.error);
      if (typeof data?.summary !== 'string' || !data.summary.trim()) throw new Error('No summary was returned. Please try again.');
      setSummary(data.summary);
      setSavedSummaryId(data.savedId || 'saved'); // auto-saved server-side
      if (background && data.newRecords > 0) toast.success(`Summary updated with ${data.newRecords} new record(s)`);
    } catch (err: any) {
      if (!isCurrent()) return;
      const message = controller.signal.aborted ? 'AI Summary timed out. Please try again.' : err.message || 'Failed to generate summary';
      setErrorMsg(message);
      if (!background) toast.error(message);
    } finally {
      clearTimeout(timeout);
      if (isCurrent()) { setLoading(false); setUpdating(false); }
    }
  };

  const saveSummary = async () => {
    if (!summary || !clinicId || saving) return;
    setSaving(true);
    try {
      const { error } = await supabase.from('patient_ai_summaries' as any).insert({
        patient_id: patientId,
        clinic_id: clinicId || null,
        summary_text: summary,
      } as any);
      if (error) throw error;
      toast.success('Summary saved successfully');
      setSavedSummaryId('saved');
    } catch (err: any) {
      toast.error('Failed to save summary');
    } finally {
      setSaving(false);
    }
  };

  const allergies: string[] = (Array.isArray(patientProfile?.allergies) ? patientProfile.allergies : [])
    .map((a: any) => (typeof a === 'string' ? a : a?.name || a?.allergen || '')).filter(Boolean);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" />
            AI Patient Summary
          </DialogTitle>
        </DialogHeader>

        {allergies.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">Allergies:</span>
            {allergies.map((a) => (
              <Badge key={a} variant="destructive" className="rounded-full">{a}</Badge>
            ))}
          </div>
        )}
        <ScrollArea className="flex-1 min-h-0 pr-4">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-16 gap-3">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <p className="text-sm font-medium text-foreground">Generating AI summary…</p>
              <p className="text-xs text-muted-foreground text-center max-w-sm">
                {isFirst
                  ? 'The first summary reads the full patient history and can take up to a minute. Later updates only add new records and are much faster.'
                  : 'Rebuilding the full summary from all records — this can take up to a minute.'}
              </p>
            </div>
          ) : summary ? (
            <div className="prose prose-sm max-w-none dark:prose-invert">
              {errorMsg && <p role="alert" className="text-xs text-destructive not-prose">{errorMsg}</p>}
              {updating && <p className="text-xs text-muted-foreground not-prose flex items-center gap-1.5"><Loader2 className="h-3 w-3 animate-spin" />Checking for new records…</p>}
              <ReactMarkdown>{summary}</ReactMarkdown>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-16 gap-3">
              <Sparkles className="h-8 w-8 text-muted-foreground" />
              <p className={`text-sm text-center ${errorMsg ? 'text-destructive' : 'text-muted-foreground'}`}>{errorMsg || (clinicLoading ? 'Loading clinic…' : 'Click "Generate" to create an AI summary')}</p>
            </div>
          )}
        </ScrollArea>

        <div className="flex items-center justify-between pt-4 border-t">
          <Button variant="outline" size="sm" onClick={() => generateSummary(true)} disabled={loading || updating || !clinicId}>
            <RefreshCw className={`h-4 w-4 mr-1.5 ${loading ? 'animate-spin' : ''}`} />
            {savedSummaryId ? 'Regenerate' : 'Generate'}
          </Button>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => setCompareOpen(true)}>
              <GitCompare className="h-4 w-4 mr-1.5" />
              Compare Photos
            </Button>
            {summary && !savedSummaryId && (
              <Button size="sm" onClick={saveSummary} disabled={saving}>
                <Save className="h-4 w-4 mr-1.5" />
                {saving ? 'Saving...' : 'Save'}
              </Button>
            )}
            <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
              Close
            </Button>
          </div>
        </div>
      </DialogContent>
      <Dialog open={compareOpen} onOpenChange={setCompareOpen}>
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Photo Comparison</DialogTitle></DialogHeader>
          {compareOpen && <BeforeAfterPanel patientId={patientId} />}
        </DialogContent>
      </Dialog>
    </Dialog>
  );
};
