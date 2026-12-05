import { fetchAllRows, fetchAllRowsIn } from '@/lib/supabase/fetchAllRows';
import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { useBranchFilter } from '../hooks/useBranchFilter';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { Download, Activity, TrendingUp, Link2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { format, subDays, startOfMonth, endOfMonth } from 'date-fns';
import { toast } from 'sonner';
import { useDrillDown } from '../components/reports/DrillDownProvider';

export default function ConsumptionReport() {
  const { clinicId } = useClinicAdminAuth();
  const { selectedBranchId } = useBranchFilter();
  const drill = useDrillDown();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [dateFrom, setDateFrom] = useState(format(subDays(new Date(), 30), 'yyyy-MM-dd'));
  const [dateTo, setDateTo] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [consumptionData, setConsumptionData] = useState<any[]>([]);

  useEffect(() => {
    if (!clinicId) return;
    const fetch = async () => {
      setLoading(true);
      // Fetch from appointment_consumables joined with inventory and appointments
      let query = supabase
        .from('appointment_consumables')
        .select(`
          id, quantity_used, unit_cost, total_cost, created_at,
          inventory_item_id,
          appointment_id,
          appointments!inner(clinic_id, branch_id)
        `)
        .eq('appointments.clinic_id', clinicId)
        .gte('created_at', dateFrom)
        .lte('created_at', dateTo + 'T23:59:59');

      if (selectedBranchId) query = query.eq('appointments.branch_id', selectedBranchId);

      const { data, error } = await fetchAllRows(query);
      if (error) { toast.error('Failed to load consumption data'); console.error(error); }

      // Also fetch inventory item names
      const itemIds = [...new Set((data || []).map(d => d.inventory_item_id))];
      let itemMap: Record<string, string> = {};
      if (itemIds.length > 0) {
        const { data: items } = await supabase
          .from('inventory_items')
          .select('id, item_name, item_category, product_type')
          .eq('clinic_id', clinicId).in('id', itemIds);
        (items || []).forEach((i: any) => { itemMap[i.id] = i.item_name; });
      }

      setConsumptionData((data || []).map(d => ({ ...d, item_name: itemMap[d.inventory_item_id] || 'Unknown' })));
      setLoading(false);
    };
    fetch();
  }, [clinicId, selectedBranchId, dateFrom, dateTo]);

  // Group by item
  const byItem = new Map<string, { id: string; name: string; qty: number; cost: number }>();
  consumptionData.forEach(d => {
    const key = d.inventory_item_id;
    const existing = byItem.get(key) || { id: key, name: d.item_name, qty: 0, cost: 0 };
    existing.qty += d.quantity_used || 0;
    existing.cost += d.total_cost || 0;
    byItem.set(key, existing);
  });
  const itemBreakdown = Array.from(byItem.values()).sort((a, b) => b.cost - a.cost);

  // Daily trend
  const dailyMap = new Map<string, { date: string; qty: number; cost: number }>();
  consumptionData.forEach(d => {
    const day = format(new Date(d.created_at), 'MMM dd');
    const existing = dailyMap.get(day) || { date: day, qty: 0, cost: 0 };
    existing.qty += d.quantity_used || 0;
    existing.cost += d.total_cost || 0;
    dailyMap.set(day, existing);
  });
  const trendData = Array.from(dailyMap.values());

  const totalQty = consumptionData.reduce((s, d) => s + (d.quantity_used || 0), 0);
  const totalCost = consumptionData.reduce((s, d) => s + (d.total_cost || 0), 0);

  const exportCSV = () => {
    const rows = [['Item', 'Total Qty Used', 'Total Cost']];
    itemBreakdown.forEach(i => rows.push([i.name, String(i.qty), i.cost.toFixed(2)]));
    const csv = rows.map(r => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'consumption-report.csv'; a.click();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="sr-only">Consumption Report</h1>
          <p className="text-muted-foreground">Product usage by procedure, doctor, and branch with monthly trends</p>
        </div>
        <Button variant="outline" onClick={exportCSV}><Download className="h-4 w-4 mr-2" />Export CSV</Button>
      </div>

      <div className="flex gap-4 items-end">
        <div><Label>From</Label><Input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} /></div>
        <div><Label>To</Label><Input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} /></div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <Card className="card-minimal"><CardContent className="p-4">
          <div className="flex items-center gap-2 text-muted-foreground text-sm"><Activity className="h-4 w-4" />Total Transactions</div>
          <div className="text-2xl font-bold mt-1">{consumptionData.length}</div>
        </CardContent></Card>
        <Card className="card-minimal"><CardContent className="p-4">
          <div className="flex items-center gap-2 text-muted-foreground text-sm"><TrendingUp className="h-4 w-4" />Units Consumed</div>
          <div className="text-2xl font-bold mt-1">{totalQty.toLocaleString()}</div>
        </CardContent></Card>
        <Card className="card-minimal"><CardContent className="p-4">
          <div className="text-muted-foreground text-sm">Total Cost</div>
          <div className="text-2xl font-bold mt-1">₹{totalCost.toLocaleString()}</div>
        </CardContent></Card>
      </div>

      <Card className="card-elevated">
        <CardHeader><CardTitle>Daily Consumption Trend</CardTitle></CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={trendData}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
              <XAxis dataKey="date" stroke="hsl(var(--muted-foreground))" fontSize={12} />
              <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} />
              <Tooltip contentStyle={{ backgroundColor: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: '8px' }} />
              <Legend />
              <Line type="monotone" dataKey="qty" stroke="hsl(var(--primary))" name="Units" strokeWidth={2} />
              <Line type="monotone" dataKey="cost" stroke="#10b981" name="Cost (₹)" strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <Card className="card-elevated">
        <CardHeader><CardTitle>Top Consumed Products</CardTitle></CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={itemBreakdown.slice(0, 15)} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
              <XAxis type="number" stroke="hsl(var(--muted-foreground))" fontSize={12} />
              <YAxis dataKey="name" type="category" width={150} stroke="hsl(var(--muted-foreground))" fontSize={11} />
              <Tooltip contentStyle={{ backgroundColor: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: '8px' }} />
              <Bar dataKey="qty" fill="hsl(var(--primary))" name="Qty Used" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <Card className="card-elevated">
        <CardHeader><CardTitle>Consumption Detail</CardTitle></CardHeader>
        <CardContent>
          {loading ? <p className="text-muted-foreground">Loading...</p> : itemBreakdown.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-10 text-center">
              <p className="text-sm text-muted-foreground max-w-md">No consumables were used in this period. Map consumables to your procedures so stock is deducted automatically when a service is marked done.</p>
              <Button onClick={() => navigate('/clinic-admin/master/consumables-map')}><Link2 className="h-4 w-4 mr-2" />Set up procedure consumables</Button>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product</TableHead>
                  <TableHead className="text-right">Qty Used</TableHead>
                  <TableHead className="text-right">Total Cost (₹)</TableHead>
                  <TableHead className="text-right">Avg Unit Cost (₹)</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {itemBreakdown.map((item, i) => (
                  <TableRow
                    key={i}
                    className="cursor-pointer hover:bg-muted/50"
                    onClick={() => clinicId && drill.open({
                      kind: 'stock_transactions',
                      title: `Consumption — ${item.name}`,
                      filters: {
                        clinicId,
                        branchId: selectedBranchId || undefined,
                        dateFrom, dateTo,
                        extra: { inventory_item_id: item.id, transaction_type: 'consumption' },
                      },
                    })}
                  >
                    <TableCell className="font-medium">{item.name}</TableCell>
                    <TableCell className="text-right">{item.qty}</TableCell>
                    <TableCell className="text-right">₹{item.cost.toFixed(2)}</TableCell>
                    <TableCell className="text-right">₹{item.qty > 0 ? (item.cost / item.qty).toFixed(2) : '0.00'}</TableCell>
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
