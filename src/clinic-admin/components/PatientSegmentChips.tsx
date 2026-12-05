import React from 'react';
import { useClinicPatientSegments, SegmentKey } from '@/hooks/useClinicPatientSegments';
import { useClinic } from '@/hooks/useClinic';
import { useOptionalBranchFilter } from '@/clinic-admin/hooks/useBranchFilter';
import { useOptionalBranchContext } from '@/contexts/BranchContext';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface Props {
  active: SegmentKey;
  onChange: (key: SegmentKey) => void;
}

const SEGMENTS: { key: SegmentKey; label: string; tone: string }[] = [
  { key: 'total', label: 'Total', tone: 'bg-primary/10 text-primary border-primary/30' },
  { key: 'new_30', label: 'New (30d)', tone: 'bg-scoring-excellent/10 text-scoring-excellent border-scoring-excellent/30' },
  { key: 'repeat', label: 'Repeat', tone: 'bg-scoring-good/10 text-scoring-good border-scoring-good/30' },
  { key: 'member', label: 'Members', tone: 'bg-category-medicine-light text-category-medicine border-category-medicine/30' },
  { key: 'inactive_30', label: 'Inactive 30d+', tone: 'bg-scoring-average/10 text-scoring-average border-scoring-average/30' },
  { key: 'inactive_90', label: 'Inactive 90d+', tone: 'bg-scoring-poor/10 text-scoring-poor border-scoring-poor/30' },
];

export const PatientSegmentChips: React.FC<Props> = ({ active, onChange }) => {
  const { clinic } = useClinic();
  const adminBranch = useOptionalBranchFilter();
  const branchContext = useOptionalBranchContext();
  const selectedBranch = adminBranch ? adminBranch.selectedBranchId : branchContext?.selectedBranchId;
  const selectedBranchId = selectedBranch === 'all' ? null : selectedBranch ?? null;
  const { data, isLoading } = useClinicPatientSegments(clinic?.id ?? null, selectedBranchId);

  return (
    <div className="flex flex-wrap gap-2">
      {SEGMENTS.map((s) => {
        const value = data?.[s.key] ?? 0;
        const isActive = active === s.key;
        return (
          <Button
            key={s.key}
            variant="ghost"
            type="button"
            onClick={() => onChange(s.key)}
            className={cn(
              'inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium border transition-all',
              s.tone,
              isActive ? 'ring-2 ring-offset-1 ring-primary/40 scale-[1.02]' : 'opacity-80 hover:opacity-100',
            )}
          >
            <span>{s.label}</span>
            <span className="px-1.5 py-0.5 rounded-full bg-background/80 text-foreground text-[10px] font-semibold min-w-[20px] text-center">
              {isLoading ? '…' : value}
            </span>
          </Button>
        );
      })}
    </div>
  );
};
