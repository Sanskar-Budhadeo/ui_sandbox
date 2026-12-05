import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { ALL_STAFF_ROLES, STAFF_ROLE_LABELS, type StaffRole } from '@/config/roleConfig';
import { UserPlus } from 'lucide-react';
import type { OnboardingFormData } from './types';

interface Props {
  formData: OnboardingFormData;
  updateFormData: (updates: Partial<OnboardingFormData>) => void;
}

export const StepAccountDetails = ({ formData, updateFormData }: Props) => {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-10 h-10 rounded-full bg-primary/10">
            <UserPlus className="h-5 w-5 text-primary" />
          </div>
          <div>
            <CardTitle className="text-lg">Staff Account Details</CardTitle>
            <CardDescription>Create a login account for the new staff member</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Full Name <span className="text-red-500">*</span></Label>
            <Input
              value={formData.full_name}
              onChange={(e) => updateFormData({ full_name: e.target.value })}
              placeholder="Enter full name"
            />
          </div>
          <div className="space-y-2">
            <Label>Email <span className="text-red-500">*</span></Label>
            <Input
              type="email"
              value={formData.email}
              onChange={(e) => updateFormData({ email: e.target.value })}
              placeholder="staff@clinic.com"
            />
            <p className="text-xs text-muted-foreground">Used for login. A temporary password will be generated.</p>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Phone</Label>
            <Input
              value={formData.phone}
              onChange={(e) => updateFormData({ phone: e.target.value })}
              placeholder="+91 9876543210"
            />
          </div>
          <div className="space-y-2">
            <Label>Role <span className="text-red-500">*</span></Label>
            <Select value={formData.staff_role} onValueChange={(v: StaffRole) => updateFormData({ staff_role: v })}>
              <SelectTrigger><SelectValue placeholder="Select role" /></SelectTrigger>
              <SelectContent>
                {ALL_STAFF_ROLES.map((role) => (
                  <SelectItem key={role} value={role}>{STAFF_ROLE_LABELS[role]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="space-y-2">
          <Label>Notes</Label>
          <Textarea
            value={formData.notes}
            onChange={(e) => updateFormData({ notes: e.target.value })}
            placeholder="Any notes about this staff member..."
            rows={2}
          />
        </div>
      </CardContent>
    </Card>
  );
};
