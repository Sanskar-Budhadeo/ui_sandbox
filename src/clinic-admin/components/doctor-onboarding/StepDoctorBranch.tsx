import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { MapPin, Building2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { DoctorOnboardingFormData } from './types';

interface Props {
  formData: DoctorOnboardingFormData;
  updateFormData: (updates: Partial<DoctorOnboardingFormData>) => void;
  branches: Array<{ id: string; branch_name: string; branch_code: string }>;
}

export const StepDoctorBranch = ({ formData, updateFormData, branches }: Props) => {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-10 h-10 rounded-full bg-primary/10">
            <MapPin className="h-5 w-5 text-primary" />
          </div>
          <div>
            <CardTitle className="text-lg">Branch Assignment</CardTitle>
            <CardDescription>Select the branch where the doctor will practice</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {branches.length === 0 ? (
          <p className="text-sm text-muted-foreground">No active branches found. Create a branch first.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {branches.map((branch) => (
              <button
                key={branch.id}
                onClick={() => updateFormData({ branch_id: branch.id })}
                className={cn(
                  'flex items-center gap-3 p-4 rounded-lg border transition-all text-left',
                  formData.branch_id === branch.id
                    ? 'border-primary bg-primary/5 ring-1 ring-primary/20'
                    : 'border-border hover:border-primary/30'
                )}
              >
                <Building2 className={cn('h-5 w-5', formData.branch_id === branch.id ? 'text-primary' : 'text-muted-foreground')} />
                <div>
                  <p className="font-medium text-sm">{branch.branch_name}</p>
                  <p className="text-xs text-muted-foreground">{branch.branch_code}</p>
                </div>
              </button>
            ))}
          </div>
        )}

        {formData.branch_id && (
          <div className="flex items-center gap-3 pt-2 border-t">
            <Switch
              checked={formData.is_default_branch}
              onCheckedChange={(checked) => updateFormData({ is_default_branch: checked })}
            />
            <Label className="text-sm">Set as default branch for this doctor</Label>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
