import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';

interface DoctorProfileEditorProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  doctor: any;
  onSuccess: () => void;
}

export const DoctorProfileEditor = ({ open, onOpenChange, doctor, onSuccess }: DoctorProfileEditorProps) => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    full_name: '',
    email: '',
    phone: '',
    medical_license_number: '',
    specialization: [] as string[],
    credentials: [] as string[],
    languages_spoken: [] as string[],
    clinic_name: '',
    clinic_address: '',
    years_of_experience: '' as string | number,
  });

  useEffect(() => {
    if (doctor && open) {
      setFormData({
        full_name: doctor.profiles?.full_name || '',
        email: doctor.profiles?.email || '',
        phone: doctor.profiles?.phone || doctor.phone || '',
        medical_license_number: doctor.medical_license_number || '',
        specialization: doctor.specialization || [],
        credentials: doctor.credentials || [],
        languages_spoken: (doctor.registration_details as any)?.languages_spoken || ['English'],
        clinic_name: doctor.clinic_name || '',
        clinic_address: doctor.clinic_address || '',
        years_of_experience: doctor.years_of_experience !== null && doctor.years_of_experience !== undefined ? doctor.years_of_experience : '',
      });
    }
  }, [doctor, open]);

  const handleSubmit = async () => {
    if (!doctor) return;

    setIsSubmitting(true);
    try {
      const cleanEmail = formData.email.trim().toLowerCase();
      const originalEmail = (doctor.profiles?.email || '').trim().toLowerCase();
      const emailChanged = cleanEmail && cleanEmail !== originalEmail;

      // If email or name is changing, update Supabase Auth first via admin function.
      // This ensures the old email is freed and new email is set in Auth.
      if (emailChanged || formData.full_name.trim() !== (doctor.profiles?.full_name || '').trim()) {
        const { data: { session } } = await supabase.auth.getSession();
        const fnBody: Record<string, any> = { target_user_id: doctor.user_id };
        if (emailChanged) fnBody.new_email = cleanEmail;
        if (formData.full_name.trim() !== (doctor.profiles?.full_name || '').trim()) {
          fnBody.new_full_name = formData.full_name.trim();
        }
        if (formData.phone !== (doctor.profiles?.phone || doctor.phone || '')) {
          fnBody.new_phone = formData.phone;
        }

        const res = await supabase.functions.invoke('admin-update-user', {
          body: fnBody,
          headers: { Authorization: `Bearer ${session?.access_token}` },
        });

        if (res.error || res.data?.error) {
          const msg = res.data?.error || res.error?.message || 'Failed to update user credentials';
          throw new Error(msg);
        }
      } else {
        // No email change — just update profiles table
        const { error: profileError } = await supabase
          .from('profiles')
          .update({
            full_name: formData.full_name,
            phone: formData.phone,
          })
          .eq('id', doctor.user_id);
        if (profileError) throw profileError;
      }

      // Update doctor_profiles table
      const numericExp = formData.years_of_experience === ''
        ? 0
        : Math.max(0, parseInt(String(formData.years_of_experience), 10) || 0);
      const existingReg = (doctor.registration_details as any) || {};

      const { error: doctorError } = await supabase
        .from('doctor_profiles')
        .update({
          medical_license_number: formData.medical_license_number,
          specialization: formData.specialization,
          credentials: formData.credentials,
          clinic_name: formData.clinic_name,
          clinic_address: formData.clinic_address,
          phone: formData.phone,
          years_of_experience: numericExp,
          registration_details: { ...existingReg, languages_spoken: formData.languages_spoken },
        })
        .eq('id', doctor.id);

      if (doctorError) throw doctorError;

      toast.success('Doctor profile updated successfully');
      onSuccess();
      onOpenChange(false);
    } catch (error: any) {
      console.error('Error updating doctor profile:', error);
      toast.error(error.message || 'Failed to update doctor profile');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSpecializationChange = (value: string) => {
    const specializations = value.split(',').map(s => s.trim()).filter(Boolean);
    setFormData({ ...formData, specialization: specializations });
  };

  const handleCredentialsChange = (value: string) => {
    const credentials = value.split(',').map(c => c.trim()).filter(Boolean);
    setFormData({ ...formData, credentials: credentials });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit Doctor Profile</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Personal Information */}
          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-muted-foreground">Personal Information</h3>
            
            <div className="grid gap-2">
              <Label htmlFor="full_name">Full Name</Label>
              <Input
                id="full_name"
                value={formData.full_name}
                onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                placeholder="Dr. John Smith"
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                placeholder="doctor@example.com"
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="phone">Phone</Label>
              <Input
                id="phone"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                placeholder="+1234567890"
              />
            </div>
          </div>

          {/* Professional Information */}
          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-muted-foreground">Professional Information</h3>
            
            <div className="grid gap-2">
              <Label htmlFor="medical_license_number">Medical License Number</Label>
              <Input
                id="medical_license_number"
                value={formData.medical_license_number}
                onChange={(e) => setFormData({ ...formData, medical_license_number: e.target.value })}
                placeholder="ML12345"
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="specialization">Specialization (comma-separated)</Label>
              <Input
                id="specialization"
                value={formData.specialization.join(', ')}
                onChange={(e) => handleSpecializationChange(e.target.value)}
                placeholder="Dermatology, Cosmetic Surgery"
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="credentials">Credentials (comma-separated)</Label>
              <Input
                id="credentials"
                value={formData.credentials.join(', ')}
                onChange={(e) => handleCredentialsChange(e.target.value)}
                placeholder="MD, FAAD, Board Certified"
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="years_of_experience">Years of Experience</Label>
              <Input
                id="years_of_experience"
                type="number"
                min="0"
                max="100"
                value={formData.years_of_experience !== undefined && formData.years_of_experience !== null ? formData.years_of_experience : ''}
                onChange={(e) => {
                  const val = e.target.value;
                  setFormData({ ...formData, years_of_experience: val === '' ? '' : Math.max(0, parseInt(val, 10) || 0) });
                }}
                placeholder="Enter years of experience"
              />
            </div>

            <div className="grid gap-2">
              <Label>Languages Spoken</Label>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {['English', 'Hindi', 'Marathi', 'Gujarati', 'Bengali', 'Tamil', 'Telugu', 'Kannada', 'Malayalam', 'Punjabi', 'Urdu', 'Spanish', 'French', 'German', 'Arabic'].map((lang) => {
                  const isSelected = formData.languages_spoken.includes(lang);
                  return (
                    <button
                      type="button"
                      key={lang}
                      onClick={() => {
                        const next = isSelected
                          ? formData.languages_spoken.filter(l => l !== lang)
                          : [...formData.languages_spoken, lang];
                        setFormData({ ...formData, languages_spoken: next });
                      }}
                      className={`px-2.5 py-1 text-xs rounded-full border transition-colors ${
                        isSelected
                          ? 'bg-primary text-primary-foreground border-primary font-medium'
                          : 'bg-muted/40 text-muted-foreground border-border/60 hover:bg-muted'
                      }`}
                    >
                      {isSelected ? '✓ ' : '+ '}{lang}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Clinic Information */}
          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-muted-foreground">Clinic Information</h3>
            
            <div className="grid gap-2">
              <Label htmlFor="clinic_name">Clinic Name</Label>
              <Input
                id="clinic_name"
                value={formData.clinic_name}
                onChange={(e) => setFormData({ ...formData, clinic_name: e.target.value })}
                placeholder="City Medical Center"
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="clinic_address">Clinic Address</Label>
              <Textarea
                id="clinic_address"
                value={formData.clinic_address}
                onChange={(e) => setFormData({ ...formData, clinic_address: e.target.value })}
                placeholder="123 Medical Plaza, Suite 100"
                rows={3}
              />
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={isSubmitting}>
            {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save Changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
