import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { useBranchFilter } from '../hooks/useBranchFilter';
import { BranchSelect } from '../components/BranchSelect';
import { useDrillDown } from '../components/reports/DrillDownProvider';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { Download, Boxes, Activity, IndianRupee } from 'lucide-react';
import { format, subDays } from 'date-fns';

interface CategoryData {
  category: string;
  item_count: number;
  total_stock_value: number;
  total_consumed: number;
  total_sold_revenue: number;
}

export default function CategoryPerformanceReport() {
  const { clinicId } = useClinicAdminAuth();
  const { selectedBranchId, setSelectedBranchId } = useBranchFilter();
  const drill = useDrillDown();
  const [dateFrom, setDateFrom] = useState(format(subDays(new Date(), 30), 'yyyy-MM-dd'));
  const [dateTo, setDateTo] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [data, setData] = useState<CategoryData[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!clinicId) return;
    fetchData();
  }, [clinicId, selectedBranchId, dateFrom, dateTo]);

  const fetchData = async () => {
    if (!clinicId) return;
    setLoading(true);
    try {
      // Get inventory items by category
      let itemQuery = supabase
        .from('inventory_items')
        .select('id, item_name, item_category, current_stock, purchase_price')
        .eq('clinic_id', clinicId)
        .eq('is_active', true);
      if (selectedBranchId) {
        itemQuery = itemQuery.or(`branch_id.eq.${selectedBranchId},branch_id.is.null`);
      }
      const { data: items } = await itemQuery;

      // Get consumption data
      let consQuery = supabase
        .from('stock_consumption')
        .select('inventory_item_id, quantity_used')
        .eq('clinic_id', clinicId)
        .gte('consumed_at', dateFrom)
        .lte('consumed_at', dateTo + 'T23:59:59');
      if (selectedBranchId) {
        consQuery = consQuery.eq('branch_id', selectedBranchId);
      }
      const { data: consumption } = await consQuery;

      // Get sales revenue from invoice_items
      let salesQuery = supabase
        .from('invoice_items')
        .select('inventory_item_id, total_amount, invoices!inner(clinic_id, invoice_date, branch_id)')
        .eq('invoices.clinic_id', clinicId)
        .eq('item_type', 'product')
        .gte('invoices.invoice_date', dateFrom)
        .lte('invoices.invoice_date', dateTo);
      if (selectedBranchId) {
        salesQuery = salesQuery.eq('invoices.branch_id', selectedBranchId);
      }
      const { data: sales } = await salesQuery;

      // Build consumption map
      const consMap = new Map<string, number>();
      (consumption || []).forEach((c: any) => {
        consMap.set(c.inventory_item_id, (consMap.get(c.inventory_item_id) || 0) + Number(c.quantity_used));
      });

      // Build sales map
      const salesMap = new Map<string, number>();
      (sales || []).forEach((s: any) => {
        if (s.inventory_item_id) {
          salesMap.set(s.inventory_item_id, (salesMap.get(s.inventory_item_id) || 0) + Number(s.total_amount));
        }
      });

      // Aggregate by category
      const catMap = new Map<string, CategoryData>();
      (items || []).forEach((item: any) => {
        const cat = item.item_category || 'Uncategorized';
        const existing = catMap.get(cat) || { category: cat, item_count: 0, total_stock_value: 0, total_consumed: 0, total_sold_revenue: 0 };
        existing.item_count += 1;
        existing.total_stock_value += (Number(item.current_stock) || 0) * (Number(item.purchase_price) || 0);
        existing.total_consumed += consMap.get(item.id) || 0;
        existing.total_sold_revenue += salesMap.get(item.id) || 0;
        catMap.set(cat, existing);
      });

      setData(Array.from(catMap.values()).sort((a, b) => b.total_sold_revenue - a.total_sold_revenue));
    } catch (err) {
      console.error('Error fetching category performance:', err);
    } finally {
      setLoading(false);
    }
  };

  const totalItems = data.reduce((s, d) => s + d.item_count, 0);
  const totalStockValue = data.reduce((s, d) => s + d.total_stock_value, 0);
  const totalRevenue = data.reduce((s, d) => s + d.total_sold_revenue, 0);

  const chartData = data.map(d => ({
    name: d.category.length > 15 ? d.category.slice(0, 15) + '…' : d.category,
    'Stock Value': d.total_stock_value,
    'Revenue': d.total_sold_revenue,
  }));

  const exportCSV = () => {
    const header = 'Category,Items,Stock Value,Units Consumed,Revenue\n';
    const rows = data.map(d => `"${d.category}",${d.item_count},${d.total_stock_value},${d.total_consumed},${d.total_sold_revenue}`).join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `category-performance-${dateFrom}-${dateTo}.csv`; a.click();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="sr-only">Category Performance</h1>
          <p className="text-muted-foreground">Inventory performance by product category</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <BranchSelect value={selectedBranchId} onChange={setSelectedBranchId} />
          <Input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} className="w-36" />
          <Input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} className="w-36" />
          <Button variant="outline" size="sm" onClick={exportCSV}><Download className="h-4 w-4 mr-1" />CSV</Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card><CardContent className="pt-6"><div className="flex items-center gap-2"><Boxes className="h-5 w-5 text-muted-foreground" /><div><p className="text-sm text-muted-foreground">Categories</p><p className="text-2xl font-bold">{data.length}</p></div></div></CardContent></Card>
        <Card><CardContent className="pt-6"><div className="flex items-center gap-2"><Activity className="h-5 w-5 text-muted-foreground" /><div><p className="text-sm text-muted-foreground">Total Stock Value</p><p className="text-2xl font-bold">₹{totalStockValue.toLocaleString()}</p></div></div></CardContent></Card>
        <Card><CardContent className="pt-6"><div className="flex items-center gap-2"><IndianRupee className="h-5 w-5 text-muted-foreground" /><div><p className="text-sm text-muted-foreground">Total Revenue</p><p className="text-2xl font-bold">₹{totalRevenue.toLocaleString()}</p></div></div></CardContent></Card>
      </div>

      {chartData.length > 0 && (
        <Card>
          <CardHeader><CardTitle>Stock Value vs Revenue by Category</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                <XAxis dataKey="name" className="text-xs" stroke="hsl(var(--muted-foreground))" />
                <YAxis className="text-xs" stroke="hsl(var(--muted-foreground))" />
                <Tooltip contentStyle={{ backgroundColor: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: '8px' }} />
                <Legend />
                <Bar dataKey="Stock Value" fill="hsl(var(--primary))" />
                <Bar dataKey="Revenue" fill="#10b981" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Category</TableHead>
                <TableHead className="text-right">Items</TableHead>
                <TableHead className="text-right">Stock Value</TableHead>
                <TableHead className="text-right">Units Consumed</TableHead>
                <TableHead className="text-right">Revenue</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={5} className="text-center py-8 text-muted-foreground">Loading…</TableCell></TableRow>
              ) : data.length === 0 ? (
                <TableRow><TableCell colSpan={5} className="text-center py-8 text-muted-foreground">No data</TableCell></TableRow>
              ) : data.map(d => (
                <TableRow
                  key={d.category}
                  className="cursor-pointer hover:bg-muted/50"
                  onClick={() => drill.open({
                    kind: 'stock_movements',
                    title: `Stock movements • ${d.category}`,
                    subtitle: `${d.item_count} items • Revenue ₹${d.total_sold_revenue.toLocaleString()}`,
                    filters: {
                      clinicId: clinicId!,
                      dateFrom,
                      dateTo,
                      extra: { category: d.category },
                    },
                  })}
                >
                  <TableCell className="font-medium">{d.category}</TableCell>
                  <TableCell className="text-right">{d.item_count}</TableCell>
                  <TableCell className="text-right">₹{d.total_stock_value.toLocaleString()}</TableCell>
                  <TableCell className="text-right">{d.total_consumed.toLocaleString()}</TableCell>
                  <TableCell className="text-right">₹{d.total_sold_revenue.toLocaleString()}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
