import { useEffect } from 'react';
import { useBranchFilter } from '../hooks/useBranchFilter';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { MapPin } from 'lucide-react';

interface BranchSelectProps {
  value: string | null;
  onChange: (branchId: string | null) => void;
  className?: string;
}

export function BranchSelect({ value, onChange, className }: BranchSelectProps) {
  const { branches, loading, isMultiBranch, singleBranchId } = useBranchFilter();

  // Single-branch clinic: no picker rendered, so pin the caller to the only branch.
  useEffect(() => {
    if (!loading && !isMultiBranch && singleBranchId && value !== singleBranchId) {
      onChange(singleBranchId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, isMultiBranch, singleBranchId, value]);

  if (loading || branches.length === 0 || !isMultiBranch) return null;


  return (
    <Select
      value={value || 'all'}
      onValueChange={(v) => onChange(v === 'all' ? null : v)}
    >
      <SelectTrigger className={className || 'w-[200px]'}>
        <MapPin className="w-4 h-4 mr-2 flex-shrink-0" />
        <SelectValue placeholder="All Branches" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="all">All Branches</SelectItem>
        {branches.map((branch) => (
          <SelectItem key={branch.id} value={branch.id}>
            {branch.branch_name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
