import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';
import { Wand2, Loader2 } from 'lucide-react';

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  clinicId?: string;
  medicineName: string | null;
}

const FIELDS = [
  ['default_dosage', 'Dosage', 'e.g., 1 tablet / thin layer'],
  ['default_frequency', 'Frequency', 'e.g., 1-0-1'],
  ['default_timing', 'Timing', 'e.g., After food / At night'],
  ['default_duration', 'Duration', 'e.g., 7 days'],
  ['category', 'Category', 'e.g., Acne / Hair Care'],
] as const;

/** Clinic-level default dose & instructions, auto-filled when a doctor picks this medicine (still editable). */
export function MedicationDefaultsDialog({ open, onOpenChange, clinicId, medicineName }: Props) {
  const [form, setForm] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const suggest = async () => {
    if (!clinicId || !medicineName) return;
    setAiBusy(true);
    const { data, error } = await supabase.functions.invoke('rx-instruction-assist', { body: { clinic_id: clinicId, medicines: [{ name: medicineName }] } });
    setAiBusy(false);
    const item = data?.items?.[0];
    if (error || !item) { toast.error('AI suggestion is unavailable right now'); return; }
    setForm((f) => ({
      ...f,
      category: f.category || item.category || '',
      default_instructions: [f.default_instructions, ...(item.instructions || [])].filter(Boolean).join('\n'),
    }));
    toast.success('AI suggestions added — review before saving');
  };
  const key = (medicineName || '').trim().toLowerCase();

  useEffect(() => {
    if (!open || !clinicId || !key) return;
    setForm({});
    void (async () => {
      const { data } = await supabase
        .from('clinic_medication_defaults' as any)
        .select('*')
        .eq('clinic_id', clinicId)
        .eq('medicine_key', key)
        .maybeSingle();
      if (data) setForm(data as any);
    })();
  }, [open, clinicId, key]);

  const save = async () => {
    if (!clinicId || !key) return;
    setSaving(true);
    const { error } = await supabase.from('clinic_medication_defaults' as any).upsert({
      clinic_id: clinicId,
      medicine_key: key,
      medicine_name: medicineName,
      description: form.description || null,
      default_dosage: form.default_dosage || null,
      default_frequency: form.default_frequency || null,
      default_timing: form.default_timing || null,
      default_duration: form.default_duration || null,
      default_instructions: form.default_instructions || null,
      default_application_method: form.default_application_method || null,
      default_precautions: form.default_precautions || null,
      category: form.category?.trim() || null,
      updated_at: new Date().toISOString(),
    } as any, { onConflict: 'clinic_id,medicine_key' });
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    toast.success('Defaults saved — they will fill in automatically in prescriptions');
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Prescription defaults — {medicineName}</DialogTitle>
          <DialogDescription>Filled in automatically when a doctor picks this medicine. Doctors can still change them.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          {FIELDS.map(([k, label, ph]) => (
            <div key={k}>
              <Label className="text-xs">{label}</Label>
              <Input className="h-10" value={form[k] || ''} placeholder={ph} onChange={(e) => setForm({ ...form, [k]: e.target.value })} />
            </div>
          ))}
          <div className="col-span-2">
            <div className="flex items-center justify-between">
              <Label className="text-xs">Instructions — one per line; doctors pick from these</Label>
              <Button type="button" size="sm" variant="ghost" onClick={suggest} disabled={aiBusy}>
                {aiBusy ? <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" /> : <Wand2 className="h-3.5 w-3.5 mr-1 text-primary" />}Generate with AI
              </Button>
            </div>
            <Textarea rows={4} value={form.default_instructions || ''} placeholder={'Apply thin film on active pimples\nApply at night after gentle cleanser'} onChange={(e) => setForm({ ...form, default_instructions: e.target.value })} />
          </div>
          <div className="col-span-2">
            <Label className="text-xs">How to apply</Label>
            <Textarea value={form.default_application_method || ''} placeholder="e.g., Thin layer on affected area after cleansing" onChange={(e) => setForm({ ...form, default_application_method: e.target.value })} />
          </div>
          <div className="col-span-2">
            <Label className="text-xs">Precautions</Label>
            <Textarea value={form.default_precautions || ''} placeholder="e.g., Avoid sun exposure, not for pregnancy" onChange={(e) => setForm({ ...form, default_precautions: e.target.value })} />
          </div>
          <div className="col-span-2">
            <Label className="text-xs">Description</Label>
            <Textarea value={form.description || ''} placeholder="What this medicine is for" onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save defaults'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
