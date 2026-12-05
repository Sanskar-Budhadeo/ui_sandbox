import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { MapPin, Building2, Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { OnboardingFormData } from './types';

interface Props {
  formData: OnboardingFormData;
  updateFormData: (updates: Partial<OnboardingFormData>) => void;
  branches: Array<{ id: string; branch_name: string; branch_code: string }>;
}

export const StepBranchAssignment = ({ formData, updateFormData, branches }: Props) => {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-10 h-10 rounded-full bg-primary/10">
            <MapPin className="h-5 w-5 text-primary" />
          </div>
          <div>
            <CardTitle className="text-lg">Branch Assignment</CardTitle>
            <CardDescription>Select the branch where this staff member will work</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <Label>Select Branch <span className="text-red-500">*</span></Label>
        {branches.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <Building2 className="h-8 w-8 mx-auto mb-2 opacity-50" />
            <p>No branches found. Please create a branch first.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {branches.map((branch) => {
              const isSelected = formData.branch_id === branch.id;
              return (
                <button
                  key={branch.id}
                  onClick={() => updateFormData({ branch_id: branch.id })}
                  className={cn(
                    'relative flex items-center gap-3 p-4 rounded-lg border-2 text-left transition-all',
                    isSelected
                      ? 'border-primary bg-primary/5'
                      : 'border-border hover:border-muted-foreground/30 hover:bg-muted/50'
                  )}
                >
                  <div className={cn(
                    'flex items-center justify-center w-10 h-10 rounded-full shrink-0',
                    isSelected ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
                  )}>
                    <Building2 className="h-5 w-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className={cn('font-medium text-sm', isSelected && 'text-primary')}>
                      {branch.branch_name}
                    </p>
                    <p className="text-xs text-muted-foreground">Code: {branch.branch_code}</p>
                  </div>
                  {isSelected && (
                    <Check className="h-5 w-5 text-primary shrink-0" />
                  )}
                </button>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
};
