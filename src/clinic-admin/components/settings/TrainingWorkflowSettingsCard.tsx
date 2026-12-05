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
  return <section className="space-y-4 py-4 border-b border-border">
    <h2 className="font-semibold">{section === 'prescription' ? 'Diagnosis & Prescription' : 'Appointment Notifications'}</h2>
    {section === 'prescription' ? <div className="flex items-center justify-between gap-4"><Label htmlFor="rx-autofill">Auto-fill mapped prescription on diagnosis selection</Label><Switch id="rx-autofill" checked={draft.auto_populate_rx_template_on_diagnosis} disabled={!canEdit || isSaving} onCheckedChange={v => setDraft(d => ({ ...d, auto_populate_rx_template_on_diagnosis: v }))} /></div> : <>
      <div className="flex items-center justify-between gap-4"><Label htmlFor="reschedule-alerts">Notify patient when appointment time changes</Label><Switch id="reschedule-alerts" checked={draft.notify_patient_on_reschedule} disabled={!canEdit || isSaving} onCheckedChange={v => setDraft(d => ({ ...d, notify_patient_on_reschedule: v }))} /></div>
      <div className="flex items-center justify-between gap-4"><Label htmlFor="absence-replies">Doctor-unavailability WhatsApp replies</Label><Switch id="absence-replies" checked={draft.doctor_unavailability_auto_reply} disabled={!canEdit || isSaving} onCheckedChange={v => setDraft(d => ({ ...d, doctor_unavailability_auto_reply: v }))} /></div>
      <div className="space-y-2"><Label htmlFor="absence-message">Doctor-unavailability message</Label><Textarea id="absence-message" value={draft.doctor_unavailability_message} disabled={!canEdit || isSaving} maxLength={1500} onChange={e => setDraft(d => ({ ...d, doctor_unavailability_message: e.target.value }))} /></div>
    </>}
    {canEdit && <Button onClick={save} disabled={isSaving}><Save className="h-4 w-4 mr-2" />{isSaving ? 'Saving…' : 'Save Settings'}</Button>}
  </section>;
}