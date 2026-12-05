import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { DollarSign } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import type { DoctorOnboardingFormData } from './types';

interface Props {
  formData: DoctorOnboardingFormData;
  updateFormData: (updates: Partial<DoctorOnboardingFormData>) => void;
}

export const StepDoctorPayroll = ({ formData, updateFormData }: Props) => {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-10 h-10 rounded-full bg-primary/10">
            <DollarSign className="h-5 w-5 text-primary" />
          </div>
          <div>
            <CardTitle className="text-lg">Payroll & HR Setup</CardTitle>
            <CardDescription>Configure salary, employment type, and bank details</CardDescription>
          </div>
        </div>
        <Badge variant="outline" className="text-xs w-fit">Optional — can be set up later in HR & Payroll</Badge>
      </CardHeader>
      <CardContent className="space-y-5">
        <div>
          <h4 className="text-sm font-medium mb-3 text-foreground">Employment Details</h4>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>Employee Code</Label>
              <Input value={formData.employee_code} onChange={(e) => updateFormData({ employee_code: e.target.value })} placeholder="DOC-001" />
            </div>
            <div className="space-y-2">
              <Label>Department</Label>
              <Input value={formData.department} onChange={(e) => updateFormData({ department: e.target.value })} placeholder="Clinical" />
            </div>
            <div className="space-y-2">
              <Label>Date of Joining</Label>
              <Input type="date" value={formData.date_of_joining} onChange={(e) => updateFormData({ date_of_joining: e.target.value })} />
            </div>
          </div>
        </div>

        <div>
          <h4 className="text-sm font-medium mb-3 text-foreground">Salary Structure</h4>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>Employment Type</Label>
              <Select value={formData.employment_type} onValueChange={(v) => updateFormData({ employment_type: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="full_time">Full Time</SelectItem>
                  <SelectItem value="part_time">Part Time</SelectItem>
                  <SelectItem value="contract">Contract</SelectItem>
                  <SelectItem value="visiting">Visiting</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Salary Type</Label>
              <Select value={formData.salary_type} onValueChange={(v) => updateFormData({ salary_type: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="hourly">Hourly</SelectItem>
                  <SelectItem value="daily">Daily</SelectItem>
                  <SelectItem value="monthly">Monthly</SelectItem>
                  <SelectItem value="annual">Annual</SelectItem>
                  <SelectItem value="per_visit">Per Visit</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Base Salary (₹)</Label>
              <Input type="number" value={formData.base_salary} onChange={(e) => updateFormData({ base_salary: e.target.value })} placeholder="0" />
            </div>
          </div>
        </div>

        <div>
          <h4 className="text-sm font-medium mb-3 text-foreground">Bank Details</h4>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>Bank Name</Label>
              <Input value={formData.bank_name} onChange={(e) => updateFormData({ bank_name: e.target.value })} placeholder="e.g., HDFC Bank" />
            </div>
            <div className="space-y-2">
              <Label>Account Number</Label>
              <Input value={formData.bank_account_number} onChange={(e) => updateFormData({ bank_account_number: e.target.value })} placeholder="Account number" />
            </div>
            <div className="space-y-2">
              <Label>IFSC Code</Label>
              <Input value={formData.bank_ifsc} onChange={(e) => updateFormData({ bank_ifsc: e.target.value })} placeholder="e.g., HDFC0001234" />
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};
