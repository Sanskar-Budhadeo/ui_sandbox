import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { useBranchFilter } from '../hooks/useBranchFilter';
import { BranchSelect } from '../components/BranchSelect';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { Download, IndianRupee, TrendingUp, TrendingDown } from 'lucide-react';
import { format, subDays } from 'date-fns';
import { useDrillDown } from '../components/reports/DrillDownProvider';
import { useFinancialPermissions } from '@/hooks/useFinancialPermissions';
import { ShieldAlert } from 'lucide-react';

interface ProductProfit {
  item_id: string;
  item_name: string;
  qty_sold: number;
  revenue: number;
  cost: number;
  margin: number;
  margin_pct: number;
}

export default function InventoryProfitabilityReport() {
  const { clinicId } = useClinicAdminAuth();
  const { selectedBranchId, setSelectedBranchId } = useBranchFilter();
  const drill = useDrillDown();
  const [dateFrom, setDateFrom] = useState(format(subDays(new Date(), 30), 'yyyy-MM-dd'));
  const [dateTo, setDateTo] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [data, setData] = useState<ProductProfit[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!clinicId) return;
    fetchData();
  }, [clinicId, selectedBranchId, dateFrom, dateTo]);

  const fetchData = async () => {
    if (!clinicId) return;
    setLoading(true);
    try {
      // Get product invoice items
      let query = supabase
        .from('invoice_items')
        .select('item_name, quantity, unit_price, total_amount, inventory_item_id, invoices!inner(clinic_id, invoice_date, branch_id)')
        .eq('invoices.clinic_id', clinicId)
        .eq('item_type', 'product')
        .gte('invoices.invoice_date', dateFrom)
        .lte('invoices.invoice_date', dateTo);

      if (selectedBranchId) {
        query = query.eq('invoices.branch_id', selectedBranchId);
      }
      const { data: items } = await query;

      // Get cost prices
      const itemIds = [...new Set((items || []).map((i: any) => i.inventory_item_id).filter(Boolean))];
      const costMap = new Map<string, number>();
      if (itemIds.length > 0) {
        const { data: invItems } = await supabase
          .from('inventory_items')
          .select('id, purchase_price, landed_cost, item_name')
          .eq('clinic_id', clinicId).in('id', itemIds);
        (invItems || []).forEach((i: any) => costMap.set(i.id, Number(i.purchase_price) || Number(i.landed_cost) || 0));
      }

      // Aggregate by product
      const map = new Map<string, ProductProfit>();
      (items || []).forEach((item: any) => {
        const key = item.inventory_item_id || item.item_name;
        const existing = map.get(key) || {
          item_id: key,
          item_name: item.item_name,
          qty_sold: 0,
          revenue: 0,
          cost: 0,
          margin: 0,
          margin_pct: 0,
        };
        existing.qty_sold += Number(item.quantity) || 0;
        existing.revenue += Number(item.total_amount) || 0;
        const unitCost = costMap.get(item.inventory_item_id) || 0;
        existing.cost += unitCost * (Number(item.quantity) || 0);
        map.set(key, existing);
      });

      const result = Array.from(map.values()).map(p => ({
        ...p,
        margin: p.revenue - p.cost,
        margin_pct: p.revenue > 0 ? ((p.revenue - p.cost) / p.revenue) * 100 : 0,
      })).sort((a, b) => b.margin - a.margin);

      setData(result);
    } catch (err) {
      console.error('Error fetching profitability:', err);
    } finally {
      setLoading(false);
    }
  };

  const totalRevenue = data.reduce((s, d) => s + d.revenue, 0);
  const totalCost = data.reduce((s, d) => s + d.cost, 0);
  const totalMargin = totalRevenue - totalCost;

  const chartData = data.slice(0, 10).map(d => ({
    name: d.item_name.length > 18 ? d.item_name.slice(0, 18) + '…' : d.item_name,
    Revenue: d.revenue,
    Cost: d.cost,
  }));

  const exportCSV = () => {
    const header = 'Product,Qty Sold,Revenue,Cost,Margin,Margin %\n';
    const rows = data.map(d => `"${d.item_name}",${d.qty_sold},${d.revenue},${d.cost},${d.margin},${d.margin_pct.toFixed(1)}`).join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `inventory-profitability-${dateFrom}-${dateTo}.csv`; a.click();
  };

  const { canViewProfitMargins, loading: permLoading } = useFinancialPermissions(clinicId || undefined);

  if (loading || permLoading) {
    return <div className="flex items-center justify-center min-h-[400px]"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" /></div>;
  }

  if (!canViewProfitMargins) {
    return (
      <div className="max-w-md mx-auto mt-12 p-4">
        <Card className="border shadow-sm">
          <CardHeader className="text-center">
            <div className="mx-auto w-12 h-12 rounded-full bg-rose-500/10 flex items-center justify-center mb-3 text-rose-600">
              <ShieldAlert className="h-6 w-6" />
            </div>
            <CardTitle className="text-lg">Owner Access Restricted</CardTitle>
            <p className="text-xs text-muted-foreground mt-1">
              Product-level margins, wholesale cost prices, and gross profitability are restricted to Clinic Owners and Super Administrators.
            </p>
          </CardHeader>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="sr-only">Inventory Profitability</h1>
          <p className="text-muted-foreground">Product-level margin analysis from sales</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <BranchSelect value={selectedBranchId} onChange={setSelectedBranchId} />
          <Input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} className="w-36" />
          <Input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} className="w-36" />
          <Button variant="outline" size="sm" onClick={exportCSV}><Download className="h-4 w-4 mr-1" />CSV</Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card><CardContent className="pt-6"><div className="flex items-center gap-2"><IndianRupee className="h-5 w-5 text-muted-foreground" /><div><p className="text-sm text-muted-foreground">Product Revenue</p><p className="text-2xl font-bold">₹{totalRevenue.toLocaleString()}</p></div></div></CardContent></Card>
        <Card><CardContent className="pt-6"><div className="flex items-center gap-2"><TrendingDown className="h-5 w-5 text-muted-foreground" /><div><p className="text-sm text-muted-foreground">Total COGS</p><p className="text-2xl font-bold">₹{totalCost.toLocaleString()}</p></div></div></CardContent></Card>
        <Card><CardContent className="pt-6"><div className="flex items-center gap-2"><TrendingUp className="h-5 w-5 text-scoring-excellent" /><div><p className="text-sm text-muted-foreground">Gross Margin</p><p className="text-2xl font-bold text-scoring-excellent">₹{totalMargin.toLocaleString()}</p></div></div></CardContent></Card>
      </div>

      {chartData.length > 0 && (
        <Card>
          <CardHeader><CardTitle>Top 10 — Revenue vs Cost</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                <XAxis dataKey="name" className="text-xs" stroke="hsl(var(--muted-foreground))" />
                <YAxis className="text-xs" stroke="hsl(var(--muted-foreground))" />
                <Tooltip contentStyle={{ backgroundColor: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: '8px' }} />
                <Legend />
                <Bar dataKey="Revenue" fill="hsl(var(--primary))" />
                <Bar dataKey="Cost" fill="hsl(var(--destructive))" />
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
                <TableHead>Product</TableHead>
                <TableHead className="text-right">Qty Sold</TableHead>
                <TableHead className="text-right">Revenue</TableHead>
                <TableHead className="text-right">Cost</TableHead>
                <TableHead className="text-right">Margin</TableHead>
                <TableHead className="text-right">Margin %</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">Loading…</TableCell></TableRow>
              ) : data.length === 0 ? (
                <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">No product sales found</TableCell></TableRow>
              ) : data.map(d => (
                <TableRow
                  key={d.item_id}
                  className="cursor-pointer hover:bg-muted/50"
                  onClick={() => clinicId && drill.open({
                    kind: 'stock_transactions',
                    title: `Movements — ${d.item_name}`,
                    filters: {
                      clinicId,
                      branchId: selectedBranchId || undefined,
                      dateFrom, dateTo,
                      extra: { inventory_item_id: d.item_id },
                    },
                  })}
                >
                  <TableCell className="font-medium">{d.item_name}</TableCell>
                  <TableCell className="text-right">{d.qty_sold}</TableCell>
                  <TableCell className="text-right">₹{d.revenue.toLocaleString()}</TableCell>
                  <TableCell className="text-right">₹{d.cost.toLocaleString()}</TableCell>
                  <TableCell className="text-right">₹{d.margin.toLocaleString()}</TableCell>
                  <TableCell className="text-right">
                    <span className={d.margin_pct >= 50 ? 'text-scoring-excellent' : d.margin_pct >= 30 ? 'text-scoring-good' : 'text-scoring-poor'}>
                      {d.margin_pct.toFixed(1)}%
                    </span>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
