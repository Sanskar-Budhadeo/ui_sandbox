import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { 
  MapPin, 
  Monitor, 
  Users, 
  Stethoscope, 
  Calendar,
  Settings,
  ShieldCheck,
  Database,
  CheckCircle2,
  PartyPopper,
  AlertCircle
} from 'lucide-react';
import { ClinicSetupStatus } from './types';
import { Clinic } from '@/types/clinic';
import { useNavigate } from 'react-router-dom';

interface ReviewStepProps {
  clinic: Clinic;
  setupStatus: ClinicSetupStatus;
  onGoToStep: (step: number) => void;
}

export function ReviewStep({ clinic, setupStatus, onGoToStep }: ReviewStepProps) {
  const navigate = useNavigate();

  const summaryItems = [
    {
      label: 'Branches',
      count: setupStatus.branchCount,
      icon: MapPin,
      step: 2,
      color: 'text-blue-600 bg-blue-100',
    },
    {
      label: 'Doctors',
      count: setupStatus.doctorCount,
      icon: Stethoscope,
      step: 3,
      color: 'text-amber-600 bg-amber-100',
    },
    {
      label: 'Admins',
      count: setupStatus.adminCount,
      icon: ShieldCheck,
      step: 4,
      color: 'text-indigo-600 bg-indigo-100',
    },
    {
      label: 'Staff',
      count: setupStatus.staffCount,
      icon: Users,
      step: 5,
      color: 'text-green-600 bg-green-100',
    },
    {
      label: 'Kiosks',
      count: setupStatus.kioskCount,
      icon: Monitor,
      step: 6,
      color: 'text-purple-600 bg-purple-100',
    },
    {
      label: 'Schedules',
      count: setupStatus.scheduleCount,
      icon: Calendar,
      step: 7,
      color: 'text-pink-600 bg-pink-100',
    },
    {
      label: 'Masters',
      count: setupStatus.procedureTypeCount + setupStatus.procedureCount + setupStatus.serviceCount + setupStatus.medicineCount,
      icon: Database,
      step: 9,
      color: 'text-teal-600 bg-teal-100',
    },
  ];

  const isMinimalComplete = setupStatus.hasBranches && setupStatus.hasDoctors;

  return (
    <div className="space-y-6">
      {/* Completion Banner */}
      {setupStatus.completionPercentage === 100 ? (
        <Card className="border-green-200 bg-green-50">
          <CardContent className="py-8">
            <div className="text-center">
              <PartyPopper className="h-16 w-16 mx-auto text-green-600 mb-4" />
              <h2 className="text-2xl font-bold text-green-800 mb-2">
                Congratulations!
              </h2>
              <p className="text-green-700 mb-6">
                Your clinic is fully configured and ready to go!
              </p>
              <Button onClick={() => navigate('/clinic-admin')} size="lg">
                Go to Dashboard
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : isMinimalComplete ? (
        <Card className="border-blue-200 bg-blue-50">
          <CardContent className="py-6">
            <div className="flex items-center gap-4">
              <CheckCircle2 className="h-12 w-12 text-blue-600" />
              <div className="flex-1">
                <h3 className="font-semibold text-blue-800">Ready to Start!</h3>
                <p className="text-blue-700 text-sm">
                  Your clinic has the minimum required setup. You can complete optional items later.
                </p>
              </div>
              <Button onClick={() => navigate('/clinic-admin')}>
                Go to Dashboard
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card className="border-amber-200 bg-amber-50">
          <CardContent className="py-6">
            <div className="flex items-center gap-4">
              <AlertCircle className="h-12 w-12 text-amber-600" />
              <div className="flex-1">
                <h3 className="font-semibold text-amber-800">Almost There!</h3>
                <p className="text-amber-700 text-sm">
                  Please add at least one branch and one doctor to complete the minimum setup.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Progress Card */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Setup Summary</CardTitle>
          <CardDescription>Review your clinic configuration</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Overall Completion</span>
              <span className="font-medium">{setupStatus.completionPercentage}%</span>
            </div>
            <Progress value={setupStatus.completionPercentage} className="h-3" />
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            {summaryItems.map((item) => (
              <button
                key={item.label}
                onClick={() => onGoToStep(item.step)}
                className="p-4 rounded-lg border hover:bg-muted/50 transition-colors text-center"
              >
                <div className={`h-12 w-12 mx-auto rounded-full ${item.color} flex items-center justify-center mb-2`}>
                  <item.icon className="h-6 w-6" />
                </div>
                <div className="text-2xl font-bold">{item.count}</div>
                <div className="text-sm text-muted-foreground">{item.label}</div>
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Required Items Status */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Required Setup Items</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            <div className="flex items-center justify-between p-3 rounded-lg border">
              <div className="flex items-center gap-3">
                <MapPin className="h-5 w-5 text-muted-foreground" />
                <span>At least 1 active branch</span>
              </div>
              {setupStatus.hasBranches ? (
                <Badge className="bg-green-100 text-green-800">
                  <CheckCircle2 className="h-3 w-3 mr-1" />
                  Complete
                </Badge>
              ) : (
                <Button variant="outline" size="sm" onClick={() => onGoToStep(2)}>
                  Add Branch
                </Button>
              )}
            </div>
            <div className="flex items-center justify-between p-3 rounded-lg border">
              <div className="flex items-center gap-3">
                <Stethoscope className="h-5 w-5 text-muted-foreground" />
                <span>At least 1 doctor</span>
              </div>
              {setupStatus.hasDoctors ? (
                <Badge className="bg-green-100 text-green-800">
                  <CheckCircle2 className="h-3 w-3 mr-1" />
                  Complete
                </Badge>
              ) : (
                <Button variant="outline" size="sm" onClick={() => onGoToStep(3)}>
                  Add Doctor
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Optional Items */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Optional Items</CardTitle>
          <CardDescription>These can be configured at any time from Settings</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            <div className="flex items-center justify-between p-3 rounded-lg border">
              <div className="flex items-center gap-3">
                <ShieldCheck className="h-5 w-5 text-muted-foreground" />
                <span>Admin Roles</span>
              </div>
              <Badge variant={setupStatus.hasAdminRoles ? 'default' : 'secondary'}>
                {setupStatus.adminCount} assigned
              </Badge>
            </div>
            <div className="flex items-center justify-between p-3 rounded-lg border">
              <div className="flex items-center gap-3">
                <Users className="h-5 w-5 text-muted-foreground" />
                <span>Staff Members</span>
              </div>
              <Badge variant={setupStatus.hasStaff ? 'default' : 'secondary'}>
                {setupStatus.staffCount} added
              </Badge>
            </div>
            <div className="flex items-center justify-between p-3 rounded-lg border">
              <div className="flex items-center gap-3">
                <Monitor className="h-5 w-5 text-muted-foreground" />
                <span>Kiosk Devices</span>
              </div>
              <Badge variant={setupStatus.hasKiosks ? 'default' : 'secondary'}>
                {setupStatus.kioskCount} configured
              </Badge>
            </div>
            <div className="flex items-center justify-between p-3 rounded-lg border">
              <div className="flex items-center gap-3">
                <Calendar className="h-5 w-5 text-muted-foreground" />
                <span>Weekly Schedules</span>
              </div>
              <Badge variant={setupStatus.hasSchedules ? 'default' : 'secondary'}>
                {setupStatus.scheduleCount} configured
              </Badge>
            </div>
            <div className="flex items-center justify-between p-3 rounded-lg border">
              <div className="flex items-center gap-3">
                <Settings className="h-5 w-5 text-muted-foreground" />
                <span>Clinic Configuration</span>
              </div>
              <Badge variant={setupStatus.hasConfiguration ? 'default' : 'secondary'}>
                {setupStatus.hasConfiguration ? 'Configured' : 'Using defaults'}
              </Badge>
            </div>
            <div className="flex items-center justify-between p-3 rounded-lg border">
              <div className="flex items-center gap-3">
                <Database className="h-5 w-5 text-muted-foreground" />
                <span>Master Data</span>
              </div>
              <Badge variant={setupStatus.hasMasters ? 'default' : 'secondary'}>
                {setupStatus.hasMasters
                  ? `${setupStatus.procedureTypeCount + setupStatus.procedureCount + setupStatus.serviceCount + setupStatus.medicineCount} items`
                  : 'None added'}
              </Badge>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
