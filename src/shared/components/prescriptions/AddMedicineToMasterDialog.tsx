import React, { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import type { MedicationSuggestion } from '@/doctor/hooks/useMedicationSuggestions';

const FORMS = ['Tablet', 'Capsule', 'Syrup', 'Injection', 'Cream', 'Ointment', 'Gel', 'Lotion', 'Drops', 'Powder', 'Shampoo', 'Serum', 'Sunscreen'];

/** Doctors add a new medicine to the clinic masters right from the Rx table; it waits for clinic-admin review. */
export function AddMedicineToMasterDialog({ open, onOpenChange, initialName, initialValues, doctorId, clinicId, onAdded }: {
  open: boolean; onOpenChange: (o: boolean) => void; initialName: string;
  initialValues?: { generic_name?: string; dosage_form?: string; instructions?: string };
  doctorId?: string; clinicId?: string; onAdded: (s: MedicationSuggestion) => void;
}) {
  const [f, setF] = useState({ name: '', generic_name: '', dosage_form: '', category: '', default_dosage: '', default_frequency: '', default_duration: '', instructions: '' });
  const [saving, setSaving] = useState(false);
  useEffect(() => { if (open) setF({ name: initialName || '', generic_name: initialValues?.generic_name || '', dosage_form: initialValues?.dosage_form || '', category: '', default_dosage: '', default_frequency: '', default_duration: '', instructions: initialValues?.instructions || '' }); }, [open, initialName, initialValues]);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF((p) => ({ ...p, [k]: e.target.value }));

  const save = async () => {
    const name = f.name.trim();
    if (!name) { toast.error('Enter the medicine name'); return; }
    setSaving(true);
    try {
      let clinic = clinicId || null;
      if (!clinic && doctorId) {
        const { data } = await supabase.from('doctor_profiles').select('clinic_id').eq('user_id', doctorId).maybeSingle();
        clinic = (data?.clinic_id as string) || null;
      }
      if (!clinic) throw new Error('Select the clinic before adding a medicine.');
      const row: any = {
        name, generic_name: f.generic_name.trim() || null,
        dosage_forms: f.dosage_form ? [f.dosage_form] : null,
        category: f.category.trim() || null,
        default_dosage: f.default_dosage.trim() || null,
        default_frequency: f.default_frequency.trim() || null,
        default_duration: f.default_duration.trim() || null,
        instructions: f.instructions.trim() || null,
        is_active: true,
        clinic_id: clinic, doctor_id: null, approval_status: 'pending', submitted_by: doctorId,
      };
      const { data, error } = await (supabase as any).from('medications').insert([row]).select('id').single();
      if (error) throw error;
      toast.success('Medicine added', { description: clinic ? 'Saved to clinic masters — awaiting clinic admin approval.' : 'Saved to your medicines.' });
      onAdded({
        source: 'master', ref_id: data?.id ?? null, brand_name: name,
        generic_name: row.generic_name, dosage_form: f.dosage_form || null,
        default_dosage: row.default_dosage, default_frequency: row.default_frequency,
        default_duration: row.default_duration, default_instructions: row.instructions,
      });
      onOpenChange(false);
      setF({ name: '', generic_name: '', dosage_form: '', category: '', default_dosage: '', default_frequency: '', default_duration: '', instructions: '' });
    } catch (e: any) {
      toast.error('Could not add medicine', { description: e?.message });
    } finally { setSaving(false); }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg z-[200]" overlayClassName="z-[200]">
        <DialogHeader>
          <DialogTitle>Add new medicine</DialogTitle>
          <DialogDescription>Adds it to the clinic medicine masters and fills this prescription row.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2 space-y-1"><Label>Brand / medicine name *</Label><Input autoFocus value={f.name} onChange={set('name')} /></div>
          <div className="col-span-2 space-y-1"><Label>Generic name</Label><Input value={f.generic_name} onChange={set('generic_name')} /></div>
          <div className="space-y-1"><Label>Form</Label>
            <select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={f.dosage_form} onChange={set('dosage_form')}>
              <option value="">Select</option>{FORMS.map((x) => <option key={x} value={x}>{x}</option>)}
            </select>
          </div>
          <div className="space-y-1"><Label>Category</Label><Input placeholder="e.g. Acne, Hair" value={f.category} onChange={set('category')} /></div>
          <div className="space-y-1"><Label>Dosage</Label><Input placeholder="e.g. 1 tab, 3–4 ml" value={f.default_dosage} onChange={set('default_dosage')} /></div>
          <div className="space-y-1"><Label>Frequency</Label><Input placeholder="e.g. 1-0-1" value={f.default_frequency} onChange={set('default_frequency')} /></div>
          <div className="space-y-1"><Label>Duration</Label><Input placeholder="e.g. 10 days" value={f.default_duration} onChange={set('default_duration')} /></div>
          <div className="col-span-2 space-y-1"><Label>Instructions</Label><Textarea rows={2} value={f.instructions} onChange={set('instructions')} /></div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={save} disabled={saving}>{saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Add medicine</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
