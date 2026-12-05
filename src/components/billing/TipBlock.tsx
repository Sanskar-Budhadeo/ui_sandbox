/**
 * TipBlock — captures tip on an invoice with quick-suggestion %
 * chips, fixed amount, and optional per-staff distribution.
 */
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Sparkles, Users, X } from 'lucide-react';
import { useInvoiceSettings } from '@/hooks/useInvoiceSettings';
import { useClinic } from '@/hooks/useClinic';

export interface TipDistributionItem {
  staff_id: string;
  amount: number;
}

interface StaffOption {
  id: string;
  name: string;
}

interface TipBlockProps {
  subtotal: number;
  tipAmount: number;
  tipDistribution: TipDistributionItem[];
  staffOptions?: StaffOption[];
  onTipAmountChange: (amount: number) => void;
  onTipDistributionChange: (rows: TipDistributionItem[]) => void;
}

export const TipBlock: React.FC<TipBlockProps> = ({
  subtotal, tipAmount, tipDistribution, staffOptions = [],
  onTipAmountChange, onTipDistributionChange,
}) => {
  const { clinic } = useClinic();
  const { data: settings } = useInvoiceSettings(clinic?.id);
  const suggestions: number[] = (settings?.default_tip_suggestions as number[]) || [5, 10, 15];

  const [splitOpen, setSplitOpen] = useState(false);
  const [draftRows, setDraftRows] = useState<TipDistributionItem[]>(tipDistribution);

  useEffect(() => { setDraftRows(tipDistribution); }, [tipDistribution]);

  const applyPercent = (pct: number) => {
    const amt = +(subtotal * pct / 100).toFixed(2);
    onTipAmountChange(amt);
  };

  const distributedTotal = draftRows.reduce((s, r) => s + (Number(r.amount) || 0), 0);

  const saveSplit = () => {
    onTipDistributionChange(draftRows.filter(r => r.staff_id && r.amount > 0));
    setSplitOpen(false);
  };

  return (
    <>
      <div className="space-y-2 border-t pt-3">
        <div className="flex items-center justify-between">
          <Label className="text-sm font-medium flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-amber-500" />
            Tip
          </Label>
          {tipAmount > 0 && (
            <button
              type="button"
              onClick={() => { onTipAmountChange(0); onTipDistributionChange([]); }}
              className="text-xs text-muted-foreground hover:text-destructive flex items-center gap-1"
            >
              <X className="h-3 w-3" /> Clear
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {suggestions.map(p => (
            <Button
              key={p}
              size="sm"
              variant="outline"
              className="h-8 text-xs"
              onClick={() => applyPercent(p)}
            >
              {p}%
            </Button>
          ))}
          <div className="relative w-28">
            <span className="absolute left-2 top-1.5 text-muted-foreground text-xs">₹</span>
            <Input
              type="number"
              className="h-8 pl-5 text-right text-sm"
              placeholder="0"
              value={tipAmount || ''}
              onChange={(e) => onTipAmountChange(parseFloat(e.target.value) || 0)}
            />
          </div>
          {staffOptions.length > 0 && tipAmount > 0 && (
            <Button
              size="sm"
              variant="ghost"
              className="h-8 text-xs"
              onClick={() => setSplitOpen(true)}
            >
              <Users className="h-3.5 w-3.5 mr-1" />
              {tipDistribution.length > 0 ? `Split (${tipDistribution.length})` : 'Split'}
            </Button>
          )}
        </div>

        {tipDistribution.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {tipDistribution.map((row, idx) => {
              const staff = staffOptions.find(s => s.id === row.staff_id);
              return (
                <Badge key={idx} variant="secondary" className="text-[11px]">
                  {staff?.name || 'Staff'}: ₹{row.amount.toFixed(2)}
                </Badge>
              );
            })}
          </div>
        )}
      </div>

      <Dialog open={splitOpen} onOpenChange={setSplitOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Split Tip Across Staff</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-xs text-muted-foreground">
              Total tip: <strong>₹{tipAmount.toFixed(2)}</strong> · Distributed:{' '}
              <strong className={distributedTotal > tipAmount ? 'text-destructive' : ''}>
                ₹{distributedTotal.toFixed(2)}
              </strong>
            </p>
            {draftRows.map((row, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <Select
                  value={row.staff_id}
                  onValueChange={(v) => {
                    const next = [...draftRows];
                    next[idx] = { ...next[idx], staff_id: v };
                    setDraftRows(next);
                  }}
                >
                  <SelectTrigger className="flex-1 h-9"><SelectValue placeholder="Select staff" /></SelectTrigger>
                  <SelectContent>
                    {staffOptions.map(s => (
                      <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Input
                  type="number"
                  className="w-24 h-9 text-right"
                  value={row.amount || ''}
                  onChange={(e) => {
                    const next = [...draftRows];
                    next[idx] = { ...next[idx], amount: parseFloat(e.target.value) || 0 };
                    setDraftRows(next);
                  }}
                />
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-9 w-9"
                  onClick={() => setDraftRows(draftRows.filter((_, i) => i !== idx))}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            ))}
            <Button
              size="sm"
              variant="outline"
              onClick={() => setDraftRows([...draftRows, { staff_id: '', amount: 0 }])}
            >
              + Add staff
            </Button>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setSplitOpen(false)}>Cancel</Button>
              <Button onClick={saveSplit}>Save Split</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};
