import React, { useEffect, useMemo, useState } from 'react';
import { Crown, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useActivePatientMembership } from '@/hooks/useActivePatientMembership';
import { applyMembershipToItems, computePointsEarned, type ActivePatientMembership } from './core/membershipRules';
import type { BillingLineItem } from './core/types';

export interface MembershipBenefitState {
  membership: ActivePatientMembership | null;
  applied: boolean;
  membershipDiscount: number;
  pointsRedeemed: number;
  pointsEarned: number;
}

interface Props {
  patientId: string;
  clinicId: string;
  items: BillingLineItem[];
  setItems: (items: BillingLineItem[]) => void;
  invoiceTotalAfter: number;
  value: MembershipBenefitState;
  onChange: (v: MembershipBenefitState) => void;
}

/**
 * Auto-detects active patient membership and offers Apply / Redeem points actions.
 * Mutates items in-place via setItems when applied (sets per-line discount_percent).
 */
export const InlineMembershipBenefit: React.FC<Props> = ({
  patientId, clinicId, items, setItems, invoiceTotalAfter, value, onChange,
}) => {
  const { data: membership } = useActivePatientMembership(patientId, clinicId);
  const [pointsInput, setPointsInput] = useState<number>(0);

  useEffect(() => {
    onChange({ ...value, membership: membership || null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [membership?.id]);

  const maxRedeemablePoints = useMemo(() => {
    if (!membership) return 0;
    const rupeeMax = Math.max(invoiceTotalAfter, 0);
    const byBalance = membership.points_balance;
    const byBill = membership.program.point_value > 0 ? Math.floor(rupeeMax / membership.program.point_value) : 0;
    return Math.max(0, Math.min(byBalance, byBill));
  }, [membership, invoiceTotalAfter]);

  if (!membership) return null;

  const apply = () => {
    const res = applyMembershipToItems(items, membership);
    setItems(res.items);
    const earned = computePointsEarned(res.items, membership);
    onChange({
      ...value,
      membership,
      applied: true,
      membershipDiscount: res.membershipDiscount,
      pointsEarned: earned,
    });
  };

  const clear = () => {
    onChange({ ...value, applied: false, membershipDiscount: 0, pointsEarned: 0, pointsRedeemed: 0 });
    setPointsInput(0);
  };

  const setRedeem = (n: number) => {
    const capped = Math.max(0, Math.min(maxRedeemablePoints, Math.floor(n)));
    setPointsInput(capped);
    onChange({ ...value, pointsRedeemed: capped });
  };

  return (
    <div className="rounded-md border border-border bg-muted/40 p-3 space-y-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm">
          <Crown className="h-4 w-4 text-scoring-good" />
          <span className="font-medium">{membership.program.program_name} Membership</span>
          <span className="text-xs text-muted-foreground">• {membership.points_balance} pts</span>
        </div>
        {value.applied ? (
          <Button variant="ghost" size="sm" onClick={clear} className="h-7 text-xs">
            <X className="h-3.5 w-3.5 mr-1" /> Remove
          </Button>
        ) : (
          <Button variant="outline" size="sm" onClick={apply} className="h-7 text-xs">
            Apply Benefits
          </Button>
        )}
      </div>

      {value.applied && (
        <div className="text-xs text-muted-foreground space-y-1">
          {value.membershipDiscount > 0 && (
            <p>Discount applied: <span className="text-scoring-good font-medium">−₹{value.membershipDiscount.toFixed(2)}</span></p>
          )}
          {value.pointsEarned > 0 && (
            <p>Points to earn: <span className="text-foreground font-medium">+{value.pointsEarned}</span></p>
          )}
          {maxRedeemablePoints > 0 && (
            <div className="flex items-center gap-2 pt-1">
              <Label className="text-xs">Redeem points</Label>
              <Input
                type="number" min={0} max={maxRedeemablePoints}
                value={pointsInput}
                onChange={(e) => setRedeem(Number(e.target.value))}
                className="h-7 w-24 text-xs"
              />
              <span className="text-[10px]">= ₹{(pointsInput * membership.program.point_value).toFixed(2)}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
