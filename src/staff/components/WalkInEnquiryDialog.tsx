import { ReferralFields } from '@/shared/components/patients/ReferralFields';
import { emptyReferral, hasReferral, type ReferralValue } from '@/lib/patients/patientReferral';
import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { X } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  branchId: string;
  clinicId: string;
}

export const WalkInEnquiryDialog = ({ open, onOpenChange, branchId, clinicId }: Props) => {
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [gender, setGender] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [purpose, setPurpose] = useState('enquiry');
  const [source, setSource] = useState('walk-in');
  const [notes, setNotes] = useState('');
  const [interestedServices, setInterestedServices] = useState<string[]>([]);
  const [serviceInput, setServiceInput] = useState('');
  const [otherService, setOtherService] = useState('');
  const [availableServices, setAvailableServices] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [referral, setReferral] = useState<ReferralValue>(emptyReferral);

  useEffect(() => {
    if (open) {
      resetForm();
      fetchServices();
    }
  }, [open]);

  const resetForm = () => {
    setFullName(''); setPhone(''); setEmail(''); setGender(''); setDateOfBirth('');
    setPurpose('enquiry'); setSource('walk-in'); setNotes(''); setReferral(emptyReferral);
    setInterestedServices([]); setServiceInput(''); setOtherService('');
  };

  // The walk-in catalogue must come from the clinic's own procedure master
  // (clinic_procedures). The legacy `procedure_services` table is empty, which is
  // why "Select Services" showed nothing.
  const fetchServices = async () => {
    if (!clinicId) { setAvailableServices([]); return; }
    const { data, error } = await supabase
      .from('clinic_procedures')
      .select('procedure_name')
      .eq('clinic_id', clinicId)
      .eq('is_active', true)
      .order('procedure_name');
    if (error) {
      console.error('Failed to load clinic services for walk-in enquiry:', error);
      toast.error('Could not load the service list');
      setAvailableServices([]);
      return;
    }
    const unique = [...new Set((data || []).map((s: any) => s.procedure_name).filter(Boolean))];
    setAvailableServices(unique as string[]);
  };

  const addService = (svc: string) => {
    if (svc && !interestedServices.includes(svc)) {
      setInterestedServices(prev => [...prev, svc]);
    }
    setServiceInput('');
  };

  const removeService = (svc: string) => {
    setInterestedServices(prev => prev.filter(s => s !== svc));
  };

  const handleSubmit = async () => {
    if (!fullName.trim()) { toast.error('Full name is required'); return; }
    if (!phone.trim()) { toast.error('Phone number is required'); return; }

    setSubmitting(true);
    try {
      const user = (await supabase.auth.getUser()).data.user;

      const services = [...interestedServices];
      if (otherService.trim()) services.push(`Other: ${otherService.trim()}`);

      const { error } = await supabase.from('patient_enquiries').insert({
        clinic_id: clinicId,
        branch_id: branchId,
        full_name: fullName.trim(),
        phone: phone.trim(),
        email: email.trim() || null,
        gender: gender || null,
        date_of_birth: dateOfBirth || null,
        purpose,
        source,
        notes: notes.trim() || null,
        interested_services: services.length > 0 ? services : null,
        handled_by: user?.id,
        status: 'new',
        referral: hasReferral(referral) ? (referral as any) : null,
      } as any);

      if (error) throw error;

      toast.success('Walk-in enquiry saved successfully');
      onOpenChange(false);
    } catch (err: any) {
      console.error('Error saving enquiry:', err);
      toast.error(err.message || 'Failed to save enquiry');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Register Walk-in Enquiry</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Full Name *</Label>
              <Input value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Patient name" />
            </div>
            <div className="space-y-1.5">
              <Label>Phone *</Label>
              <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91..." />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Email</Label>
              <Input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="email@example.com" />
            </div>
            <div className="space-y-1.5">
              <Label>Gender</Label>
              <Select value={gender} onValueChange={setGender}>
                <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="male">Male</SelectItem>
                  <SelectItem value="female">Female</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Date of Birth</Label>
            <Input
              type="date"
              value={dateOfBirth}
              onChange={(e) => setDateOfBirth(e.target.value)}
              max={new Date().toISOString().split('T')[0]}
            />
          </div>


          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Purpose of Visit</Label>
              <Select value={purpose} onValueChange={setPurpose}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="consultation">Consultation</SelectItem>
                  <SelectItem value="treatment">Treatment</SelectItem>
                  <SelectItem value="enquiry">General Enquiry</SelectItem>
                  <SelectItem value="follow-up">Follow-up</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Source</Label>
              <Select value={source} onValueChange={setSource}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="walk-in">Walk-in</SelectItem>
                  <SelectItem value="phone">Phone Call</SelectItem>
                  <SelectItem value="referral">Referral</SelectItem>
                  <SelectItem value="social_media">Social Media</SelectItem>
                  <SelectItem value="website">Website</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Interested Services</Label>
            <Select value={serviceInput} onValueChange={(v) => addService(v)}>
              <SelectTrigger><SelectValue placeholder="Select services..." /></SelectTrigger>
              <SelectContent>
                {availableServices.filter(s => !interestedServices.includes(s)).length === 0 ? (
                  <div className="px-3 py-4 text-sm text-muted-foreground">
                    No services in this clinic's catalogue yet — use "Other" below.
                  </div>
                ) : (
                  availableServices
                    .filter(s => !interestedServices.includes(s))
                    .map(s => (
                      <SelectItem key={s} value={s}>{s}</SelectItem>
                    ))
                )}
              </SelectContent>
            </Select>
            {interestedServices.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {interestedServices.map(s => (
                  <Badge key={s} variant="secondary" className="gap-1">
                    {s}
                    <button onClick={() => removeService(s)}><X className="h-3 w-3" /></button>
                  </Badge>
                ))}
              </div>
            )}
            <div className="mt-2">
              <Label className="text-xs text-muted-foreground">Other (not listed)</Label>
              <Input
                value={otherService}
                onChange={(e) => setOtherService(e.target.value)}
                placeholder="Specify another service…"
              />
            </div>
          </div>

          <div><ReferralFields clinicId={clinicId} value={referral} onChange={setReferral} /></div>
          <div className="space-y-1.5">
            <Label>Notes</Label>
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Additional notes..."
              rows={3}
              voiceMode="translate_english"
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={submitting}>
            {submitting ? 'Saving...' : 'Save Enquiry'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
