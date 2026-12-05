import React from 'react';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export type TipMode = 'proportional' | 'percentage' | 'custom';

interface Provider {
  id: string;
  name: string;
  serviceAmount: number;
}

interface TipDistributionPanelProps {
  providers: Provider[];
  tipMode: TipMode;
  tipPercentage: number;
  customTips: Record<string, number>;
  totalTipAmount: number;
  onTipModeChange: (mode: TipMode) => void;
  onTipPercentageChange: (percent: number) => void;
  onCustomTipChange: (providerId: string, amount: number) => void;
  onTotalTipChange: (amount: number) => void;
}

const PERCENTAGE_OPTIONS = [10, 15, 20];

export const TipDistributionPanel: React.FC<TipDistributionPanelProps> = ({
  providers,
  tipMode,
  tipPercentage,
  customTips,
  totalTipAmount,
  onTipModeChange,
  onTipPercentageChange,
  onCustomTipChange,
  onTotalTipChange,
}) => {
  const totalServiceAmount = providers.reduce((sum, p) => sum + p.serviceAmount, 0);

  const calculateProviderTip = (provider: Provider): number => {
    if (tipMode === 'custom') {
      return customTips[provider.id] || 0;
    }
    
    if (tipMode === 'percentage') {
      return (provider.serviceAmount * tipPercentage) / 100;
    }
    
    // Proportional: distribute total tip by service amount ratio
    if (totalServiceAmount === 0) return 0;
    return (provider.serviceAmount / totalServiceAmount) * totalTipAmount;
  };

  const calculatedTotalTip = providers.reduce((sum, p) => sum + calculateProviderTip(p), 0);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Label className="text-sm font-medium">Tips Distribution</Label>
        <div className="flex gap-1">
          <Button
            type="button"
            variant={tipMode === 'proportional' ? 'default' : 'outline'}
            size="sm"
            onClick={() => onTipModeChange('proportional')}
            className="text-xs h-7"
          >
            By Service
          </Button>
          <Button
            type="button"
            variant={tipMode === 'percentage' ? 'default' : 'outline'}
            size="sm"
            onClick={() => onTipModeChange('percentage')}
            className="text-xs h-7"
          >
            Percentage
          </Button>
          <Button
            type="button"
            variant={tipMode === 'custom' ? 'default' : 'outline'}
            size="sm"
            onClick={() => onTipModeChange('custom')}
            className="text-xs h-7"
          >
            Custom
          </Button>
        </div>
      </div>

      {/* Percentage selector */}
      {tipMode === 'percentage' && (
        <div className="flex gap-2">
          {PERCENTAGE_OPTIONS.map((pct) => (
            <Button
              key={pct}
              type="button"
              variant={tipPercentage === pct ? 'default' : 'outline'}
              size="sm"
              onClick={() => onTipPercentageChange(pct)}
              className="flex-1"
            >
              {pct}%
            </Button>
          ))}
        </div>
      )}

      {/* Total tip input for proportional mode */}
      {tipMode === 'proportional' && (
        <div className="flex items-center gap-2">
          <Label className="text-sm text-muted-foreground whitespace-nowrap">Total Tip:</Label>
          <div className="relative flex-1">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">₹</span>
            <Input
              type="number"
              value={totalTipAmount || ''}
              onChange={(e) => onTotalTipChange(parseFloat(e.target.value) || 0)}
              className="pl-7"
              placeholder="0"
              min={0}
            />
          </div>
        </div>
      )}

      {/* Provider breakdown */}
      {providers.length > 0 && (
        <div className="space-y-2 pt-2 border-t">
          {providers.map((provider) => {
            const tipAmount = calculateProviderTip(provider);
            return (
              <div key={provider.id} className="flex items-center justify-between gap-2">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{provider.name}</p>
                  <p className="text-xs text-muted-foreground">
                    Services: ₹{provider.serviceAmount.toLocaleString()}
                  </p>
                </div>
                {tipMode === 'custom' ? (
                  <div className="relative w-24">
                    <span className="absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">₹</span>
                    <Input
                      type="number"
                      value={customTips[provider.id] || ''}
                      onChange={(e) => onCustomTipChange(provider.id, parseFloat(e.target.value) || 0)}
                      className="pl-6 h-8 text-sm"
                      placeholder="0"
                      min={0}
                    />
                  </div>
                ) : (
                  <span className={cn(
                    "text-sm font-medium",
                    tipAmount > 0 ? "text-green-600" : "text-muted-foreground"
                  )}>
                    ₹{tipAmount.toFixed(0)}
                  </span>
                )}
              </div>
            );
          })}
          
          {/* Total */}
          <div className="flex items-center justify-between pt-2 border-t">
            <span className="text-sm font-medium">Total Tip</span>
            <span className="text-sm font-bold text-green-600">
              ₹{calculatedTotalTip.toFixed(0)}
            </span>
          </div>
        </div>
      )}

      {providers.length === 0 && (
        <p className="text-sm text-muted-foreground text-center py-2">
          No providers found in selected invoices
        </p>
      )}
    </div>
  );
};
