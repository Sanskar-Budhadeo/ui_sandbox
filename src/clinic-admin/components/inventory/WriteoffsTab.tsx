import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useClinic } from '@/hooks/useClinic';
import { useAuth } from '@/contexts/AuthContext';
import { useBranchFilter } from '@/clinic-admin/hooks/useBranchFilter';
import { useLookupValues, getLookupLabel, getLookupMeta, LookupValue } from '@/hooks/useLookupValues';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { Trash2, AlertTriangle, Package, Loader2, FileDown, DollarSign } from 'lucide-react';

interface Writeoff {
  id: string;
  inventory_item_id: string;
  batch_id: string | null;
  writeoff_date: string;
  quantity: number;
  unit_cost: number;
  total_value: number;
  writeoff_type: 'damaged' | 'expired' | 'quality_issue' | 'shrinkage' | 'other';
  reason: string;
  created_at: string;
  inventory_items?: { item_name: string } | null;
  stock_batches?: { batch_number: string } | null;
}

interface WriteoffFormData {
  inventory_item_id: string;
  batch_id: string;
  quantity: string;
  writeoff_type: string;
  reason: string;
}

interface WriteoffsTabProps {
  items: any[];
  batches: any[];
  onRefresh: () => void;
}

// WRITEOFF_TYPES now fetched from DB via useLookupValues('writeoff_type')

