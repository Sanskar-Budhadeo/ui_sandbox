import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { CheckCircle, Copy } from 'lucide-react';
import { toast } from 'sonner';
import type { DoctorOnboardingFormData } from './types';

interface Props {
  formData: DoctorOnboardingFormData;
  branches: Array<{ id: string; branch_name: string; branch_code: string }>;
  credentials: { email: string; password: string } | null;
  isSubmitting: boolean;
}

export const StepDoctorReview = ({ formData, branches, credentials, isSubmitting }: Props) => {
  const selectedBranch = branches.find(b => b.id === formData.branch_id);
  const enabledDays = formData.roster_entries.filter(e => e.enabled);

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success('Copied to clipboard');
  };

  if (credentials) {
    return (
      <Card className="border-emerald-200 bg-emerald-50/50">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center w-10 h-10 rounded-full bg-emerald-100">
              <CheckCircle className="h-5 w-5 text-emerald-600" />
            </div>
            <div>
              <CardTitle className="text-lg text-emerald-800">Doctor Onboarded Successfully!</CardTitle>
              <CardDescription>Share these credentials with the doctor</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="bg-white rounded-lg p-4 border space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground">Email</p>
                <p className="font-mono text-sm">{credentials.email}</p>
              </div>
              <button onClick={() => copyToClipboard(credentials.email)} className="p-2 hover:bg-muted rounded">
                <Copy className="h-4 w-4" />
              </button>
            </div>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground">Temporary Password</p>
                <p className="font-mono text-sm">{credentials.password}</p>
              </div>
              <button onClick={() => copyToClipboard(credentials.password)} className="p-2 hover:bg-muted rounded">
                <Copy className="h-4 w-4" />
              </button>
            </div>
            <button
              onClick={() => copyToClipboard(`Email: ${credentials.email}\nPassword: ${credentials.password}`)}
              className="w-full mt-2 px-4 py-2 text-sm bg-primary text-primary-foreground rounded-md hover:bg-primary/90"
            >
              Copy Both
            </button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-10 h-10 rounded-full bg-primary/10">
            <CheckCircle className="h-5 w-5 text-primary" />
          </div>
          <div>
            <CardTitle className="text-lg">Review & Confirm</CardTitle>
            <CardDescription>Verify the details before creating the doctor account</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <Section title="Doctor Details">
          <Row label="Name" value={formData.full_name} />
          <Row label="Email" value={formData.email} />
          <Row label="Phone" value={formData.phone || '—'} />
          <Row label="License" value={formData.medical_license_number} />
          <Row label="Specialization" value={formData.specialization || '—'} />
          <Row label="Experience" value={formData.years_of_experience ? `${formData.years_of_experience} years` : '—'} />
        </Section>

        <Section title="Branch">
          <Row label="Branch" value={selectedBranch?.branch_name || '—'} />
          <Row label="Default Branch" value={formData.is_default_branch ? 'Yes' : 'No'} />
        </Section>

        <Section title="Schedule">
          <Row label="Slot Duration" value={`${formData.slot_duration_minutes} min`} />
          <Row label="Working Days" value={enabledDays.length > 0 ? `${enabledDays.length} days` : 'Not configured'} />
        </Section>

        <Section title="Consultation">
          <Row label="Consultation Fee" value={formData.consultation_fee ? `₹${formData.consultation_fee}` : '—'} />
          <Row label="Follow-up Fee" value={formData.followup_fee ? `₹${formData.followup_fee}` : '—'} />
          <Row label="Max Patients/Day" value={formData.max_patients_per_day || '—'} />
        </Section>

        {(formData.base_salary || formData.employee_code) && (
          <Section title="Payroll">
            <Row label="Employee Code" value={formData.employee_code || '—'} />
            <Row label="Employment Type" value={formData.employment_type} />
            <Row label="Base Salary" value={formData.base_salary ? `₹${formData.base_salary}` : '—'} />
          </Section>
        )}

        {isSubmitting && (
          <div className="flex items-center justify-center py-4">
            <div className="animate-pulse text-sm text-muted-foreground">Creating doctor account…</div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div className="border rounded-lg p-3">
    <h4 className="text-sm font-medium text-foreground mb-2">{title}</h4>
    <div className="space-y-1">{children}</div>
  </div>
);

const Row = ({ label, value }: { label: string; value: string }) => (
  <div className="flex justify-between text-sm">
    <span className="text-muted-foreground">{label}</span>
    <span className="font-medium">{value}</span>
  </div>
);
