import React, { useEffect, useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Loader2, Save, RotateCcw } from 'lucide-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { useClinic } from '@/hooks/useClinic';
import WorkflowStepsEditor, { renumberSteps } from '@/components/visit-workflow/WorkflowStepsEditor';
import { BUILT_IN_DEFAULTS, sortSteps, type WorkflowStep } from '@/lib/visitWorkflow';
import { MasterBulkImportButton } from '@/components/bulk-upload';
import ProcedureCheckInSettingsCard from '@/clinic-admin/components/ProcedureCheckInSettingsCard';

const BUCKETS: Array<keyof typeof BUILT_IN_DEFAULTS> = ['consultation', 'procedure', 'follow_up', 'default'];

const BUCKET_LABEL: Record<string, string> = {
  consultation: 'Consultation',
  procedure: 'Procedure',
  follow_up: 'Follow-up',
  default: 'Default (fallback)',
};

const WorkflowDefaultsPage: React.FC<{ embedded?: boolean }> = ({ embedded }) => {
  const { clinic } = useClinic();
  const clinicId = clinic?.id || null;
  const qc = useQueryClient();
  const [bucket, setBucket] = useState<keyof typeof BUILT_IN_DEFAULTS>('consultation');
  const [draft, setDraft] = useState<WorkflowStep[]>([]);
  const [saving, setSaving] = useState(false);

  const { data: rows, isLoading } = useQuery({
    enabled: !!clinicId,
    queryKey: ['clinic-workflow-defaults', clinicId],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from('clinic_visit_workflow_defaults')
        .select('appointment_type, steps')
        .eq('clinic_id', clinicId);
      if (error) throw error;
      return (data || []) as Array<{ appointment_type: string; steps: WorkflowStep[] }>;
    },
  });

  const stored = useMemo(
    () => rows?.find(r => r.appointment_type === bucket)?.steps,
    [rows, bucket]
  );

  // Reset draft when bucket changes or data arrives
  useEffect(() => {
    const initial = (Array.isArray(stored) && stored.length ? stored : BUILT_IN_DEFAULTS[bucket]) || [];
    setDraft(sortSteps(initial.map(s => ({ ...s }))));
  }, [bucket, stored]);

  const isOverride = Array.isArray(stored) && stored.length > 0;

  const save = async () => {
    if (!clinicId) return;
    setSaving(true);
    try {
      const payload = renumberSteps(draft);
      const { error } = await (supabase as any)
        .from('clinic_visit_workflow_defaults')
        .upsert(
          { clinic_id: clinicId, appointment_type: bucket, steps: payload },
          { onConflict: 'clinic_id,appointment_type' }
        );
      if (error) throw error;
      toast.success(`Saved ${BUCKET_LABEL[bucket]} workflow`);
      qc.invalidateQueries({ queryKey: ['clinic-workflow-defaults', clinicId] });
      qc.invalidateQueries({ queryKey: ['visit-workflow-def'] });
    } catch (e: any) {
      toast.error(e.message || 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  const revert = async () => {
    if (!clinicId || !isOverride) return;
    setSaving(true);
    try {
      const { error } = await (supabase as any)
        .from('clinic_visit_workflow_defaults')
        .delete()
        .eq('clinic_id', clinicId)
        .eq('appointment_type', bucket);
      if (error) throw error;
      toast.success(`Reverted ${BUCKET_LABEL[bucket]} to built-in default`);
      qc.invalidateQueries({ queryKey: ['clinic-workflow-defaults', clinicId] });
      qc.invalidateQueries({ queryKey: ['visit-workflow-def'] });
    } catch (e: any) {
      toast.error(e.message || 'Failed to revert');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="sr-only">Visit Workflow Defaults</h1>
          <p className="text-sm text-muted-foreground">
            Configure the step list shown in the Start-Visit drawer for each appointment type.
            Per-procedure overrides can be set in Treatment Hub → Procedure → Workflow.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <MasterBulkImportButton
            entity="appointment_type"
            clinicId={clinicId}
            onComplete={() => qc.invalidateQueries({ queryKey: ['appointment-types', clinicId] })}
            label="Import Appointment Types"
          />
          <MasterBulkImportButton
            entity="visit_workflow_default"
            clinicId={clinicId}
            onComplete={() => {
              qc.invalidateQueries({ queryKey: ['clinic-workflow-defaults', clinicId] });
              qc.invalidateQueries({ queryKey: ['visit-workflow-def'] });
            }}
            label="Import Workflows"
          />
        </div>
      </div>

      <Tabs value={bucket} onValueChange={(v) => setBucket(v as any)}>
        {embedded ? <Select value={bucket} onValueChange={v => setBucket(v as keyof typeof BUILT_IN_DEFAULTS)}><SelectTrigger className="w-64" aria-label="Appointment workflow type"><SelectValue /></SelectTrigger><SelectContent>{BUCKETS.map(b => <SelectItem key={b} value={b}>{BUCKET_LABEL[b]}</SelectItem>)}</SelectContent></Select> : (
        <TabsList>
          {BUCKETS.map(b => (
            <TabsTrigger key={b} value={b}>{BUCKET_LABEL[b]}</TabsTrigger>
          ))}
        </TabsList>
        )}

        {BUCKETS.map(b => (
          <TabsContent key={b} value={b} className="mt-4">
            <Card className="border-stone-200 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
              <CardHeader>
                <div>
                  <CardTitle className="flex items-center gap-2">
                    {BUCKET_LABEL[b]}
                    {isOverride
                      ? <Badge variant="default">Custom</Badge>
                      : <Badge variant="secondary">Built-in default</Badge>}
                  </CardTitle>
                  <CardDescription>
                    These steps drive completeness checks and the "Do it" buttons in the visit drawer.
                  </CardDescription>
                </div>
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <div className="text-sm text-muted-foreground flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin" /> Loading…
                  </div>
                ) : (
                  <WorkflowStepsEditor value={draft} onChange={setDraft} resetBucket={b} />
                )}
              </CardContent>
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-200 bg-[#FEFEFD] px-6 py-3.5 rounded-b-xl">
                <p className="text-xs text-stone-600">
                  Save step defaults for {BUCKET_LABEL[b].toLowerCase()} completeness checks.
                </p>
                <div className="flex items-center gap-2">
                  {isOverride && (
                    <Button variant="outline" size="sm" onClick={revert} disabled={saving} className="border-stone-200 bg-white">
                      <RotateCcw className="h-4 w-4 mr-1.5" /> Revert to built-in
                    </Button>
                  )}
                  <Button size="sm" onClick={save} disabled={saving || !clinicId} className="bg-slate-900 hover:bg-slate-800 text-white">
                    {saving ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <Save className="h-4 w-4 mr-1.5" />}
                    {saving ? 'Saving...' : 'Save Changes'}
                  </Button>
                </div>
              </div>
            </Card>
          </TabsContent>
        ))}
      </Tabs>
      <ProcedureCheckInSettingsCard clinicId={clinicId} />
    </div>
  );
};

export default WorkflowDefaultsPage;
