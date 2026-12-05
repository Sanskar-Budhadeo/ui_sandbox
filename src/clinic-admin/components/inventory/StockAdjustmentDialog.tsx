import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useClinic } from '@/hooks/useClinic';
import { useAuth } from '@/contexts/AuthContext';
import { useBranchFilter } from '@/clinic-admin/hooks/useBranchFilter';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { ArrowUp, ArrowDown, Loader2 } from 'lucide-react';
import { insertStockTransactionSafe } from '@/components/inventory/core/insertStockTransactionSafe';

interface StockAdjustmentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  inventoryItem?: {
    id: string;
    item_name: string;
    current_stock: number;
    unit_of_measure: string;
  };
  onSuccess?: () => void;
}

interface AdjustmentReason {
  id: string;
  reason_code: string;
  reason_name: string;
  adjustment_type: 'increase' | 'decrease';
}

export function StockAdjustmentDialog({
  open,
  onOpenChange,
  inventoryItem,
  onSuccess
}: StockAdjustmentDialogProps) {
  const { clinic } = useClinic();
  const { user } = useAuth();
  const { selectedBranchId } = useBranchFilter();
  
  const [reasons, setReasons] = useState<AdjustmentReason[]>([]);
  const [selectedReasonId, setSelectedReasonId] = useState<string>('');
  const [quantity, setQuantity] = useState<string>('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [loadingReasons, setLoadingReasons] = useState(true);

  const selectedReason = reasons.find(r => r.id === selectedReasonId);
  const adjustmentType = selectedReason?.adjustment_type || 'decrease';
  const quantityNum = parseFloat(quantity) || 0;
  const newStock = adjustmentType === 'increase' 
    ? (inventoryItem?.current_stock || 0) + quantityNum
    : (inventoryItem?.current_stock || 0) - quantityNum;

  useEffect(() => {
    if (open) {
      fetchReasons();
      resetForm();
    }
  }, [open, clinic?.id]);

  const resetForm = () => {
    setSelectedReasonId('');
    setQuantity('');
    setNotes('');
  };

  const fetchReasons = async () => {
    setLoadingReasons(true);
    try {
      const { data, error } = await supabase
        .from('stock_adjustment_reasons')
        .select('*')
        .or(`clinic_id.is.null,clinic_id.eq.${clinic?.id}`)
        .eq('is_active', true)
        .order('display_order');

      if (error) throw error;
      setReasons((data || []) as AdjustmentReason[]);
    } catch (error) {
      console.error('Error fetching adjustment reasons:', error);
      toast.error('Failed to load adjustment reasons');
    } finally {
      setLoadingReasons(false);
    }
  };

  const handleSubmit = async () => {
    if (!inventoryItem || !selectedReasonId || quantityNum <= 0 || !clinic?.id) {
      toast.error('Please fill all required fields');
      return;
    }

    if (adjustmentType === 'decrease' && quantityNum > (inventoryItem.current_stock || 0)) {
      toast.error('Cannot adjust more than current stock');
      return;
    }

    setSaving(true);
    try {
      // Create stock transaction (trigger applies delta; wrapper verifies it)
      const transactionQuantity = adjustmentType === 'increase' ? quantityNum : -quantityNum;

      const result = await insertStockTransactionSafe({
        clinicId: clinic.id,
        branchId: selectedBranchId || null,
        inventoryItemId: inventoryItem.id,
        transactionType: 'adjustment',
        quantity: transactionQuantity,
        adjustmentReasonId: selectedReasonId,
        adjustmentNotes: notes || null,
        performedBy: user?.id ?? null,
      });

      if (!result.ok && result.error) throw new Error(result.error);

      toast.success(`Stock ${adjustmentType === 'increase' ? 'increased' : 'decreased'} successfully`);
      onOpenChange(false);
      onSuccess?.();
    } catch (error: any) {
      console.error('Error adjusting stock:', error);
      toast.error(error.message || 'Failed to adjust stock');
    } finally {
      setSaving(false);
    }
  };

  const increaseReasons = reasons.filter(r => r.adjustment_type === 'increase');
  const decreaseReasons = reasons.filter(r => r.adjustment_type === 'decrease');

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Stock Adjustment</DialogTitle>
        </DialogHeader>

        {inventoryItem && (
          <div className="space-y-4">
            {/* Item Info */}
            <div className="p-3 bg-muted/50 rounded-lg">
              <p className="font-medium">{inventoryItem.item_name}</p>
              <p className="text-sm text-muted-foreground">
                Current Stock: <span className="font-semibold text-foreground">{inventoryItem.current_stock || 0}</span> {inventoryItem.unit_of_measure}
              </p>
            </div>

            {/* Reason Selection */}
            <div className="space-y-2">
              <Label>Adjustment Reason *</Label>
              {loadingReasons ? (
                <div className="flex items-center gap-2 text-muted-foreground text-sm">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Loading reasons...
                </div>
              ) : (
                <Select value={selectedReasonId} onValueChange={setSelectedReasonId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select reason" />
                  </SelectTrigger>
                  <SelectContent>
                    {decreaseReasons.length > 0 && (
                      <>
                        <div className="px-2 py-1.5 text-xs font-medium text-muted-foreground flex items-center gap-1">
                          <ArrowDown className="h-3 w-3 text-red-500" />
                          Decrease Stock
                        </div>
                        {decreaseReasons.map(reason => (
                          <SelectItem key={reason.id} value={reason.id}>
                            {reason.reason_name}
                          </SelectItem>
                        ))}
                      </>
                    )}
                    {increaseReasons.length > 0 && (
                      <>
                        <div className="px-2 py-1.5 text-xs font-medium text-muted-foreground flex items-center gap-1 mt-2">
                          <ArrowUp className="h-3 w-3 text-green-500" />
                          Increase Stock
                        </div>
                        {increaseReasons.map(reason => (
                          <SelectItem key={reason.id} value={reason.id}>
                            {reason.reason_name}
                          </SelectItem>
                        ))}
                      </>
                    )}
                  </SelectContent>
                </Select>
              )}
            </div>

            {/* Quantity */}
            <div className="space-y-2">
              <Label>Quantity *</Label>
              <div className="flex items-center gap-2">
                {selectedReason && (
                  <Badge variant={adjustmentType === 'increase' ? 'default' : 'destructive'} className="shrink-0">
                    {adjustmentType === 'increase' ? <ArrowUp className="h-3 w-3 mr-1" /> : <ArrowDown className="h-3 w-3 mr-1" />}
                    {adjustmentType === 'increase' ? 'Add' : 'Remove'}
                  </Badge>
                )}
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  placeholder="0"
                />
                <span className="text-sm text-muted-foreground shrink-0">
                  {inventoryItem.unit_of_measure}
                </span>
              </div>
            </div>

            {/* New Stock Preview */}
            {quantityNum > 0 && selectedReason && (
              <div className="p-3 bg-muted/30 rounded-lg border">
                <p className="text-sm text-muted-foreground">New Stock Level:</p>
                <p className={`text-lg font-bold ${newStock < 0 ? 'text-red-500' : 'text-green-600'}`}>
                  {newStock} {inventoryItem.unit_of_measure}
                </p>
              </div>
            )}

            {/* Notes */}
            <div className="space-y-2">
              <Label>Notes (Optional)</Label>
              <Textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Add any additional notes for the audit trail..."
                rows={2}
              />
            </div>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button 
            onClick={handleSubmit} 
            disabled={saving || !selectedReasonId || quantityNum <= 0}
          >
            {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            Confirm Adjustment
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
