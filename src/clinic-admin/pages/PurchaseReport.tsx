import { fetchAllRows } from '@/lib/supabase/fetchAllRows';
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
import { Download, ShoppingCart, TrendingUp, Building2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { format, subDays } from 'date-fns';
import { toast } from 'sonner';
import { useDrillDown } from '../components/reports/DrillDownProvider';

export default function PurchaseReport() {
  const { clinicId } = useClinicAdminAuth();
  const { selectedBranchId } = useBranchFilter();
  const drill = useDrillDown();
  const [loading, setLoading] = useState(true);
  const [dateFrom, setDateFrom] = useState(format(subDays(new Date(), 90), 'yyyy-MM-dd'));
  const [dateTo, setDateTo] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [orders, setOrders] = useState<any[]>([]);

  useEffect(() => {
    if (!clinicId) return;
    const fetch = async () => {
      setLoading(true);
      let query = supabase
        .from('purchase_orders')
        .select('id, po_number, vendor_id, total_amount, status, po_date, expected_delivery_date, created_at')
        .eq('clinic_id', clinicId)
        .gte('po_date', dateFrom)
        .lte('po_date', dateTo);
      if (selectedBranchId) query = query.eq('branch_id', selectedBranchId);
      const { data, error } = await fetchAllRows(query.order('po_date', { ascending: false }));
      if (error) { toast.error('Failed to load purchase data'); console.error(error); }

      // Fetch vendor names
      const vendorIds = [...new Set((data || []).map((d: any) => d.vendor_id).filter(Boolean))];
      let vendorMap: Record<string, string> = {};
      if (vendorIds.length > 0) {
        const { data: vendors } = await supabase.from('vendors').select('id, vendor_name').in('id', vendorIds);
        (vendors || []).forEach((v: any) => { vendorMap[v.id] = v.vendor_name; });
      }

      setOrders((data || []).map((d: any) => ({ ...d, vendor_name: vendorMap[d.vendor_id] || 'Unknown' })));
      setLoading(false);
    };
    fetch();
  }, [clinicId, selectedBranchId, dateFrom, dateTo]);

  const totalPOs = orders.length;
  const totalSpend = orders.reduce((s, o) => s + (o.total_amount || 0), 0);
  const _approvedPOs = orders.filter(o => o.status === 'approved' || o.status === 'received').length;

  // Vendor breakdown
  const vendorMap = new Map<string, { id: string; name: string; count: number; spend: number }>();
  orders.forEach(o => {
    const existing = vendorMap.get(o.vendor_id) || { id: o.vendor_id, name: o.vendor_name, count: 0, spend: 0 };
    existing.count += 1;
    existing.spend += o.total_amount || 0;
    vendorMap.set(o.vendor_id, existing);
  });
  const vendorData = Array.from(vendorMap.values()).sort((a, b) => b.spend - a.spend);

  // Monthly trend
  const monthMap = new Map<string, { month: string; spend: number; count: number }>();
  orders.forEach(o => {
    const month = format(new Date(o.po_date), 'MMM yyyy');
    const existing = monthMap.get(month) || { month, spend: 0, count: 0 };
    existing.spend += o.total_amount || 0;
    existing.count += 1;
    monthMap.set(month, existing);
  });
  const trendData = Array.from(monthMap.values());

  const exportCSV = () => {
    const rows = [['PO Number', 'Vendor', 'Amount', 'Status', 'PO Date']];
    orders.forEach(o => rows.push([o.po_number || '', o.vendor_name, o.total_amount || 0, o.status, o.po_date]));
    const csv = rows.map(r => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'purchase-report.csv'; a.click();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="sr-only">Purchase Report</h1>
          <p className="text-muted-foreground">Vendor-wise purchases, monthly trends, and top purchased products</p>
        </div>
        <Button variant="outline" onClick={exportCSV}><Download className="h-4 w-4 mr-2" />Export CSV</Button>
      </div>

      <div className="flex gap-4 items-end">
        <div><Label>From</Label><Input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} /></div>
        <div><Label>To</Label><Input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} /></div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <Card className="card-minimal"><CardContent className="p-4">
          <div className="flex items-center gap-2 text-muted-foreground text-sm"><ShoppingCart className="h-4 w-4" />Total POs</div>
          <div className="text-2xl font-bold mt-1">{totalPOs}</div>
        </CardContent></Card>
        <Card className="card-minimal"><CardContent className="p-4">
          <div className="flex items-center gap-2 text-muted-foreground text-sm"><TrendingUp className="h-4 w-4" />Total Spend</div>
          <div className="text-2xl font-bold mt-1">₹{totalSpend.toLocaleString()}</div>
        </CardContent></Card>
        <Card className="card-minimal"><CardContent className="p-4">
          <div className="flex items-center gap-2 text-muted-foreground text-sm"><Building2 className="h-4 w-4" />Vendors Used</div>
          <div className="text-2xl font-bold mt-1">{vendorData.length}</div>
        </CardContent></Card>
      </div>

      <Card className="card-elevated">
        <CardHeader><CardTitle>Monthly Purchase Trend</CardTitle></CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={trendData}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
              <XAxis dataKey="month" stroke="hsl(var(--muted-foreground))" fontSize={12} />
              <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} />
              <Tooltip contentStyle={{ backgroundColor: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: '8px' }} />
              <Legend />
              <Bar dataKey="spend" fill="hsl(var(--primary))" name="Spend (₹)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <Card className="card-elevated">
        <CardHeader><CardTitle>Vendor-wise Purchases</CardTitle></CardHeader>
        <CardContent>
          {loading ? <p className="text-muted-foreground">Loading...</p> : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Vendor</TableHead>
                  <TableHead className="text-right">PO Count</TableHead>
                  <TableHead className="text-right">Total Spend (₹)</TableHead>
                  <TableHead className="text-right">Avg PO Value (₹)</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {vendorData.map((v, i) => (
                  <TableRow
                    key={i}
                    className="cursor-pointer hover:bg-muted/50"
                    onClick={() => clinicId && drill.open({
                      kind: 'purchase_orders',
                      title: `Purchase orders — ${v.name}`,
                      filters: {
                        clinicId,
                        branchId: selectedBranchId || undefined,
                        dateFrom, dateTo,
                        vendorId: v.id,
                      },
                    })}
                  >
                    <TableCell className="font-medium">{v.name}</TableCell>
                    <TableCell className="text-right">{v.count}</TableCell>
                    <TableCell className="text-right">₹{v.spend.toLocaleString()}</TableCell>
                    <TableCell className="text-right">₹{(v.spend / v.count).toFixed(0)}</TableCell>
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
