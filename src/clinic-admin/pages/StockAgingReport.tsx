import { useState, useEffect } from 'react';
import { useClinic } from '@/hooks/useClinic';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Download, Package, AlertTriangle, Clock } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { differenceInDays } from 'date-fns';
import { useBranchFilter } from '../hooks/useBranchFilter';
import { useDrillDown } from '../components/reports/DrillDownProvider';

interface StockItem {
  id: string;
  itemName: string;
  category: string;
  currentStock: number;
  unitCost: number;
  totalValue: number;
  lastReceivedDate: string | null;
  ageDays: number;
  ageBucket: string;
}

const AGE_BUCKETS = [
  { label: '0-30 days', min: 0, max: 30, color: '#10b981' },
  { label: '31-60 days', min: 31, max: 60, color: '#84cc16' },
  { label: '61-90 days', min: 61, max: 90, color: '#f59e0b' },
  { label: '91-180 days', min: 91, max: 180, color: '#ef4444' },
  { label: '180+ days', min: 181, max: Infinity, color: '#dc2626' },
];

export default function StockAgingReport() {
  const { clinic } = useClinic();
  const { selectedBranchId } = useBranchFilter();
  const drill = useDrillDown();
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<StockItem[]>([]);

  useEffect(() => {
    if (clinic?.id) fetchData();
  }, [clinic?.id, selectedBranchId]);

  const fetchData = async () => {
    if (!clinic?.id) return;
    setLoading(true);
    try {
      // Fetch inventory items with their latest batch received date for accurate aging
      let itemQuery = supabase
        .from('inventory_items')
        .select('id, item_name, item_category, current_stock, purchase_price, updated_at, branch_id')
        .eq('clinic_id', clinic.id)
        .gt('current_stock', 0);

      if (selectedBranchId) itemQuery = itemQuery.eq('branch_id', selectedBranchId);
      const { data: inventoryData } = await itemQuery;

      if (!inventoryData?.length) { setItems([]); setLoading(false); return; }

      // Fetch latest batch received date per inventory item from stock_batches
      const itemIds = inventoryData.map(i => i.id);
      const { data: batchData } = await supabase
        .from('stock_batches')
        .select('inventory_item_id, created_at, purchase_price')
        .in('inventory_item_id', itemIds)
        .gt('quantity_available', 0)
        .order('created_at', { ascending: false });

      // Build map of item_id -> latest batch received date
      const latestBatchMap = new Map<string, { date: string; price: number }>();
      (batchData || []).forEach(b => {
        if (!latestBatchMap.has(b.inventory_item_id)) {
          latestBatchMap.set(b.inventory_item_id, { 
            date: b.created_at, 
            price: b.purchase_price || 0 
          });
        }
      });

      const today = new Date();
      const mapped: StockItem[] = inventoryData.map(item => {
        const batchInfo = latestBatchMap.get(item.id);
        // Use batch received date for accurate aging, fall back to updated_at
        const lastReceived = batchInfo?.date || item.updated_at;
        const ageDays = lastReceived ? differenceInDays(today, new Date(lastReceived)) : 365;
        const bucket = AGE_BUCKETS.find(b => ageDays >= b.min && ageDays <= b.max) || AGE_BUCKETS[AGE_BUCKETS.length - 1];
        const unitCost = batchInfo?.price || item.purchase_price || 0;
        return {
          id: item.id,
          itemName: item.item_name,
          category: item.item_category || 'Uncategorized',
          currentStock: item.current_stock || 0,
          unitCost,
          totalValue: (item.current_stock || 0) * unitCost,
          lastReceivedDate: lastReceived,
          ageDays,
          ageBucket: bucket.label,
        };
      }).sort((a, b) => b.ageDays - a.ageDays);

      setItems(mapped);
    } catch (e) {
      console.error('Stock aging error:', e);
    } finally {
      setLoading(false);
    }
  };

  const bucketSummary = AGE_BUCKETS.map(bucket => {
    const bucketItems = items.filter(i => i.ageBucket === bucket.label);
    return {
      name: bucket.label,
      items: bucketItems.length,
      value: bucketItems.reduce((s, i) => s + i.totalValue, 0),
      color: bucket.color,
    };
  });

  const totalValue = items.reduce((s, i) => s + i.totalValue, 0);
  const slowMovingValue = items.filter(i => i.ageDays > 90).reduce((s, i) => s + i.totalValue, 0);

  const exportCSV = () => {
    const headers = 'Item,Category,Stock,Unit Cost,Total Value,Age (Days),Bucket';
    const rows = items.map(i => `"${i.itemName}",${i.category},${i.currentStock},${i.unitCost.toFixed(2)},${i.totalValue.toFixed(2)},${i.ageDays},${i.ageBucket}`);
    const blob = new Blob([[headers, ...rows].join('\n')], { type: 'text/csv' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'stock_aging_report.csv'; a.click();
  };

  if (loading) return <div className="flex items-center justify-center min-h-[400px]"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" /></div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div><h1 className="sr-only">Stock Aging Report</h1><p className="text-muted-foreground">Inventory age analysis & slow-moving stock</p></div>
        <Button variant="outline" onClick={exportCSV}><Download className="h-4 w-4 mr-2" />Export</Button>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card><CardContent className="pt-4 flex items-center gap-3"><Package className="h-8 w-8 text-primary" /><div><p className="text-sm text-muted-foreground">Total SKUs</p><p className="text-2xl font-bold">{items.length}</p></div></CardContent></Card>
        <Card><CardContent className="pt-4"><p className="text-sm text-muted-foreground">Total Stock Value</p><p className="text-2xl font-bold">₹{totalValue.toLocaleString()}</p></CardContent></Card>
        <Card><CardContent className="pt-4 flex items-center gap-3"><AlertTriangle className="h-8 w-8 text-scoring-poor" /><div><p className="text-sm text-muted-foreground">Slow-Moving (90d+)</p><p className="text-2xl font-bold text-scoring-poor">{items.filter(i => i.ageDays > 90).length}</p></div></CardContent></Card>
        <Card><CardContent className="pt-4 flex items-center gap-3"><Clock className="h-8 w-8 text-scoring-average" /><div><p className="text-sm text-muted-foreground">Blocked Capital</p><p className="text-2xl font-bold text-scoring-average">₹{slowMovingValue.toLocaleString()}</p></div></CardContent></Card>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Value by Age Bucket</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={bucketSummary}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                <XAxis dataKey="name" stroke="hsl(var(--muted-foreground))" className="text-xs" />
                <YAxis stroke="hsl(var(--muted-foreground))" />
                <Tooltip contentStyle={{ backgroundColor: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: '8px' }} formatter={(v: number) => `₹${v.toLocaleString()}`} />
                <Bar dataKey="value" name="Stock Value">
                  {bucketSummary.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Items by Age Bucket</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <PieChart>
                <Pie data={bucketSummary.filter(b => b.items > 0)} cx="50%" cy="50%" outerRadius={80} dataKey="items" label={({ name, items }) => `${name}: ${items}`}>
                  {bucketSummary.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <Card>
        <Table>
          <TableHeader><TableRow>
            <TableHead>Item</TableHead><TableHead>Category</TableHead><TableHead className="text-right">Stock</TableHead>
            <TableHead className="text-right">Value</TableHead><TableHead className="text-right">Age</TableHead><TableHead>Bucket</TableHead>
          </TableRow></TableHeader>
          <TableBody>
            {items.slice(0, 50).map(item => (
              <TableRow
                key={item.id}
                className="cursor-pointer hover:bg-muted/50"
                onClick={() => clinic?.id && drill.open({
                  kind: 'stock_batches',
                  title: `Batches — ${item.itemName}`,
                  filters: {
                    clinicId: clinic.id,
                    branchId: selectedBranchId || undefined,
                    extra: { inventory_item_id: item.id },
                  },
                })}
              >
                <TableCell className="font-medium">{item.itemName}</TableCell>
                <TableCell>{item.category}</TableCell>
                <TableCell className="text-right">{item.currentStock}</TableCell>
                <TableCell className="text-right">₹{item.totalValue.toLocaleString()}</TableCell>
                <TableCell className="text-right">{item.ageDays}d</TableCell>
                <TableCell>
                  <Badge variant={item.ageDays <= 30 ? 'default' : item.ageDays <= 90 ? 'secondary' : 'destructive'}>{item.ageBucket}</Badge>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {items.length > 50 && <div className="p-4 text-center text-sm text-muted-foreground">Showing top 50 of {items.length} items. Export CSV for full data.</div>}
      </Card>
    </div>
  );
}
