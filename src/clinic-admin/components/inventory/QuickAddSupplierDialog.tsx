import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clinicId: string | null;
  onCreated: (vendor: { id: string; vendor_name: string }) => void;
}

export function QuickAddSupplierDialog({ open, onOpenChange, clinicId, onCreated }: Props) {
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    vendor_name: '', contact_person: '', phone: '', email: '', gst_number: '',
  });

  const reset = () => setForm({ vendor_name: '', contact_person: '', phone: '', email: '', gst_number: '' });

  const handleSave = async () => {
    if (!clinicId) return;
    if (!form.vendor_name.trim()) { toast.error('Supplier name is required'); return; }
    setSaving(true);
    const { data, error } = await supabase
      .from('vendors')
      .insert({
        clinic_id: clinicId,
        vendor_name: form.vendor_name.trim(),
        contact_person: form.contact_person || null,
        phone: form.phone || null,
        email: form.email || null,
        gst_number: form.gst_number || null,
        is_active: true,
      })
      .select('id, vendor_name')
      .single();
    setSaving(false);
    if (error || !data) { toast.error('Failed to add supplier'); return; }
    toast.success('Supplier added');
    onCreated(data);
    reset();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) reset(); onOpenChange(o); }}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Add New Supplier</DialogTitle></DialogHeader>
        <div className="space-y-3 py-2">
          <div className="space-y-1">
            <Label>Supplier Name *</Label>
            <Input value={form.vendor_name} onChange={(e) => setForm({ ...form, vendor_name: e.target.value })} placeholder="Company name" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>Contact Person</Label>
              <Input value={form.contact_person} onChange={(e) => setForm({ ...form, contact_person: e.target.value })} />
            </div>
            <div className="space-y-1">
              <Label>Phone</Label>
              <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>Email</Label>
              <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <div className="space-y-1">
              <Label>GST Number</Label>
              <Input value={form.gst_number} onChange={(e) => setForm({ ...form, gst_number: e.target.value })} />
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>Cancel</Button>
          <Button onClick={handleSave} disabled={saving}>{saving ? 'Saving…' : 'Save Supplier'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
