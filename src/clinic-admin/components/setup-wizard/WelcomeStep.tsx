import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { 
  Building2, 
  MapPin, 
  Monitor, 
  Users, 
  Stethoscope, 
  Calendar,
  Settings,
  ShieldCheck,
  CheckCircle2,
  Circle,
  Zap,
  ArrowRight
} from 'lucide-react';
import { ClinicSetupStatus } from './types';
import { Clinic } from '@/types/clinic';

interface WelcomeStepProps {
  clinic: Clinic;
  setupStatus: ClinicSetupStatus;
  onGoToStep: (step: number) => void;
  onQuickSetup: () => void;
}

export function WelcomeStep({ clinic, setupStatus, onGoToStep, onQuickSetup }: WelcomeStepProps) {
  const essentialsComplete = setupStatus.hasBranches && setupStatus.hasDoctors;

  const checklistItems = [
    {
      label: 'Branches',
      description: 'Start with your main location. Add more later from Settings.',
      isComplete: setupStatus.hasBranches,
      count: setupStatus.branchCount,
      step: 2,
      icon: MapPin,
      required: true,
    },
    {
      label: 'Doctors',
      description: 'Add at least one doctor to start seeing patients.',
      isComplete: setupStatus.hasDoctors,
      count: setupStatus.doctorCount,
      step: 3,
      icon: Stethoscope,
      required: true,
    },
    {
      label: 'Admin Roles',
      description: 'Assign managers, finance, and operations admins.',
      isComplete: setupStatus.hasAdminRoles,
      count: setupStatus.adminCount,
      step: 4,
      icon: ShieldCheck,
      required: false,
    },
    {
      label: 'Staff Members',
      description: 'Optional — add reception, nursing, and pharmacy staff anytime.',
      isComplete: setupStatus.hasStaff,
      count: setupStatus.staffCount,
      step: 5,
      icon: Users,
      required: false,
    },
    {
      label: 'Kiosk Devices',
      description: 'Self-service check-in devices for patients.',
      isComplete: setupStatus.hasKiosks,
      count: setupStatus.kioskCount,
      step: 6,
      icon: Monitor,
      required: false,
    },
    {
      label: 'Schedules',
      description: 'Weekly staff rosters for branch coverage.',
      isComplete: setupStatus.hasSchedules,
      count: setupStatus.scheduleCount,
      step: 7,
      icon: Calendar,
      required: false,
    },
    {
      label: 'Configuration',
      description: 'Consultation pricing, tax rates, and wallet settings.',
      isComplete: setupStatus.hasConfiguration,
      count: 0,
      step: 8,
      icon: Settings,
      required: false,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Clinic Info Card */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-4">
            {clinic.clinic_logo_url ? (
              <img
                src={clinic.clinic_logo_url}
                alt={clinic.clinic_name}
                className="h-16 w-16 rounded-lg object-cover"
              />
            ) : (
              <div className="h-16 w-16 rounded-lg bg-primary/10 flex items-center justify-center">
                <Building2 className="h-8 w-8 text-primary" />
              </div>
            )}
            <div>
              <CardTitle className="text-xl">{clinic.clinic_name}</CardTitle>
              <CardDescription className="font-mono">
                Code: {clinic.clinic_code}
              </CardDescription>
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* Quick Setup Card */}
      {!essentialsComplete && (
        <Card className="border-primary/30 bg-primary/5">
          <CardContent className="py-6">
            <div className="flex items-start gap-4">
              <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                <Zap className="h-6 w-6 text-primary" />
              </div>
              <div className="flex-1 space-y-3">
                <div>
                  <h3 className="font-semibold text-lg">Quick Setup</h3>
                  <p className="text-sm text-muted-foreground">
                    Get your clinic running in about 3 minutes. Just 2 essentials needed:
                  </p>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-sm">
                    {setupStatus.hasBranches ? (
                      <CheckCircle2 className="h-4 w-4 text-green-600" />
                    ) : (
                      <Circle className="h-4 w-4 text-muted-foreground" />
                    )}
                    <span className={setupStatus.hasBranches ? 'line-through text-muted-foreground' : ''}>
                      Add a branch location
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-sm">
                    {setupStatus.hasDoctors ? (
                      <CheckCircle2 className="h-4 w-4 text-green-600" />
                    ) : (
                      <Circle className="h-4 w-4 text-muted-foreground" />
                    )}
                    <span className={setupStatus.hasDoctors ? 'line-through text-muted-foreground' : ''}>
                      Add at least one doctor
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Button onClick={onQuickSetup}>
                    Set Up Essentials
                    <ArrowRight className="h-4 w-4 ml-2" />
                  </Button>
                  <span className="text-xs text-muted-foreground">
                    or scroll down for the full checklist
                  </span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Progress Overview */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Setup Progress</CardTitle>
          <CardDescription>
            Complete the setup to unlock all clinic features
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Completion</span>
            <span className="font-medium">{setupStatus.completionPercentage}%</span>
          </div>
          <Progress value={setupStatus.completionPercentage} className="h-2" />
          
          {setupStatus.isComplete ? (
            <div className="flex items-center gap-2 text-green-600 bg-green-50 p-3 rounded-lg">
              <CheckCircle2 className="h-5 w-5" />
              <span className="font-medium">Your clinic is fully configured!</span>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              Complete the required items below to get your clinic operational.
            </p>
          )}
        </CardContent>
      </Card>

      {/* Checklist */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Setup Checklist</CardTitle>
          <CardDescription>
            Click on any item to jump to that section
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {checklistItems.map((item) => (
              <button
                key={item.label}
                onClick={() => onGoToStep(item.step)}
                className="w-full flex items-center justify-between p-3 rounded-lg border hover:bg-muted/50 transition-colors text-left"
              >
                <div className="flex items-center gap-3">
                  {item.isComplete ? (
                    <CheckCircle2 className="h-5 w-5 text-green-600" />
                  ) : (
                    <Circle className="h-5 w-5 text-muted-foreground" />
                  )}
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{item.label}</span>
                      {item.required && (
                        <Badge variant="secondary" className="text-xs">Required</Badge>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground">{item.description}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {item.count > 0 && (
                    <Badge variant="outline">{item.count}</Badge>
                  )}
                  <item.icon className="h-4 w-4 text-muted-foreground" />
                </div>
              </button>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
