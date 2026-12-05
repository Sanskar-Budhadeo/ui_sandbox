import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Download, AlertTriangle, Package } from 'lucide-react';
import { format } from 'date-fns';

interface InventoryStats {
  item_name: string;
  category: string;
  dispensed_qty: number;
  current_stock: number;
  reorder_level: number;
  unit_price: number;
  total_value: number;
  status: 'ok' | 'low' | 'out';
}

interface Props {
  clinicId: string;
  dateFrom: string;
  dateTo: string;
  branchId?: string;
}

export function MISInventoryTab({ clinicId, dateFrom, dateTo, branchId }: Props) {
  const [loading, setLoading] = useState(true);
  const [inventoryStats, setInventoryStats] = useState<InventoryStats[]>([]);
  const [summary, setSummary] = useState({
    totalItems: 0,
    totalDispensed: 0,
    lowStockItems: 0,
    outOfStock: 0,
    totalValue: 0,
  });

  useEffect(() => {
    fetchInventoryData();
  }, [clinicId, dateFrom, dateTo, branchId]);

  const fetchInventoryData = async () => {
    setLoading(true);
    try {
      // Fetch inventory items
      let inventoryQuery = supabase
        .from('inventory_items')
        .select('*')
        .eq('clinic_id', clinicId);
      
      if (branchId) {
        inventoryQuery = inventoryQuery.eq('branch_id', branchId);
      }

      const { data: inventory } = await inventoryQuery;

      // Fetch dispensing records for the date range
      let dispensingQuery = supabase
        .from('dispensing_records')
        .select('*, dispensing_items(*)')
        .eq('clinic_id', clinicId)
        .gte('dispensed_at', dateFrom)
        .lte('dispensed_at', dateTo);

      if (branchId) {
        dispensingQuery = (dispensingQuery as any).eq('branch_id', branchId);
      }

      const { data: dispensing } = await dispensingQuery;

      // Calculate dispensed quantities per item
      const dispensedMap = new Map<string, number>();
      (dispensing as any[] || []).forEach((record: any) => {
        record.dispensing_items?.forEach((item: any) => {
          const current = dispensedMap.get(item.inventory_item_id) || 0;
          dispensedMap.set(item.inventory_item_id, current + (Number(item.quantity) || 0));
        });
      });

      // Build stats
      const stats: InventoryStats[] = ((inventory as any[]) || []).map((item: any) => {
        const dispensedQty = dispensedMap.get(item.id) || 0;
        const reorderLevel = Number(item.reorder_level) || 0;
        const currentStock = Number(item.current_stock) || 0;
        const stockRatio = reorderLevel > 0 ? currentStock / reorderLevel : 1;
        let status: 'ok' | 'low' | 'out' = 'ok';
        if (currentStock <= 0) status = 'out';
        else if (stockRatio < 1) status = 'low';

        return {
          item_name: item.item_name,
          category: item.item_category || 'General',
          dispensed_qty: dispensedQty,
          current_stock: currentStock,
          reorder_level: reorderLevel,
          unit_price: Number(item.selling_price) || Number(item.mrp) || 0,
          total_value: dispensedQty * (Number(item.selling_price) || Number(item.mrp) || 0),
          status,
        };
      }).sort((a, b) => b.dispensed_qty - a.dispensed_qty);

      setInventoryStats(stats);

      // Summary
      setSummary({
        totalItems: stats.length,
        totalDispensed: stats.reduce((sum, s) => sum + s.dispensed_qty, 0),
        lowStockItems: stats.filter(s => s.status === 'low').length,
        outOfStock: stats.filter(s => s.status === 'out').length,
        totalValue: stats.reduce((sum, s) => sum + s.total_value, 0),
      });
    } catch (error) {
      console.error('Error fetching inventory data:', error);
    } finally {
      setLoading(false);
    }
  };

  const exportToCSV = () => {
    if (!inventoryStats.length) return;
    
    const headers = ['Item Name', 'Category', 'Dispensed Qty', 'Current Stock', 'Reorder Level', 'Unit Price', 'Total Value', 'Status'];
    const rows = inventoryStats.map(s => [
      s.item_name,
      s.category,
      s.dispensed_qty,
      s.current_stock,
      s.reorder_level,
      s.unit_price.toFixed(2),
      s.total_value.toFixed(2),
      s.status,
    ]);
    
    const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `inventory_report_${format(new Date(), 'yyyy-MM-dd')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const getStatusBadge = (status: 'ok' | 'low' | 'out') => {
    switch (status) {
      case 'ok':
        return <Badge variant="outline" className="text-scoring-excellent border-scoring-excellent">In Stock</Badge>;
      case 'low':
        return <Badge variant="outline" className="text-scoring-average border-scoring-average">Low Stock</Badge>;
      case 'out':
        return <Badge variant="destructive">Out of Stock</Badge>;
    }
  };

  const maxDispensed = Math.max(...inventoryStats.map(s => s.dispensed_qty), 1);

  if (loading) {
    return (
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center justify-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-5">
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <Package className="h-4 w-4 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">Total Items</p>
            </div>
            <p className="text-2xl font-bold">{summary.totalItems}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <p className="text-sm text-muted-foreground">Total Dispensed</p>
            <p className="text-2xl font-bold">{summary.totalDispensed}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <p className="text-sm text-muted-foreground">Dispensing Value</p>
            <p className="text-2xl font-bold">₹{summary.totalValue.toLocaleString()}</p>
          </CardContent>
        </Card>
        <Card className={summary.lowStockItems > 0 ? 'border-scoring-average' : ''}>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-scoring-average" />
              <p className="text-sm text-muted-foreground">Low Stock</p>
            </div>
            <p className="text-2xl font-bold text-scoring-average">{summary.lowStockItems}</p>
          </CardContent>
        </Card>
        <Card className={summary.outOfStock > 0 ? 'border-scoring-poor' : ''}>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-scoring-poor" />
              <p className="text-sm text-muted-foreground">Out of Stock</p>
            </div>
            <p className="text-2xl font-bold text-scoring-poor">{summary.outOfStock}</p>
          </CardContent>
        </Card>
      </div>

      {/* Inventory Table */}
      <div className="flex justify-end">
        <Button variant="outline" onClick={exportToCSV}>
          <Download className="h-4 w-4 mr-2" />
          Export CSV
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Medicine Dispensing Report</CardTitle>
        </CardHeader>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Item Name</TableHead>
              <TableHead>Category</TableHead>
              <TableHead className="text-right">Dispensed</TableHead>
              <TableHead className="text-right">Current Stock</TableHead>
              <TableHead className="text-right">Value</TableHead>
              <TableHead className="w-[150px]">Usage</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {inventoryStats.map((item, idx) => (
              <TableRow key={idx}>
                <TableCell className="font-medium">{item.item_name}</TableCell>
                <TableCell>
                  <span className="px-2 py-1 rounded-full text-xs bg-muted">
                    {item.category}
                  </span>
                </TableCell>
                <TableCell className="text-right">{item.dispensed_qty}</TableCell>
                <TableCell className="text-right">{item.current_stock}</TableCell>
                <TableCell className="text-right">₹{item.total_value.toLocaleString()}</TableCell>
                <TableCell>
                  <Progress 
                    value={(item.dispensed_qty / maxDispensed) * 100} 
                    className="h-2"
                  />
                </TableCell>
                <TableCell>{getStatusBadge(item.status)}</TableCell>
              </TableRow>
            ))}
            {inventoryStats.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                  No inventory data available
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
