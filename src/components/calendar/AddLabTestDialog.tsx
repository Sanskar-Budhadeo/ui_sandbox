import { useEffect, useMemo, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { supabase } from '@/integrations/supabase/client';
import { bookPrescriptionExtras } from '@/shared/lib/prescriptionBilling';
import { toast } from 'sonner';

/** Reception quick action: pick lab tests → lab orders + one unpaid bill for this visit. */
export function AddLabTestDialog({ open, onOpenChange, appointmentId, patientId, doctorId, onDone }: {
  open: boolean; onOpenChange: (o: boolean) => void; appointmentId?: string; patientId?: string; doctorId?: string; onDone?: () => void;
}) {
  const [clinicId, setClinicId] = useState<string | null>(null);
  const [tests, setTests] = useState<{ id: string; test_name: string; price: number | null }[]>([]);
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || !appointmentId) return;
    setPicked(new Set()); setQ('');
    (async () => {
      const { data: a } = await supabase.from('appointments').select('clinic_id').eq('id', appointmentId).maybeSingle();
      const cid = (a as any)?.clinic_id || null;
      setClinicId(cid);
      if (!cid) return;
      const { data } = await (supabase as any).from('lab_test_catalog').select('id, test_name, price')
        .or(`clinic_id.eq.${cid},clinic_id.is.null`).eq('is_active', true).order('test_name').limit(1000);
      setTests(data || []);
    })();
  }, [open, appointmentId]);

  const shown = useMemo(() => tests.filter((t) => t.test_name?.toLowerCase().includes(q.toLowerCase())).slice(0, 100), [tests, q]);
  const toggle = (id: string) => setPicked((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });

  const save = async () => {
    const chosen = tests.filter((t) => picked.has(t.id));
    if (!chosen.length) return;
    setSaving(true);
    try {
      await bookPrescriptionExtras({ lab_tests: chosen.map((t) => ({ name: t.test_name, test_id: t.id, book_in_lab: true })) } as any,
        { clinicId, patientId, doctorId, appointmentId });
      toast.success(`${chosen.length} lab test(s) added to the bill`);
      onDone?.(); onOpenChange(false);
    } catch (e: any) { toast.error(e?.message || 'Could not add lab tests'); } finally { setSaving(false); }
  };

  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent className="max-h-[85dvh] flex flex-col">
      <DialogHeader><DialogTitle>Add lab test</DialogTitle></DialogHeader>
      <Input placeholder="Search lab tests" value={q} onChange={(e) => setQ(e.target.value)} className="h-10" />
      <div className="flex-1 overflow-y-auto divide-y divide-border">
        {shown.length === 0 && <p className="text-sm text-muted-foreground py-4 text-center">No lab tests found</p>}
        {shown.map((t) => <label key={t.id} className="flex items-center gap-3 py-2 cursor-pointer">
          <Checkbox checked={picked.has(t.id)} onCheckedChange={() => toggle(t.id)} />
          <span className="flex-1 text-sm">{t.test_name}</span>
          <span className="text-sm text-muted-foreground">₹{Number(t.price || 0).toFixed(0)}</span>
        </label>)}
      </div>
      <DialogFooter><Button onClick={save} disabled={!picked.size || saving}>{saving ? 'Adding…' : `Add ${picked.size || ''} to bill`}</Button></DialogFooter>
    </DialogContent>
  </Dialog>;
}
