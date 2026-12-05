import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { AlertCircle, CheckCircle, Clock } from 'lucide-react';
import { format, isPast, isWithinInterval, addDays } from 'date-fns';

interface LicenseStatusCardProps {
  currentBranches: number;
  maxBranches: number;
  currentKiosks: number;
  maxKiosks: number;
  tier: string;
  expiresAt?: string;
}

export const LicenseStatusCard = ({
  currentBranches,
  maxBranches,
  currentKiosks,
  maxKiosks,
  tier,
  expiresAt,
}: LicenseStatusCardProps) => {
  const branchUsagePercent = (currentBranches / maxBranches) * 100;
  const kioskUsagePercent = (currentKiosks / maxKiosks) * 100;

  const getBranchStatus = () => {
    if (branchUsagePercent >= 100) return { color: 'text-destructive', icon: AlertCircle, label: 'At Limit' };
    if (branchUsagePercent >= 80) return { color: 'text-warning', icon: Clock, label: 'Near Limit' };
    return { color: 'text-success', icon: CheckCircle, label: 'Available' };
  };

  const getKioskStatus = () => {
    if (kioskUsagePercent >= 100) return { color: 'text-destructive', icon: AlertCircle, label: 'At Limit' };
    if (kioskUsagePercent >= 80) return { color: 'text-warning', icon: Clock, label: 'Near Limit' };
    return { color: 'text-success', icon: CheckCircle, label: 'Available' };
  };

  const getExpiryStatus = () => {
    if (!expiresAt) return null;
    const expiryDate = new Date(expiresAt);
    const now = new Date();

    if (isPast(expiryDate)) {
      return { color: 'text-destructive', label: 'Expired', icon: AlertCircle };
    }
    if (isWithinInterval(expiryDate, { start: now, end: addDays(now, 30) })) {
      return { color: 'text-warning', label: 'Expiring Soon', icon: Clock };
    }
    return { color: 'text-success', label: 'Active', icon: CheckCircle };
  };

  const branchStatus = getBranchStatus();
  const kioskStatus = getKioskStatus();
  const expiryStatus = getExpiryStatus();

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          License Status
          <Badge variant="outline" className="capitalize">
            {tier}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium">Branches</span>
            <div className="flex items-center gap-2">
              <span className={branchStatus.color}>
                {currentBranches}/{maxBranches}
              </span>
              <branchStatus.icon className={`w-4 h-4 ${branchStatus.color}`} />
            </div>
          </div>
          <div className="w-full bg-muted rounded-full h-2">
            <div
              className={`h-2 rounded-full transition-all ${
                branchUsagePercent >= 100
                  ? 'bg-destructive'
                  : branchUsagePercent >= 80
                  ? 'bg-warning'
                  : 'bg-success'
              }`}
              style={{ width: `${Math.min(branchUsagePercent, 100)}%` }}
            />
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium">Kiosks</span>
            <div className="flex items-center gap-2">
              <span className={kioskStatus.color}>
                {currentKiosks}/{maxKiosks}
              </span>
              <kioskStatus.icon className={`w-4 h-4 ${kioskStatus.color}`} />
            </div>
          </div>
          <div className="w-full bg-muted rounded-full h-2">
            <div
              className={`h-2 rounded-full transition-all ${
                kioskUsagePercent >= 100
                  ? 'bg-destructive'
                  : kioskUsagePercent >= 80
                  ? 'bg-warning'
                  : 'bg-success'
              }`}
              style={{ width: `${Math.min(kioskUsagePercent, 100)}%` }}
            />
          </div>
        </div>

        {expiresAt && (
          <div className="pt-2 border-t">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium">License Expires</span>
              <div className="flex items-center gap-2">
                <span className={expiryStatus?.color}>
                  {format(new Date(expiresAt), 'MMM dd, yyyy')}
                </span>
                {expiryStatus && <expiryStatus.icon className={`w-4 h-4 ${expiryStatus.color}`} />}
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
