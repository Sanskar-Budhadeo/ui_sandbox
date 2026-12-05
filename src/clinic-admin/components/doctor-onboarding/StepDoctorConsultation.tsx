import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Heart } from 'lucide-react';
import type { DoctorOnboardingFormData } from './types';

interface Props {
  formData: DoctorOnboardingFormData;
  updateFormData: (updates: Partial<DoctorOnboardingFormData>) => void;
}

export const StepDoctorConsultation = ({ formData, updateFormData }: Props) => {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-10 h-10 rounded-full bg-primary/10">
            <Heart className="h-5 w-5 text-primary" />
          </div>
          <div>
            <CardTitle className="text-lg">Consultation Settings</CardTitle>
            <CardDescription>Configure fees and patient capacity</CardDescription>
          </div>
        </div>
        <Badge variant="outline" className="text-xs w-fit">Optional — can be updated later</Badge>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-2">
            <Label>Consultation Fee (₹)</Label>
            <Input
              type="number"
              value={formData.consultation_fee}
              onChange={(e) => updateFormData({ consultation_fee: e.target.value })}
              placeholder="e.g., 500"
            />
          </div>
          <div className="space-y-2">
            <Label>Follow-up Fee (₹)</Label>
            <Input
              type="number"
              value={formData.followup_fee}
              onChange={(e) => updateFormData({ followup_fee: e.target.value })}
              placeholder="e.g., 300"
            />
          </div>
          <div className="space-y-2">
            <Label>Max Patients / Day</Label>
            <Input
              type="number"
              value={formData.max_patients_per_day}
              onChange={(e) => updateFormData({ max_patients_per_day: e.target.value })}
              placeholder="e.g., 30"
            />
          </div>
        </div>
      </CardContent>
    </Card>
  );
};
