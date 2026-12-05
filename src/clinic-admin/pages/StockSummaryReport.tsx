import { fetchAllRows, fetchAllRowsIn } from '@/lib/supabase/fetchAllRows';
import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { useBranchFilter } from '../hooks/useBranchFilter';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';
import { Package, IndianRupee, Download, Boxes, TrendingUp } from 'lucide-react';
import { toast } from 'sonner';
import { useDrillDown } from '../components/reports/DrillDownProvider';

const COLORS = ['#8b5cf6', '#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#6b7280', '#ec4899', '#14b8a6'];

export default function StockSummaryReport() {
  const { clinicId } = useClinicAdminAuth();
  const { selectedBranchId } = useBranchFilter();
  const drill = useDrillDown();
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<any[]>([]);

  useEffect(() => {
    if (!clinicId) return;
    const fetch = async () => {
      setLoading(true);
      let query = supabase
        .from('inventory_items')
        .select('id, item_name, item_code, product_type, item_category, current_stock, purchase_price, mrp, selling_price, branch_id, minimum_stock, is_active')
        .eq('clinic_id', clinicId)
        .eq('is_active', true);
      if (selectedBranchId) query = query.eq('branch_id', selectedBranchId);
      const { data, error } = await fetchAllRows(query);
      if (error) { toast.error('Failed to load stock data'); console.error(error); }
      setItems(data || []);
      setLoading(false);
    };
    fetch();
  }, [clinicId, selectedBranchId]);

  const totalItems = items.length;
  const totalQty = items.reduce((s, i) => s + (i.current_stock || 0), 0);
  const totalCostValue = items.reduce((s, i) => s + (i.current_stock || 0) * (i.purchase_price || 0), 0);
  const totalMRPValue = items.reduce((s, i) => s + (i.current_stock || 0) * (i.mrp || 0), 0);
  const lowStockCount = items.filter(i => (i.current_stock || 0) <= (i.minimum_stock || 0)).length;

  // Category breakdown
  const categoryMap = new Map<string, { qty: number; costValue: number; mrpValue: number; count: number }>();
  items.forEach(i => {
    const cat = i.item_category || i.product_type || 'Uncategorized';
    const existing = categoryMap.get(cat) || { qty: 0, costValue: 0, mrpValue: 0, count: 0 };
    existing.qty += i.current_stock || 0;
    existing.costValue += (i.current_stock || 0) * (i.purchase_price || 0);
    existing.mrpValue += (i.current_stock || 0) * (i.mrp || 0);
    existing.count += 1;
    categoryMap.set(cat, existing);
  });
  const categoryData = Array.from(categoryMap.entries()).map(([name, v]) => ({ name, ...v })).sort((a, b) => b.costValue - a.costValue);

  const pieData = categoryData.map(c => ({ name: c.name, value: c.costValue }));

  const exportCSV = () => {
    const rows = [['Item Name', 'Code', 'Category', 'Stock', 'Cost Price', 'MRP', 'Cost Value', 'MRP Value']];
    items.forEach(i => {
      rows.push([i.item_name, i.item_code || '', i.item_category || i.product_type || '', i.current_stock, i.purchase_price || 0, i.mrp || 0, ((i.current_stock || 0) * (i.purchase_price || 0)).toFixed(2), ((i.current_stock || 0) * (i.mrp || 0)).toFixed(2)]);
    });
    const csv = rows.map(r => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'stock-summary.csv'; a.click();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="sr-only">Stock Summary Report</h1>
          <p className="text-muted-foreground">Total inventory value, category-wise and branch-wise stock overview</p>
        </div>
        <Button variant="outline" onClick={exportCSV}><Download className="h-4 w-4 mr-2" />Export CSV</Button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        {[
          { label: 'Total SKUs', value: totalItems, icon: Package },
          { label: 'Total Quantity', value: totalQty.toLocaleString(), icon: Boxes },
          { label: 'Cost Value', value: `₹${totalCostValue.toLocaleString()}`, icon: IndianRupee },
          { label: 'MRP Value', value: `₹${totalMRPValue.toLocaleString()}`, icon: TrendingUp },
          { label: 'Low Stock Items', value: lowStockCount, icon: Package },
        ].map((m, i) => (
          <Card key={i} className="card-minimal">
            <CardContent className="p-4">
              <div className="flex items-center gap-2 text-muted-foreground text-sm"><m.icon className="h-4 w-4" />{m.label}</div>
              <div className="text-2xl font-bold mt-1">{m.value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="card-elevated">
          <CardHeader><CardTitle>Value by Category</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={categoryData}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                <XAxis dataKey="name" stroke="hsl(var(--muted-foreground))" fontSize={12} />
                <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} />
                <Tooltip contentStyle={{ backgroundColor: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: '8px' }} />
                <Bar dataKey="costValue" fill="hsl(var(--primary))" name="Cost Value" radius={[4, 4, 0, 0]} />
                <Bar dataKey="mrpValue" fill="#10b981" name="MRP Value" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="card-elevated">
          <CardHeader><CardTitle>Stock Distribution</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={100} label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}>
                  {pieData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip contentStyle={{ backgroundColor: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: '8px' }} />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <Card className="card-elevated">
        <CardHeader><CardTitle>Category Breakdown</CardTitle></CardHeader>
        <CardContent>
          {loading ? <p className="text-muted-foreground">Loading...</p> : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Category</TableHead>
                  <TableHead className="text-right">SKUs</TableHead>
                  <TableHead className="text-right">Total Qty</TableHead>
                  <TableHead className="text-right">Cost Value (₹)</TableHead>
                  <TableHead className="text-right">MRP Value (₹)</TableHead>
                  <TableHead className="text-right">Margin (₹)</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {categoryData.map((c, i) => (
                  <TableRow
                    key={i}
                    className="cursor-pointer hover:bg-muted/50"
                    onClick={() => clinicId && drill.open({
                      kind: 'inventory_items',
                      title: `Items — ${c.name}`,
                      filters: {
                        clinicId,
                        branchId: selectedBranchId || undefined,
                        extra: { category: c.name },
                      },
                    })}
                  >
                    <TableCell className="font-medium capitalize">{c.name}</TableCell>
                    <TableCell className="text-right">{c.count}</TableCell>
                    <TableCell className="text-right">{c.qty.toLocaleString()}</TableCell>
                    <TableCell className="text-right">₹{c.costValue.toLocaleString()}</TableCell>
                    <TableCell className="text-right">₹{c.mrpValue.toLocaleString()}</TableCell>
                    <TableCell className="text-right text-scoring-excellent">₹{(c.mrpValue - c.costValue).toLocaleString()}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
