import { Badge } from '@/components/ui/badge';
import { Building2, GitBranch, User } from 'lucide-react';

export type OwnershipLevel = 'doctor' | 'branch' | 'clinic';

export function getOwnershipLevel(record: { doctor_id?: string | null; branch_id?: string | null }): OwnershipLevel {
  if (record.doctor_id) return 'doctor';
  if (record.branch_id) return 'branch';
  return 'clinic';
}

interface OwnershipBadgeProps {
  level: OwnershipLevel;
  branchName?: string;
  className?: string;
}

export const OwnershipBadge = ({ level, branchName, className }: OwnershipBadgeProps) => {
  if (level === 'clinic') {
    return (
      <Badge variant="outline" className={`gap-1 text-xs ${className || ''}`}>
        <Building2 className="h-3 w-3" />
        Clinic
      </Badge>
    );
  }

  if (level === 'branch') {
    return (
      <Badge variant="outline" className={`gap-1 text-xs ${className || ''}`}>
        <GitBranch className="h-3 w-3" />
        {branchName || 'Branch'}
      </Badge>
    );
  }

  return (
    <Badge variant="outline" className={`gap-1 text-xs ${className || ''}`}>
      <User className="h-3 w-3" />
      Mine
    </Badge>
  );
};
