import { fetchAllRows, fetchAllRowsIn } from '@/lib/supabase/fetchAllRows';
import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { useBranchFilter } from '../hooks/useBranchFilter';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { Download, IndianRupee, Package, TrendingUp } from 'lucide-react';
import { toast } from 'sonner';
import { useDrillDown } from '../components/reports/DrillDownProvider';

export default function InventoryValuationReport() {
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
        .select('id, item_name, item_code, item_category, product_type, current_stock, purchase_price, mrp, selling_price, branch_id')
        .eq('clinic_id', clinicId)
        .eq('is_active', true);
      if (selectedBranchId) query = query.eq('branch_id', selectedBranchId);
      const { data, error } = await fetchAllRows(query);
      if (error) { toast.error('Failed to load data'); }
      setItems(data || []);
      setLoading(false);
    };
    fetch();
  }, [clinicId, selectedBranchId]);

  const totalCostVal = items.reduce((s, i) => s + (i.current_stock || 0) * (i.purchase_price || 0), 0);
  const totalMRPVal = items.reduce((s, i) => s + (i.current_stock || 0) * (i.mrp || 0), 0);
  const totalSellingVal = items.reduce((s, i) => s + (i.current_stock || 0) * (i.selling_price || i.mrp || 0), 0);
  const potentialMargin = totalSellingVal - totalCostVal;

  // By category
  const catMap = new Map<string, { cost: number; mrp: number; selling: number; count: number }>();
  items.forEach(i => {
    const cat = i.item_category || i.product_type || 'Uncategorized';
    const e = catMap.get(cat) || { cost: 0, mrp: 0, selling: 0, count: 0 };
    const stock = i.current_stock || 0;
    e.cost += stock * (i.purchase_price || 0);
    e.mrp += stock * (i.mrp || 0);
    e.selling += stock * (i.selling_price || i.mrp || 0);
    e.count += 1;
    catMap.set(cat, e);
  });
  const catData = Array.from(catMap.entries()).map(([name, v]) => ({ name, ...v })).sort((a, b) => b.cost - a.cost);

  // Top items by value
  const topItems = [...items]
    .map(i => ({ ...i, costValue: (i.current_stock || 0) * (i.purchase_price || 0), mrpValue: (i.current_stock || 0) * (i.mrp || 0) }))
    .sort((a, b) => b.costValue - a.costValue)
    .slice(0, 20);

  const exportCSV = () => {
    const rows = [['Item', 'Code', 'Category', 'Stock', 'Cost Price', 'MRP', 'Cost Value', 'MRP Value']];
    items.forEach(i => {
      const stock = i.current_stock || 0;
      rows.push([i.item_name, i.item_code || '', i.item_category || i.product_type || '', stock, i.purchase_price || 0, i.mrp || 0, (stock * (i.purchase_price || 0)).toFixed(2), (stock * (i.mrp || 0)).toFixed(2)]);
    });
    const csv = rows.map(r => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'inventory-valuation.csv'; a.click();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="sr-only">Inventory Valuation Report</h1>
          <p className="text-muted-foreground">Stock value by cost price vs MRP, category-wise and branch-wise</p>
        </div>
        <Button variant="outline" onClick={exportCSV}><Download className="h-4 w-4 mr-2" />Export CSV</Button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Cost Value', value: `₹${totalCostVal.toLocaleString()}`, icon: IndianRupee },
          { label: 'MRP Value', value: `₹${totalMRPVal.toLocaleString()}`, icon: TrendingUp },
          { label: 'Selling Value', value: `₹${totalSellingVal.toLocaleString()}`, icon: Package },
          { label: 'Potential Margin', value: `₹${potentialMargin.toLocaleString()}`, icon: TrendingUp },
        ].map((m, i) => (
          <Card key={i} className="card-minimal"><CardContent className="p-4">
            <div className="flex items-center gap-2 text-muted-foreground text-sm"><m.icon className="h-4 w-4" />{m.label}</div>
            <div className="text-2xl font-bold mt-1">{m.value}</div>
          </CardContent></Card>
        ))}
      </div>

      <Card className="card-elevated">
        <CardHeader><CardTitle>Valuation by Category</CardTitle></CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={catData}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
              <XAxis dataKey="name" stroke="hsl(var(--muted-foreground))" fontSize={12} />
              <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} />
              <Tooltip contentStyle={{ backgroundColor: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: '8px' }} />
              <Legend />
              <Bar dataKey="cost" fill="hsl(var(--primary))" name="Cost Value" radius={[4, 4, 0, 0]} />
              <Bar dataKey="mrp" fill="#10b981" name="MRP Value" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <Card className="card-elevated">
        <CardHeader><CardTitle>Top 20 Items by Value</CardTitle></CardHeader>
        <CardContent>
          {loading ? <p className="text-muted-foreground">Loading...</p> : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Item</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead className="text-right">Stock</TableHead>
                  <TableHead className="text-right">Cost Price</TableHead>
                  <TableHead className="text-right">MRP</TableHead>
                  <TableHead className="text-right">Cost Value</TableHead>
                  <TableHead className="text-right">MRP Value</TableHead>
                  <TableHead className="text-right">Margin %</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {topItems.map((item, i) => {
                  const margin = item.costValue > 0 ? ((item.mrpValue - item.costValue) / item.costValue * 100) : 0;
                  return (
                    <TableRow
                      key={i}
                      className="cursor-pointer hover:bg-muted/50"
                      onClick={() => clinicId && drill.open({
                        kind: 'stock_batches',
                        title: `On-hand batches — ${item.item_name}`,
                        filters: {
                          clinicId,
                          branchId: selectedBranchId || undefined,
                          extra: { inventory_item_id: item.id },
                        },
                      })}
                    >
                      <TableCell className="font-medium">{item.item_name}</TableCell>
                      <TableCell className="capitalize">{item.item_category || item.product_type || '-'}</TableCell>
                      <TableCell className="text-right">{item.current_stock}</TableCell>
                      <TableCell className="text-right">₹{(item.purchase_price || 0).toFixed(2)}</TableCell>
                      <TableCell className="text-right">₹{(item.mrp || 0).toFixed(2)}</TableCell>
                      <TableCell className="text-right">₹{item.costValue.toLocaleString()}</TableCell>
                      <TableCell className="text-right">₹{item.mrpValue.toLocaleString()}</TableCell>
                      <TableCell className={`text-right ${margin >= 30 ? 'text-scoring-excellent' : margin >= 10 ? 'text-scoring-good' : 'text-scoring-poor'}`}>{margin.toFixed(1)}%</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
