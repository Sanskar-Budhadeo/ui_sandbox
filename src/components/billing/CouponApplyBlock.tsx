/**
 * CouponApplyBlock — input + Apply button for clinic coupon codes.
 * Validates against the `coupons` table via `validate_and_apply_coupon` RPC.
 */
import React, { useState } from 'react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Loader2, Tag, X } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface CouponApplyBlockProps {
  clinicId: string;
  subtotal: number;
  appliedCode?: string | null;
  appliedAmount?: number;
  onApply: (couponId: string, code: string, discountAmount: number) => void;
  onClear: () => void;
  className?: string;
}

export const CouponApplyBlock: React.FC<CouponApplyBlockProps> = ({
  clinicId,
  subtotal,
  appliedCode,
  appliedAmount = 0,
  onApply,
  onClear,
  className = '',
}) => {
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);

  const handleApply = async () => {
    if (!code.trim()) return;
    setLoading(true);
    try {
      const { data, error } = await supabase.rpc('validate_and_apply_coupon', {
        _code: code.trim(),
        _clinic_id: clinicId,
        _subtotal: subtotal,
      });
      if (error) throw error;
      const result = data as any;
      if (!result?.valid) {
        toast.error(result?.error || 'Invalid coupon');
        return;
      }
      onApply(result.coupon_id, result.code, Number(result.discount_amount));
      toast.success(`Coupon applied: −₹${Number(result.discount_amount).toFixed(2)}`);
      setCode('');
    } catch (err: any) {
      toast.error(err.message || 'Failed to apply coupon');
    } finally {
      setLoading(false);
    }
  };

  if (appliedCode) {
    return (
      <div className={`flex items-center justify-between gap-2 p-2 rounded-md bg-scoring-excellent/10 border border-scoring-excellent/30 ${className}`}>
        <div className="flex items-center gap-2 text-xs">
          <Tag className="h-3.5 w-3.5 text-scoring-excellent" />
          <Badge variant="outline" className="border-scoring-excellent/40 text-scoring-excellent">
            {appliedCode}
          </Badge>
          <span className="text-muted-foreground">−₹{appliedAmount.toFixed(2)}</span>
        </div>
        <Button size="sm" variant="ghost" className="h-6 w-6 p-0" onClick={onClear}>
          <X className="h-3.5 w-3.5" />
        </Button>
      </div>
    );
  }

  return (
    <div className={`flex gap-2 ${className}`}>
      <div className="relative flex-1">
        <Tag className="absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
        <Input
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="Coupon code"
          className="h-8 pl-7 text-xs uppercase"
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleApply(); } }}
          disabled={loading || subtotal <= 0}
        />
      </div>
      <Button
        size="sm"
        variant="outline"
        className="h-8"
        onClick={handleApply}
        disabled={loading || !code.trim() || subtotal <= 0}
      >
        {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Apply'}
      </Button>
    </div>
  );
};
