import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Loader2, QrCode, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { PhoneInput } from '@/components/ui/phone-input';
import { validatePhone } from '@/lib/phone';

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  doctorId: string;
  clinicId: string | null;
  branchId: string | null;
  onCreated: (p: { id: string; full_name: string; phone?: string; isWalkIn: boolean }) => void;
}

/** Phone apps run on capacitor://localhost, which a patient's phone can't open. */
const publicBase = () => {
  const o = window.location.origin;
  return /^https?:\/\//.test(o) && !/localhost|127\.0\.0\.1/.test(o) ? o : 'https://example.com';
};

export const AddPatientSheet: React.FC<Props> = ({ open, onOpenChange, doctorId, clinicId, branchId, onCreated }) => {
  const [resolvedBranch, setResolvedBranch] = useState<string | null>(branchId);
  const [qr, setQr] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [gender, setGender] = useState('');
  const [dob, setDob] = useState('');
  const [saving, setSaving] = useState(false);

  // Use the doctor's/staff's branch; otherwise the clinic's first active branch.
  useEffect(() => {
    if (!open) return;
    if (branchId && branchId !== 'all') { setResolvedBranch(branchId); return; }
    if (!clinicId) return;
    (supabase as any).from('clinic_branches').select('id').eq('clinic_id', clinicId)
      .order('created_at', { ascending: true }).limit(1)
      .then(({ data }: any) => setResolvedBranch(data?.[0]?.id ?? null));
  }, [open, branchId, clinicId]);

  const regUrl = resolvedBranch ? `${publicBase()}/register/${resolvedBranch}` : null;
  useEffect(() => {
    if (regUrl) QRCode.toDataURL(regUrl, { width: 320, margin: 1 }).then(setQr).catch(() => setQr(null));
  }, [regUrl]);

  const save = async () => {
    const phoneCheck = validatePhone(phone);
    if (!name.trim() || !phoneCheck.valid) {
      toast.error(!name.trim() ? 'Enter the patient name' : phoneCheck.error || 'Invalid phone number');
      return;
    }
    setSaving(true);
    try {
      const { data, error } = await supabase.functions.invoke('kiosk-patient-register', {
        body: {
          doctor_id: doctorId,
          branch_id: resolvedBranch,
          action_type: 'register_new',
          patient_data: { full_name: name.trim(), phone: phoneCheck.normalized, gender: gender || undefined, birth_date: dob || undefined },
        },
      });
      if (error || !data?.patient?.id) throw new Error((data as any)?.error || error?.message || 'Could not add patient');
      toast.success('Patient added');
      onCreated({ id: data.patient.id, full_name: name.trim(), phone: phoneCheck.normalized, isWalkIn: true });
      setName(''); setPhone(''); setGender(''); setDob('');
      onOpenChange(false);
    } catch (e: any) {
      toast.error(e.message || 'Could not add patient');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader><DialogTitle>Add new patient</DialogTitle></DialogHeader>
        <Tabs defaultValue="qr">
          <TabsList className="grid grid-cols-2 w-full">
            <TabsTrigger value="qr"><QrCode className="w-4 h-4 mr-1" />Patient scans</TabsTrigger>
            <TabsTrigger value="form"><UserPlus className="w-4 h-4 mr-1" />Quick add</TabsTrigger>
          </TabsList>
          <TabsContent value="qr" className="space-y-3 text-center">
            {!resolvedBranch ? (
              <p className="text-sm text-muted-foreground py-6">No branch found for your clinic. Use Quick add.</p>
            ) : qr ? (
              <>
                <img src={qr} alt="Patient registration QR" className="mx-auto w-56 h-56 rounded-xl border border-border bg-background p-2" />
                <p className="text-sm text-foreground">Ask the patient to scan with their phone camera and fill in their details.</p>
                <p className="text-xs text-muted-foreground">Once they submit, search their name under Walk-in.</p>
              </>
            ) : (
              <Loader2 className="w-6 h-6 animate-spin mx-auto my-10" />
            )}
          </TabsContent>
          <TabsContent value="form" className="space-y-3">
            <div><Label>Full name *</Label><Input className="h-10" value={name} onChange={(e) => setName(e.target.value)} /></div>
            <div><Label>Mobile number *</Label><PhoneInput value={phone} onChange={setPhone} /></div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label>Gender</Label>
                <select className="h-10 w-full rounded-md border border-input bg-background px-2 text-sm" value={gender} onChange={(e) => setGender(e.target.value)}>
                  <option value="">—</option><option value="male">Male</option><option value="female">Female</option><option value="other">Other</option>
                </select>
              </div>
              <div><Label>Date of birth</Label><Input className="h-10" type="date" value={dob} onChange={(e) => setDob(e.target.value)} /></div>
            </div>
            <Button className="w-full h-11" onClick={save} disabled={saving}>
              {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}Add and select
            </Button>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
};
