import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { CheckCircle, Copy, User, MapPin, DollarSign, Calendar, Clock, ShieldCheck } from 'lucide-react';
import { STAFF_ROLE_LABELS, type StaffRole } from '@/config/roleConfig';
import { toast } from 'sonner';
import type { OnboardingFormData } from './types';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

interface Props {
  formData: OnboardingFormData;
  branches: Array<{ id: string; branch_name: string; branch_code: string }>;
  credentials: { email: string; password: string } | null;
  isSubmitting: boolean;
}

export const StepReview = ({ formData, branches, credentials, isSubmitting }: Props) => {
  const selectedBranch = branches.find(b => b.id === formData.branch_id);
  const activeDays = formData.roster_entries.filter(e => e.enabled);

  const copyCredentials = () => {
    if (credentials) {
      navigator.clipboard.writeText(`Email: ${credentials.email}\nPassword: ${credentials.password}`);
      toast.success('Credentials copied to clipboard');
    }
  };

  if (credentials) {
    return (
      <div className="space-y-4">
        <Card className="border-emerald-200 bg-emerald-50/50">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="flex items-center justify-center w-12 h-12 rounded-full bg-emerald-100">
                <ShieldCheck className="h-6 w-6 text-emerald-600" />
              </div>
              <div>
                <CardTitle className="text-lg text-emerald-800">Onboarding Complete!</CardTitle>
                <CardDescription className="text-emerald-700">
                  {formData.full_name} has been set up successfully
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="p-4 bg-white rounded-lg border border-emerald-200 space-y-3">
              <p className="text-sm font-medium">Login Credentials — Share securely with staff member</p>
              <div className="flex items-center gap-2">
                <div className="flex-1 space-y-1">
                  <p className="text-sm"><span className="text-muted-foreground">Email:</span> {credentials.email}</p>
                  <p className="text-sm"><span className="text-muted-foreground">Password:</span> <code className="bg-muted px-2 py-0.5 rounded text-xs">{credentials.password}</code></p>
                </div>
                <button onClick={copyCredentials} className="p-2 rounded-md hover:bg-muted transition-colors">
                  <Copy className="h-4 w-4 text-muted-foreground" />
                </button>
              </div>
              <p className="text-xs text-amber-600">⚠ Staff must change password on first login</p>
            </div>
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <SummaryCard icon={User} label="Role" value={STAFF_ROLE_LABELS[formData.staff_role]} />
          <SummaryCard icon={MapPin} label="Branch" value={selectedBranch?.branch_name || '—'} />
          <SummaryCard icon={DollarSign} label="Salary" value={formData.base_salary ? `₹${Number(formData.base_salary).toLocaleString()}/${formData.salary_type}` : 'Not set'} />
        </div>
      </div>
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
            <CardDescription>Review all details before creating the staff account</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Account */}
        <ReviewSection title="Account Details" icon={User}>
          <ReviewRow label="Name" value={formData.full_name} />
          <ReviewRow label="Email" value={formData.email} />
          <ReviewRow label="Phone" value={formData.phone || '—'} />
          <ReviewRow label="Role" value={<Badge variant="outline" className="text-xs">{STAFF_ROLE_LABELS[formData.staff_role]}</Badge>} />
        </ReviewSection>

        {/* Branch */}
        <ReviewSection title="Branch Assignment" icon={MapPin}>
          <ReviewRow label="Branch" value={selectedBranch?.branch_name || '—'} />
          <ReviewRow label="Code" value={selectedBranch?.branch_code || '—'} />
        </ReviewSection>

        {/* Payroll */}
        {(formData.base_salary || formData.employee_code) && (
          <ReviewSection title="Payroll & HR" icon={DollarSign}>
            {formData.employee_code && <ReviewRow label="Employee Code" value={formData.employee_code} />}
            {formData.department && <ReviewRow label="Department" value={formData.department} />}
            <ReviewRow label="Employment" value={formData.employment_type.replace('_', ' ')} />
            {formData.base_salary && <ReviewRow label="Salary" value={`₹${Number(formData.base_salary).toLocaleString()} / ${formData.salary_type}`} />}
            {formData.bank_name && <ReviewRow label="Bank" value={`${formData.bank_name} (${formData.bank_ifsc})`} />}
          </ReviewSection>
        )}

        {/* Roster */}
        {activeDays.length > 0 && (
          <ReviewSection title="Weekly Roster" icon={Calendar}>
            <div className="flex flex-wrap gap-2">
              {activeDays.map(entry => (
                <Badge key={entry.day_of_week} variant="secondary" className="text-xs">
                  {DAYS[entry.day_of_week]} {entry.start_time}–{entry.end_time}
                </Badge>
              ))}
            </div>
          </ReviewSection>
        )}

        {/* Attendance */}
        <ReviewSection title="Attendance Defaults" icon={Clock}>
          <ReviewRow label="Shift Duration" value={`${formData.standard_shift_hours} hours`} />
          <ReviewRow label="Overtime" value={formData.overtime_enabled ? 'Enabled' : 'Disabled'} />
          <ReviewRow label="Late Threshold" value={`${formData.late_threshold_minutes} minutes`} />
        </ReviewSection>
      </CardContent>
    </Card>
  );
};

const ReviewSection = ({ title, icon: Icon, children }: { title: string; icon: any; children: React.ReactNode }) => (
  <div className="p-3 rounded-lg border bg-muted/30">
    <div className="flex items-center gap-2 mb-2">
      <Icon className="h-4 w-4 text-muted-foreground" />
      <h4 className="text-sm font-medium">{title}</h4>
    </div>
    <div className="space-y-1 pl-6">{children}</div>
  </div>
);

const ReviewRow = ({ label, value }: { label: string; value: React.ReactNode }) => (
  <div className="flex items-center justify-between text-sm">
    <span className="text-muted-foreground">{label}</span>
    <span className="font-medium">{value}</span>
  </div>
);

const SummaryCard = ({ icon: Icon, label, value }: { icon: any; label: string; value: string }) => (
  <div className="flex items-center gap-3 p-3 rounded-lg border bg-background">
    <Icon className="h-4 w-4 text-muted-foreground" />
    <div>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-sm font-medium">{value}</p>
    </div>
  </div>
);
