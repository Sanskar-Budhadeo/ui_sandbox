import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { RefreshCw, TrendingDown } from 'lucide-react';

interface Vendor {
  id: string;
  vendor_name: string;
}

interface InventoryItem {
  id: string;
  item_name: string;
  current_stock: number;
  reorder_level: number | null;
}

interface AutoReplenishmentRule {
  id: string;
  inventory_item_id: string;
  preferred_vendor_id: string | null;
  reorder_point: number;
  reorder_quantity: number;
  is_enabled: boolean;
  last_triggered_at: string | null;
}

interface AutoReplenishmentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clinicId: string;
  item: InventoryItem;
  vendors: Vendor[];
  onSaved: () => void;
}

export const AutoReplenishmentDialog = ({
  open,
  onOpenChange,
  clinicId,
  item,
  vendors,
  onSaved
}: AutoReplenishmentDialogProps) => {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [rule, setRule] = useState<AutoReplenishmentRule | null>(null);
  const [formData, setFormData] = useState({
    is_enabled: false,
    preferred_vendor_id: '',
    reorder_point: item.reorder_level || 10,
    reorder_quantity: 20
  });

  useEffect(() => {
    if (open && item) {
      fetchRule();
    }
  }, [open, item]);

  const fetchRule = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('auto_replenishment_rules')
      .select('*')
      .eq('clinic_id', clinicId)
      .eq('inventory_item_id', item.id)
      .maybeSingle();

    if (!error && data) {
      setRule(data);
      setFormData({
        is_enabled: data.is_enabled,
        preferred_vendor_id: data.preferred_vendor_id || '',
        reorder_point: data.reorder_point,
        reorder_quantity: data.reorder_quantity
      });
    } else {
      setRule(null);
      setFormData({
        is_enabled: false,
        preferred_vendor_id: '',
        reorder_point: item.reorder_level || 10,
        reorder_quantity: 20
      });
    }
    setLoading(false);
  };

  const handleSave = async () => {
    if (formData.is_enabled && !formData.preferred_vendor_id) {
      toast.error('Please select a preferred vendor for auto-replenishment');
      return;
    }

    setSaving(true);

    const ruleData = {
      clinic_id: clinicId,
      inventory_item_id: item.id,
      preferred_vendor_id: formData.preferred_vendor_id || null,
      reorder_point: formData.reorder_point,
      reorder_quantity: formData.reorder_quantity,
      is_enabled: formData.is_enabled
    };

    if (rule) {
      const { error } = await supabase
        .from('auto_replenishment_rules')
        .update(ruleData)
        .eq('id', rule.id);

      if (error) {
        toast.error('Failed to update auto-replenishment rule');
        console.error(error);
      } else {
        toast.success('Auto-replenishment rule updated');
        onSaved();
        onOpenChange(false);
      }
    } else {
      const { error } = await supabase
        .from('auto_replenishment_rules')
        .insert(ruleData);

      if (error) {
        toast.error('Failed to create auto-replenishment rule');
        console.error(error);
      } else {
        toast.success('Auto-replenishment rule created');
        onSaved();
        onOpenChange(false);
      }
    }

    setSaving(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <RefreshCw className="h-5 w-5" />
            Auto-Replenishment Settings
          </DialogTitle>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center justify-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
          </div>
        ) : (
          <div className="space-y-6 py-4">
            <div className="bg-muted/50 rounded-lg p-4">
              <p className="font-medium">{item.item_name}</p>
              <div className="flex items-center gap-4 mt-2 text-sm text-muted-foreground">
                <span>Current Stock: <strong className={item.current_stock <= (item.reorder_level || 10) ? 'text-destructive' : ''}>{item.current_stock}</strong></span>
                {item.reorder_level && (
                  <span className="flex items-center gap-1">
                    <TrendingDown className="h-3 w-3" />
                    Reorder Level: {item.reorder_level}
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Enable Auto-Replenishment</Label>
                <p className="text-xs text-muted-foreground">
                  Automatically create POs when stock is low
                </p>
              </div>
              <Switch
                checked={formData.is_enabled}
                onCheckedChange={(checked) => setFormData({ ...formData, is_enabled: checked })}
              />
            </div>

            {formData.is_enabled && (
              <>
                <div className="space-y-2">
                  <Label>Preferred Vendor *</Label>
                  <Select
                    value={formData.preferred_vendor_id}
                    onValueChange={(v) => setFormData({ ...formData, preferred_vendor_id: v })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select vendor" />
                    </SelectTrigger>
                    <SelectContent>
                      {vendors.map(v => (
                        <SelectItem key={v.id} value={v.id}>{v.vendor_name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    POs will be created for this vendor automatically
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Reorder Point</Label>
                    <Input
                      type="number"
                      min={0}
                      value={formData.reorder_point}
                      onChange={(e) => setFormData({ ...formData, reorder_point: parseFloat(e.target.value) || 0 })}
                    />
                    <p className="text-xs text-muted-foreground">
                      Trigger when stock falls to this level
                    </p>
                  </div>
                  <div className="space-y-2">
                    <Label>Reorder Quantity</Label>
                    <Input
                      type="number"
                      min={1}
                      value={formData.reorder_quantity}
                      onChange={(e) => setFormData({ ...formData, reorder_quantity: parseFloat(e.target.value) || 1 })}
                    />
                    <p className="text-xs text-muted-foreground">
                      Quantity to order
                    </p>
                  </div>
                </div>
              </>
            )}

            {rule?.last_triggered_at && (
              <p className="text-xs text-muted-foreground">
                Last triggered: {new Date(rule.last_triggered_at).toLocaleString()}
              </p>
            )}

            <div className="flex justify-end gap-2 pt-4">
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button onClick={handleSave} disabled={saving}>
                {saving ? 'Saving...' : 'Save Settings'}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};
