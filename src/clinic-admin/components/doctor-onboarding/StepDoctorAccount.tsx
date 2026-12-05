import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Stethoscope } from 'lucide-react';
import { PendingCredentialsPicker } from '@/components/credentials/PendingCredentialsPicker';
import type { DoctorOnboardingFormData } from './types';

interface Props {
  formData: DoctorOnboardingFormData;
  updateFormData: (updates: Partial<DoctorOnboardingFormData>) => void;
}

export const StepDoctorAccount = ({ formData, updateFormData }: Props) => {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-10 h-10 rounded-full bg-primary/10">
            <Stethoscope className="h-5 w-5 text-primary" />
          </div>
          <div>
            <CardTitle className="text-lg">Doctor Details</CardTitle>
            <CardDescription>Basic account and professional information</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-5">
        <div>
          <h4 className="text-sm font-medium mb-3 text-foreground">Personal Information</h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Full Name *</Label>
              <Input
                value={formData.full_name}
                onChange={(e) => updateFormData({ full_name: e.target.value })}
                placeholder="Dr. John Doe"
              />
            </div>
            <div className="space-y-2">
              <Label>Email *</Label>
              <Input
                type="email"
                value={formData.email}
                onChange={(e) => updateFormData({ email: e.target.value })}
                placeholder="doctor@clinic.com"
              />
            </div>
            <div className="space-y-2">
              <Label>Phone</Label>
              <Input
                value={formData.phone}
                onChange={(e) => updateFormData({ phone: e.target.value })}
                placeholder="+91 9876543210"
              />
            </div>
            <div className="space-y-2">
              <Label>Years of Experience</Label>
              <Input
                type="number"
                value={formData.years_of_experience}
                onChange={(e) => updateFormData({ years_of_experience: e.target.value })}
                placeholder="e.g., 10"
              />
            </div>
          </div>
        </div>

        <div>
          <h4 className="text-sm font-medium mb-3 text-foreground">Professional Details</h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Medical License Number *</Label>
              <Input
                value={formData.medical_license_number}
                onChange={(e) => updateFormData({ medical_license_number: e.target.value })}
                placeholder="e.g., MCI-12345"
              />
            </div>
            <div className="space-y-2">
              <Label>Issuing Council / Authority</Label>
              <Input
                value={formData.license_authority}
                onChange={(e) => updateFormData({ license_authority: e.target.value })}
                placeholder="e.g., Maharashtra Medical Council"
              />
            </div>
            <div className="space-y-2">
              <Label>Licence Expiry Date</Label>
              <Input
                type="date"
                value={formData.license_expires_at}
                onChange={(e) => updateFormData({ license_expires_at: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Specialization</Label>
              <Input
                value={formData.specialization}
                onChange={(e) => updateFormData({ specialization: e.target.value })}
                placeholder="e.g., Dermatology, Cosmetology"
              />
            </div>
          </div>
          <div className="mt-4 space-y-2">
            <Label>Credentials / Qualifications</Label>
            <Textarea
              value={formData.credentials}
              onChange={(e) => updateFormData({ credentials: e.target.value })}
              placeholder="e.g., MBBS, MD (Dermatology), FAAD"
              rows={2}
            />
          </div>
        </div>

        <div>
          <h4 className="text-sm font-medium mb-3 text-foreground">Licence & Certificate Copies</h4>
          <PendingCredentialsPicker
            subjectType="doctor"
            value={formData.pending_credentials}
            onChange={(pending_credentials) => updateFormData({ pending_credentials })}
          />
        </div>
      </CardContent>
    </Card>
  );
};