export function WriteoffsTab({ items, batches, onRefresh }: WriteoffsTabProps) {
  const { clinic } = useClinic();
  const { user } = useAuth();
  const { selectedBranchId } = useBranchFilter();
  const { data: writeoffTypes = [] } = useLookupValues('writeoff_type');
  
  const [writeoffs, setWriteoffs] = useState<Writeoff[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState<WriteoffFormData>({
    inventory_item_id: '',
    batch_id: '',
    quantity: '',
    writeoff_type: 'damaged',
    reason: ''
  });

  const [summary, setSummary] = useState({
    totalWriteoffs: 0,
    totalValue: 0,
    byType: {} as Record<string, { count: number; value: number }>
  });

  useEffect(() => {
    if (clinic?.id) {
      fetchWriteoffs();
    }
  }, [clinic?.id, selectedBranchId]);

  const fetchWriteoffs = async () => {
    if (!clinic?.id) return;
    setLoading(true);
    try {
      let query = supabase
        .from('inventory_writeoffs')
        .select(`
          *,
          inventory_items(item_name),
          stock_batches(batch_number)
        `)
        .eq('clinic_id', clinic.id)
        .order('created_at', { ascending: false });

      if (selectedBranchId) {
        query = query.eq('branch_id', selectedBranchId);
      }

      const { data, error } = await query;
      if (error) throw error;

      const writeoffsData = (data || []) as unknown as Writeoff[];
      setWriteoffs(writeoffsData);

      // Calculate summary
      const byType: Record<string, { count: number; value: number }> = {};
      let totalValue = 0;
      
      writeoffsData.forEach(w => {
        const value = w.total_value || 0;
        totalValue += value;
        
        if (!byType[w.writeoff_type]) {
          byType[w.writeoff_type] = { count: 0, value: 0 };
        }
        byType[w.writeoff_type].count++;
        byType[w.writeoff_type].value += value;
      });

      setSummary({
        totalWriteoffs: writeoffsData.length,
        totalValue,
        byType
      });
    } catch (error) {
      console.error('Error fetching writeoffs:', error);
      toast.error('Failed to load writeoffs');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitWriteoff = async () => {
    if (!clinic?.id || !formData.inventory_item_id || !formData.quantity || parseFloat(formData.quantity) <= 0) {
      toast.error('Please fill all required fields');
      return;
    }

    const selectedItem = items.find(i => i.id === formData.inventory_item_id);
    const selectedBatch = batches.find(b => b.id === formData.batch_id);
    const quantity = parseFloat(formData.quantity);

    // Validate quantity against available stock
    if (selectedBatch) {
      if (quantity > selectedBatch.quantity_available) {
        toast.error('Quantity exceeds batch available stock');
        return;
      }
    } else if (selectedItem && quantity > (selectedItem.current_stock || 0)) {
      toast.error('Quantity exceeds current stock');
      return;
    }

    setSaving(true);
    try {
      const unitCost = selectedBatch?.purchase_price || selectedItem?.purchase_price || 0;
      const totalValue = quantity * unitCost;

      // 1. Create stock transaction (decrease)
      const { data: txnData, error: txnError } = await supabase
        .from('stock_transactions')
        .insert({
          clinic_id: clinic.id,
          branch_id: selectedBranchId || null,
          inventory_item_id: formData.inventory_item_id,
          batch_id: formData.batch_id || null,
          transaction_type: formData.writeoff_type === 'expired' ? 'expired' : 'damaged',
          transaction_date: new Date().toISOString().split('T')[0],
          quantity: -quantity,
          unit_price: unitCost,
          total_amount: totalValue,
          adjustment_notes: formData.reason || null,
          performed_by: user?.id
        })
        .select('id')
        .single();

      if (txnError) throw txnError;

      // 2. Create writeoff record
      const { error: writeoffError } = await supabase
        .from('inventory_writeoffs')
        .insert({
          clinic_id: clinic.id,
          branch_id: selectedBranchId || null,
          inventory_item_id: formData.inventory_item_id,
          batch_id: formData.batch_id || null,
          writeoff_date: new Date().toISOString().split('T')[0],
          quantity,
          unit_cost: unitCost,
          total_value: totalValue,
          writeoff_type: formData.writeoff_type as any,
          reason: formData.reason || null,
          stock_transaction_id: txnData.id,
          created_by: user?.id
        });

      if (writeoffError) throw writeoffError;

      toast.success('Writeoff recorded successfully');
      setShowAddDialog(false);
      setFormData({
        inventory_item_id: '',
        batch_id: '',
        quantity: '',
        writeoff_type: 'damaged',
        reason: ''
      });
      fetchWriteoffs();
      onRefresh();
    } catch (error: any) {
      console.error('Error recording writeoff:', error);
      toast.error(error.message || 'Failed to record writeoff');
    } finally {
      setSaving(false);
    }
  };

  const getTypeConfig = (type: string) => {
    const found = writeoffTypes.find(t => t.value_code === type);
    const lastType = writeoffTypes[writeoffTypes.length - 1];
    return found ? { value: found.value_code, label: found.value_label, color: found.metadata?.color || 'bg-gray-100 text-gray-700' } : (lastType ? { value: lastType.value_code, label: lastType.value_label, color: lastType.metadata?.color || 'bg-gray-100 text-gray-700' } : { value: type, label: type, color: 'bg-gray-100 text-gray-700' });
  };

  const filteredBatches = batches.filter(b => b.inventory_item_id === formData.inventory_item_id && b.quantity_available > 0);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[200px]">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <Trash2 className="h-5 w-5 text-muted-foreground" />
              <div>
                <p className="text-2xl font-bold">{summary.totalWriteoffs}</p>
                <p className="text-sm text-muted-foreground">Total Writeoffs</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <DollarSign className="h-5 w-5 text-red-500" />
              <div>
                <p className="text-2xl font-bold text-red-600">₹{summary.totalValue.toFixed(2)}</p>
                <p className="text-sm text-muted-foreground">Total Value Lost</p>
              </div>
            </div>
          </CardContent>
        </Card>
        {summary.byType['damaged'] && (
          <Card>
            <CardContent className="pt-4">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-red-500" />
                <div>
                  <p className="text-2xl font-bold">{summary.byType['damaged'].count}</p>
                  <p className="text-sm text-muted-foreground">Damaged Items</p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
        {summary.byType['expired'] && (
          <Card>
            <CardContent className="pt-4">
              <div className="flex items-center gap-2">
                <Package className="h-5 w-5 text-amber-500" />
                <div>
                  <p className="text-2xl font-bold">{summary.byType['expired'].count}</p>
                  <p className="text-sm text-muted-foreground">Expired Items</p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Actions */}
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-medium">Writeoff History</h3>
        <Button onClick={() => setShowAddDialog(true)}>
          <Trash2 className="h-4 w-4 mr-2" />
          Record Writeoff
        </Button>
      </div>

      {/* Writeoffs Table */}
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Date</TableHead>
            <TableHead>Item</TableHead>
            <TableHead>Batch</TableHead>
            <TableHead>Type</TableHead>
            <TableHead className="text-right">Qty</TableHead>
            <TableHead className="text-right">Value</TableHead>
            <TableHead>Reason</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {writeoffs.length === 0 ? (
            <TableRow>
              <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                No writeoffs recorded yet
              </TableCell>
            </TableRow>
          ) : (
            writeoffs.map(writeoff => {
              const typeConfig = getTypeConfig(writeoff.writeoff_type);
              return (
                <TableRow key={writeoff.id}>
                  <TableCell>{format(new Date(writeoff.writeoff_date), 'MMM d, yyyy')}</TableCell>
                  <TableCell className="font-medium">{writeoff.inventory_items?.item_name || '-'}</TableCell>
                  <TableCell>{writeoff.stock_batches?.batch_number || '-'}</TableCell>
                  <TableCell>
                    <Badge className={typeConfig.color}>{typeConfig.label}</Badge>
                  </TableCell>
                  <TableCell className="text-right">{writeoff.quantity}</TableCell>
                  <TableCell className="text-right text-red-600">₹{writeoff.total_value?.toFixed(2) || '0.00'}</TableCell>
                  <TableCell className="max-w-[200px] truncate">{writeoff.reason || '-'}</TableCell>
                </TableRow>
              );
            })
          )}
        </TableBody>
      </Table>

      {/* Add Writeoff Dialog */}
      <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Record Writeoff</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Item *</Label>
              <Select
                value={formData.inventory_item_id}
                onValueChange={(v) => setFormData({ ...formData, inventory_item_id: v, batch_id: '' })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select item" />
                </SelectTrigger>
                <SelectContent>
                  {items.filter(i => (i.current_stock || 0) > 0).map(item => (
                    <SelectItem key={item.id} value={item.id}>
                      {item.item_name} (Stock: {item.current_stock || 0})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {filteredBatches.length > 0 && (
              <div className="space-y-2">
                <Label>Batch (Optional)</Label>
                <Select
                  value={formData.batch_id}
                  onValueChange={(v) => setFormData({ ...formData, batch_id: v })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select batch" />
                  </SelectTrigger>
                  <SelectContent>
                    {filteredBatches.map(batch => (
                      <SelectItem key={batch.id} value={batch.id}>
                        {batch.batch_number} (Avail: {batch.quantity_available})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="space-y-2">
              <Label>Writeoff Type *</Label>
              <Select
                value={formData.writeoff_type}
                onValueChange={(v) => setFormData({ ...formData, writeoff_type: v })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {writeoffTypes.map(type => (
                    <SelectItem key={type.value_code} value={type.value_code}>
                      {type.value_label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Quantity *</Label>
              <Input
                type="number"
                min="0"
                step="0.01"
                value={formData.quantity}
                onChange={(e) => setFormData({ ...formData, quantity: e.target.value })}
                placeholder="Enter quantity"
              />
            </div>

            <div className="space-y-2">
              <Label>Reason</Label>
              <Textarea
                value={formData.reason}
                onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
                placeholder="Describe the reason for writeoff..."
                rows={2}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleSubmitWriteoff} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Record Writeoff
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
