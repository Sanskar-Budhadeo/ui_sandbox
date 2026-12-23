import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { useBranchFilter } from '../hooks/useBranchFilter';
import { useClinicAdminHeaderActions } from '../hooks/useClinicAdminHeaderActions';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Checkbox } from '@/components/ui/checkbox';
import { AlertTriangle, Package, ShoppingCart, CheckCircle, XCircle, Calendar, TrendingDown } from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

interface StockoutPrediction {
  id: string;
  inventory_item_id: string;
  clinic_id: string;
  branch_id: string | null;
  predicted_stockout_date: string;
  current_stock: number;
  daily_usage_rate: number;
  days_until_stockout: number;
  recommended_order_qty: number;
  recommended_order_date: string;
  urgency_level: string;
  is_acknowledged: boolean;
  acknowledged_by: string | null;
  acknowledged_at: string | null;
  created_at: string;
  updated_at: string;
  inventory_item?: {
    item_name: string;
    unit_of_measure: string | null;
  } | null;
}

const StockoutAlerts = () => {
  const { clinicId } = useClinicAdminAuth();
  const { selectedBranchId } = useBranchFilter();
  const [predictions, setPredictions] = useState<StockoutPrediction[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [filter, setFilter] = useState<'all' | 'pending' | 'acknowledged'>('pending');

  useEffect(() => {
    if (clinicId) {
      fetchPredictions();
      const interval = setInterval(fetchPredictions, 60_000);
      return () => clearInterval(interval);
    }
  }, [clinicId, selectedBranchId, filter]);

  const fetchPredictions = async () => {
    if (!clinicId) return;
    setLoading(true);

    try {
      // Fetch predictions first
      let predictionsQuery = supabase
        .from('stockout_predictions')
        .select('*')
        .eq('clinic_id', clinicId)
        .order('days_until_stockout', { ascending: true });

      if (selectedBranchId) {
        predictionsQuery = predictionsQuery.eq('branch_id', selectedBranchId);
      }

      if (filter === 'pending') {
        predictionsQuery = predictionsQuery.eq('is_acknowledged', false);
      } else if (filter === 'acknowledged') {
        predictionsQuery = predictionsQuery.eq('is_acknowledged', true);
      }

      const { data: predictionsData, error: predictionsError } = await predictionsQuery;

      if (predictionsError) throw predictionsError;

      // Fetch inventory items for the predictions
      const itemIds = [...new Set((predictionsData || []).map(p => p.inventory_item_id))];
      
      let itemsMap: Record<string, { item_name: string; unit_of_measure: string | null }> = {};
      
      if (itemIds.length > 0) {
        const { data: itemsData } = await supabase
          .from('inventory_items')
          .select('id, item_name, unit_of_measure')
          .in('id', itemIds);
        
        itemsMap = (itemsData || []).reduce((acc, item) => {
          acc[item.id] = { item_name: item.item_name, unit_of_measure: item.unit_of_measure };
          return acc;
        }, {} as typeof itemsMap);
      }

      // Combine data
      const combined = (predictionsData || []).map(p => ({
        ...p,
        inventory_item: itemsMap[p.inventory_item_id] || null
      }));

      setPredictions(combined);
    } catch (error) {
      toast.error('Failed to fetch predictions');
    }
    setLoading(false);
  };

  const handleAcknowledge = async (ids: string[]) => {
    const { error } = await supabase
      .from('stockout_predictions')
      .update({ 
        is_acknowledged: true,
        acknowledged_at: new Date().toISOString()
      })
      .in('id', ids);

    if (error) {
      toast.error('Failed to acknowledge alerts');
    } else {
      toast.success(`${ids.length} alert(s) acknowledged`);
      setSelectedIds([]);
      fetchPredictions();
    }
  };

  const handleDismiss = async (ids: string[]) => {
    const { error } = await supabase
      .from('stockout_predictions')
      .delete()
      .in('id', ids);

    if (error) {
      toast.error('Failed to dismiss alerts');
    } else {
      toast.success(`${ids.length} alert(s) dismissed`);
      setSelectedIds([]);
      fetchPredictions();
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds(prev => 
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === predictions.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(predictions.map(p => p.id));
    }
  };

  const getUrgencyBadge = (urgency: string, days: number) => {
    switch (urgency) {
      case 'critical':
        return <Badge variant="destructive">Critical ({days}d)</Badge>;
      case 'high':
        return <Badge className="bg-amber-100 text-amber-800">Urgent ({days}d)</Badge>;
      case 'medium':
        return <Badge className="bg-yellow-100 text-yellow-800">Warning ({days}d)</Badge>;
      default:
        return <Badge variant="outline">{days} days</Badge>;
    }
  };

  const criticalCount = predictions.filter(p => p.urgency_level === 'critical').length;
  const urgentCount = predictions.filter(p => p.urgency_level === 'high').length;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-stone-500">AI-powered inventory shortage alerts</p>
        <div className="flex items-center gap-1 rounded-lg bg-stone-100 p-0.5">
          <Button
            variant={filter === 'pending' ? 'default' : 'ghost'}
            size="sm"
            className="h-7 px-2.5 text-xs"
            onClick={() => setFilter('pending')}
          >
            Pending
          </Button>
          <Button
            variant={filter === 'acknowledged' ? 'default' : 'ghost'}
            size="sm"
            className="h-7 px-2.5 text-xs"
            onClick={() => setFilter('acknowledged')}
          >
            Acknowledged
          </Button>
          <Button
            variant={filter === 'all' ? 'default' : 'ghost'}
            size="sm"
            className="h-7 px-2.5 text-xs"
            onClick={() => setFilter('all')}
          >
            All
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-stone-200 rounded-xl border border-stone-200 bg-[#FCFCFB] overflow-hidden">
        <div className="px-3.5 py-2 flex items-center justify-between gap-2">
          <div>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-stone-500">Critical (≤3 days)</span>
            <p className="text-lg font-bold text-rose-700 tabular-nums leading-tight">{criticalCount}</p>
          </div>
          <div className="w-7 h-7 rounded-lg bg-rose-50 border border-rose-200/70 text-rose-700 flex items-center justify-center shrink-0">
            <AlertTriangle className="h-3.5 w-3.5" />
          </div>
        </div>
        <div className="px-3.5 py-2 flex items-center justify-between gap-2">
          <div>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-stone-500">Urgent (4–7 days)</span>
            <p className="text-lg font-bold text-amber-700 tabular-nums leading-tight">{urgentCount}</p>
          </div>
          <div className="w-7 h-7 rounded-lg bg-amber-50 border border-amber-200/70 text-amber-700 flex items-center justify-center shrink-0">
            <TrendingDown className="h-3.5 w-3.5" />
          </div>
        </div>
        <div className="px-3.5 py-2 flex items-center justify-between gap-2">
          <div>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-stone-500">Total Alerts</span>
            <p className="text-lg font-bold text-slate-900 tabular-nums leading-tight">{predictions.length}</p>
          </div>
          <div className="w-7 h-7 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
            <Package className="h-3.5 w-3.5" />
          </div>
        </div>
        <div className="px-3.5 py-2 flex items-center justify-between gap-2">
          <div>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-stone-500">Selected</span>
            <p className="text-lg font-bold text-emerald-700 tabular-nums leading-tight">{selectedIds.length}</p>
          </div>
          <div className="w-7 h-7 rounded-lg bg-emerald-50 border border-emerald-200/70 text-emerald-700 flex items-center justify-center shrink-0">
            <CheckCircle className="h-3.5 w-3.5" />
          </div>
        </div>
      </div>

      {selectedIds.length > 0 && (
        <div className="flex items-center gap-2 p-3 bg-muted rounded-lg">
          <span className="text-sm font-medium">{selectedIds.length} selected</span>
          <Button size="sm" onClick={() => handleAcknowledge(selectedIds)}>
            <CheckCircle className="h-4 w-4 mr-1" />
            Acknowledge
          </Button>
          <Button size="sm" variant="outline" onClick={() => handleDismiss(selectedIds)}>
            <XCircle className="h-4 w-4 mr-1" />
            Dismiss
          </Button>
          <Button size="sm" variant="secondary">
            <ShoppingCart className="h-4 w-4 mr-1" />
            Create PO
          </Button>
        </div>
      )}

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
            </div>
          ) : predictions.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Package className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No stockout predictions found.</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12">
                    <Checkbox
                      checked={selectedIds.length === predictions.length}
                      onCheckedChange={toggleSelectAll}
                    />
                  </TableHead>
                  <TableHead>Item</TableHead>
                  <TableHead className="text-right">Current Stock</TableHead>
                  <TableHead className="text-right">Daily Usage</TableHead>
                  <TableHead>Stockout Date</TableHead>
                  <TableHead>Urgency</TableHead>
                    <TableHead className="text-right">Order Qty</TableHead>
                    <TableHead>Order By</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {predictions.map((prediction) => (
                  <TableRow 
                    key={prediction.id}
                    className={cn(
                      prediction.urgency_level === 'critical' && "bg-red-50",
                      prediction.urgency_level === 'high' && "bg-amber-50"
                    )}
                  >
                    <TableCell>
                      <Checkbox
                        checked={selectedIds.includes(prediction.id)}
                        onCheckedChange={() => toggleSelect(prediction.id)}
                      />
                    </TableCell>
                    <TableCell>
                      <p className="font-medium">{prediction.inventory_item?.item_name || 'Unknown Item'}</p>
                    </TableCell>
                    <TableCell className="text-right">
                      {prediction.current_stock} {prediction.inventory_item?.unit_of_measure || 'units'}
                    </TableCell>
                    <TableCell className="text-right">
                      {prediction.daily_usage_rate?.toFixed(1) || '0'}/day
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <Calendar className="h-3 w-3 text-muted-foreground" />
                        {format(new Date(prediction.predicted_stockout_date), 'dd MMM')}
                      </div>
                    </TableCell>
                    <TableCell>
                      {getUrgencyBadge(prediction.urgency_level, prediction.days_until_stockout)}
                    </TableCell>
                    <TableCell className="text-right">
                      {prediction.recommended_order_qty} {prediction.inventory_item?.unit_of_measure || 'units'}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <Calendar className="h-3 w-3 text-muted-foreground" />
                        {format(new Date(prediction.recommended_order_date), 'dd MMM')}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default StockoutAlerts;
