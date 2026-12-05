import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import {
  CheckCircle2,
  Circle,
  Building2,
  Stethoscope,
  Users,
  Monitor,
  Calendar,
  Settings,
  UserCheck,
  ArrowRight,
  Database,
  KeyRound,
} from 'lucide-react';
import { useClinicSetupStatus } from '@/shared/components/onboarding-wizard/useClinicSetupStatus';
import { SetupCredentialsCard, type SetupCredential } from './SetupCredentialsCard';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

interface SetupReviewStepProps {
  clinicId: string;
  onGoToStep?: (step: number) => void;
  credentials?: SetupCredential[];
}

interface StatusItem {
  label: string;
  done: boolean;
  count: number;
  icon: React.ComponentType<{ className?: string }>;
  step: number;
}

export function SetupReviewStep({ clinicId, onGoToStep, credentials = [] }: SetupReviewStepProps) {
  const status = useClinicSetupStatus(clinicId);

  // Real number of saved portal/role access rows, so Review never claims access
  // is configured when nothing was saved.
  const { data: accessCount = 0 } = useQuery({
    queryKey: ['setup-role-access-count', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      const { count } = await supabase
        .from('clinic_role_access')
        .select('id', { count: 'exact', head: true })
        .eq('clinic_id', clinicId);
      return count || 0;
    },
  });

  const mastersCount =
    status.procedureTypeCount + status.procedureCount + status.serviceCount + status.medicineCount;

  const items: StatusItem[] = [
    { label: 'Branches', done: status.hasBranches, count: status.branchCount, icon: Building2, step: 3 },
    { label: 'Owner', done: !!status.hasOwner, count: status.ownerCount || 0, icon: UserCheck, step: 4 },
    { label: 'Doctors', done: status.hasDoctors, count: status.doctorCount, icon: Stethoscope, step: 5 },
    { label: 'Staff', done: status.hasStaff, count: status.staffCount, icon: Users, step: 6 },
    { label: 'Kiosks', done: status.hasKiosks, count: status.kioskCount, icon: Monitor, step: 7 },
    { label: 'Schedules', done: status.hasSchedules, count: status.scheduleCount, icon: Calendar, step: 8 },
    { label: 'Settings', done: status.hasConfiguration, count: status.hasConfiguration ? 1 : 0, icon: Settings, step: 9 },
    { label: 'Masters', done: status.hasMasters, count: mastersCount, icon: Database, step: 10 },
    { label: 'Patients', done: !!status.hasPatients, count: status.patientCount || 0, icon: Users, step: 11 },
    {
      label: 'Access & Roles',
      done: accessCount > 0,
      count: accessCount,
      icon: KeyRound,
      step: 12,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="text-center mb-6">
        <h3 className="text-lg font-semibold">Setup Review</h3>
        <p className="text-sm text-muted-foreground">
          Overview of your clinic's setup completion
        </p>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">Completion</CardTitle>
            <Badge variant={status.completionPercentage >= 80 ? 'default' : 'secondary'}>
              {status.completionPercentage}%
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <Progress value={status.completionPercentage} className="h-2 mb-4" />

          <div className="space-y-3">
            {items.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.label}
                  className="flex items-center justify-between p-3 rounded-lg border"
                >
                  <div className="flex items-center gap-3">
                    {item.done ? (
                      <CheckCircle2 className="h-5 w-5 text-green-600" />
                    ) : (
                      <Circle className="h-5 w-5 text-muted-foreground" />
                    )}
                    <Icon className="h-4 w-4 text-muted-foreground" />
                    <span className="font-medium text-sm">{item.label}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary" className="text-xs">
                      {item.count}
                    </Badge>
                    {onGoToStep && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => onGoToStep(item.step)}
                        className="h-7 text-xs"
                      >
                        Go <ArrowRight className="h-3 w-3 ml-1" />
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <SetupCredentialsCard credentials={credentials} />

      {status.isComplete && (
        <div className="text-center p-6 bg-green-50 rounded-lg border border-green-200">
          <CheckCircle2 className="h-12 w-12 mx-auto text-green-600 mb-3" />
          <h3 className="font-semibold text-green-900">Clinic is Ready!</h3>
          <p className="text-sm text-green-700 mt-1">
            All essential setup steps are complete. The clinic is operational.
          </p>
        </div>
      )}
    </div>
  );
}
