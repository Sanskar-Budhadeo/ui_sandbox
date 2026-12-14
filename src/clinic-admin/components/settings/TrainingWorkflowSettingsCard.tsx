import { useEffect, useState } from 'react';
import { useTrainingWorkflowSettings, type TrainingWorkflowSettings } from '@/hooks/useTrainingWorkflowSettings';
import { useClinicSettingsPermission } from '@/clinic-admin/hooks/useClinicSettingsPermission';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Loader2, Save, RotateCw } from 'lucide-react';
import { toast } from 'sonner';

export function TrainingWorkflowSettingsCard({ clinicId, section }: { clinicId: string; section: 'notifications' | 'prescription' }) {
  const { settings, isLoading, error, refetch, saveSettings, isSaving } = useTrainingWorkflowSettings(clinicId);
  const { canEdit, loading } = useClinicSettingsPermission(clinicId);
  const [draft, setDraft] = useState<TrainingWorkflowSettings>(settings);
  useEffect(() => { if (!isLoading) setDraft(settings); }, [settings, isLoading]);
  if (isLoading || loading) return <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />;
  if (error) return <div role="alert" className="space-y-2"><p>Could not load workflow settings.</p><Button variant="outline" onClick={() => refetch()}><RotateCw className="h-4 w-4 mr-2" />Retry</Button></div>;
  const save = async () => { try { await saveSettings(section === 'prescription' ? { auto_populate_rx_template_on_diagnosis: draft.auto_populate_rx_template_on_diagnosis } : { notify_patient_on_reschedule: draft.notify_patient_on_reschedule, doctor_unavailability_auto_reply: draft.doctor_unavailability_auto_reply, doctor_unavailability_message: draft.doctor_unavailability_message }); toast.success('Workflow settings saved'); } catch (e) { toast.error(e instanceof Error ? e.message : 'Could not save settings'); } };
  return (
    <section className="rounded-xl border border-stone-200 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.02)] overflow-hidden">
      <div className="p-5 space-y-3.5">
        <h2 className="text-base font-semibold text-slate-900">
          {section === 'prescription' ? 'Diagnosis & Prescription' : 'Appointment Notifications'}
        </h2>
        {section === 'prescription' ? (
          <div className="flex items-center justify-between gap-4 rounded-lg border border-stone-200/90 bg-[#FCFCFB] px-3.5 py-2.5">
            <Label htmlFor="rx-autofill" className="text-sm font-medium text-slate-800 cursor-pointer">
              Auto-fill mapped prescription on diagnosis selection
            </Label>
            <Switch id="rx-autofill" className="shrink-0" checked={draft.auto_populate_rx_template_on_diagnosis} disabled={!canEdit || isSaving} onCheckedChange={v => setDraft(d => ({ ...d, auto_populate_rx_template_on_diagnosis: v }))} />
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="flex items-center justify-between gap-3 rounded-lg border border-stone-200/90 bg-[#FCFCFB] px-3.5 py-2.5">
                <Label htmlFor="reschedule-alerts" className="text-sm font-medium text-slate-800 cursor-pointer">
                  Notify patient when appointment time changes
                </Label>
                <Switch id="reschedule-alerts" className="shrink-0" checked={draft.notify_patient_on_reschedule} disabled={!canEdit || isSaving} onCheckedChange={v => setDraft(d => ({ ...d, notify_patient_on_reschedule: v }))} />
              </div>
              <div className="flex items-center justify-between gap-3 rounded-lg border border-stone-200/90 bg-[#FCFCFB] px-3.5 py-2.5">
                <Label htmlFor="absence-replies" className="text-sm font-medium text-slate-800 cursor-pointer">
                  Doctor-unavailability WhatsApp replies
                </Label>
                <Switch id="absence-replies" className="shrink-0" checked={draft.doctor_unavailability_auto_reply} disabled={!canEdit || isSaving} onCheckedChange={v => setDraft(d => ({ ...d, doctor_unavailability_auto_reply: v }))} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="absence-message" className="text-xs font-medium text-stone-700">Doctor-unavailability message</Label>
              <Textarea id="absence-message" value={draft.doctor_unavailability_message} disabled={!canEdit || isSaving} maxLength={1500} onChange={e => setDraft(d => ({ ...d, doctor_unavailability_message: e.target.value }))} className="border-stone-200 bg-white" />
            </div>
          </>
        )}
      </div>
      {canEdit && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-200 bg-[#FEFEFD] px-5 py-3.5">
          <p className="text-xs text-stone-600">
            Save workflow notification defaults for this clinic.
          </p>
          <Button onClick={save} disabled={isSaving} className="bg-slate-900 hover:bg-slate-800 text-white">
            <Save className="h-4 w-4 mr-2" />{isSaving ? 'Saving…' : 'Save Changes'}
          </Button>
        </div>
      )}
    </section>
  );
}