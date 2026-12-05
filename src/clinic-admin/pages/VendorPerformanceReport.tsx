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
import { Badge } from '@/components/ui/badge';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { Download, Building2, Star, Clock, TrendingUp } from 'lucide-react';
import { format, subDays, differenceInDays } from 'date-fns';
import { toast } from 'sonner';
import { useDrillDown } from '../components/reports/DrillDownProvider';

export default function VendorPerformanceReport() {
  const { clinicId } = useClinicAdminAuth();
  const { selectedBranchId } = useBranchFilter();
  const drill = useDrillDown();
  const [loading, setLoading] = useState(true);
  const [dateFrom, setDateFrom] = useState(format(subDays(new Date(), 180), 'yyyy-MM-dd'));
  const [dateTo, setDateTo] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [vendors, setVendors] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [grns, setGrns] = useState<any[]>([]);

  useEffect(() => {
    if (!clinicId) return;
    const fetch = async () => {
      setLoading(true);
      const [vendorRes, poRes, grnRes] = await Promise.all([
        supabase.from('vendors').select('id, vendor_name, vendor_rating, payment_terms, credit_limit').eq('clinic_id', clinicId).eq('is_active', true),
        fetchAllRows(supabase.from('purchase_orders').select('id, vendor_id, total_amount, status, po_date, expected_delivery_date').eq('clinic_id', clinicId).gte('po_date', dateFrom).lte('po_date', dateTo)),
        fetchAllRows(supabase.from('goods_received_notes').select('id, purchase_order_id, grn_date, inspection_status, created_at').eq('clinic_id', clinicId).gte('grn_date', dateFrom).lte('grn_date', dateTo)),
      ]);
      setVendors((vendorRes.data || []) as any[]);
      setOrders((poRes.data || []) as any[]);
      setGrns((grnRes.data || []) as any[]);
      setLoading(false);
    };
    fetch();
  }, [clinicId, selectedBranchId, dateFrom, dateTo]);

  // Build GRN lookup by PO
  const grnByPO = new Map<string, any[]>();
  grns.forEach(g => {
    const arr = grnByPO.get(g.purchase_order_id) || [];
    arr.push(g);
    grnByPO.set(g.purchase_order_id, arr);
  });

  // Calculate metrics per vendor
  const vendorMetrics = vendors.map(v => {
    const vOrders = orders.filter(o => o.vendor_id === v.id);
    const totalPOs = vOrders.length;
    const totalSpend = vOrders.reduce((s, o) => s + (o.total_amount || 0), 0);
    
    // Delivery performance
    let onTimeCount = 0;
    let lateCount = 0;
    let totalDelay = 0;
    let deliveredCount = 0;
    
    vOrders.forEach(o => {
      const poGrns = grnByPO.get(o.id) || [];
      if (poGrns.length > 0 && o.expected_delivery_date) {
        deliveredCount++;
        const firstGrn = poGrns[0];
        const delay = differenceInDays(new Date(firstGrn.grn_date), new Date(o.expected_delivery_date));
        if (delay <= 0) onTimeCount++; else { lateCount++; totalDelay += delay; }
      }
    });
    
    const onTimeRate = deliveredCount > 0 ? (onTimeCount / deliveredCount * 100) : 0;
    const avgDelay = lateCount > 0 ? (totalDelay / lateCount) : 0;
    
    // Quality: check GRN quality_status
    const allGrns = vOrders.flatMap(o => grnByPO.get(o.id) || []);
    const qualityIssues = allGrns.filter(g => g.inspection_status === 'rejected' || g.inspection_status === 'partial').length;
    const qualityRate = allGrns.length > 0 ? ((allGrns.length - qualityIssues) / allGrns.length * 100) : 100;
    
    // Overall reliability score (simple weighted average)
    const reliability = (onTimeRate * 0.5 + qualityRate * 0.5);
    
    return {
      ...v,
      totalPOs,
      totalSpend,
      onTimeRate,
      avgDelay,
      qualityRate,
      qualityIssues,
      reliability,
    };
  }).filter(v => v.totalPOs > 0).sort((a, b) => b.reliability - a.reliability);

  const chartData = vendorMetrics.slice(0, 10).map(v => ({
    name: v.vendor_name.length > 15 ? v.vendor_name.slice(0, 15) + '…' : v.vendor_name,
    onTime: Math.round(v.onTimeRate),
    quality: Math.round(v.qualityRate),
    reliability: Math.round(v.reliability),
  }));

  const getScoreBadge = (score: number) => {
    if (score >= 85) return <Badge className="bg-scoring-excellent text-white">{score.toFixed(0)}%</Badge>;
    if (score >= 70) return <Badge className="bg-scoring-good text-white">{score.toFixed(0)}%</Badge>;
    if (score >= 50) return <Badge className="bg-scoring-average text-white">{score.toFixed(0)}%</Badge>;
    return <Badge className="bg-scoring-poor text-white">{score.toFixed(0)}%</Badge>;
  };

  const exportCSV = () => {
    const rows = [['Vendor', 'POs', 'Total Spend', 'On-Time %', 'Avg Delay Days', 'Quality %', 'Reliability %']];
    vendorMetrics.forEach(v => rows.push([v.vendor_name, v.totalPOs, v.totalSpend.toFixed(2), v.onTimeRate.toFixed(1), v.avgDelay.toFixed(1), v.qualityRate.toFixed(1), v.reliability.toFixed(1)]));
    const csv = rows.map(r => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'vendor-performance.csv'; a.click();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="sr-only">Vendor Performance Report</h1>
          <p className="text-muted-foreground">Delivery metrics, quality tracking, and vendor reliability scores</p>
        </div>
        <Button variant="outline" onClick={exportCSV}><Download className="h-4 w-4 mr-2" />Export CSV</Button>
      </div>

      <div className="flex gap-4 items-end">
        <div><Label>From</Label><Input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} /></div>
        <div><Label>To</Label><Input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} /></div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="card-minimal"><CardContent className="p-4">
          <div className="flex items-center gap-2 text-muted-foreground text-sm"><Building2 className="h-4 w-4" />Active Vendors</div>
          <div className="text-2xl font-bold mt-1">{vendorMetrics.length}</div>
        </CardContent></Card>
        <Card className="card-minimal"><CardContent className="p-4">
          <div className="flex items-center gap-2 text-muted-foreground text-sm"><TrendingUp className="h-4 w-4" />Total Spend</div>
          <div className="text-2xl font-bold mt-1">₹{vendorMetrics.reduce((s, v) => s + v.totalSpend, 0).toLocaleString()}</div>
        </CardContent></Card>
        <Card className="card-minimal"><CardContent className="p-4">
          <div className="flex items-center gap-2 text-muted-foreground text-sm"><Clock className="h-4 w-4" />Avg On-Time</div>
          <div className="text-2xl font-bold mt-1">{vendorMetrics.length > 0 ? (vendorMetrics.reduce((s, v) => s + v.onTimeRate, 0) / vendorMetrics.length).toFixed(0) : 0}%</div>
        </CardContent></Card>
        <Card className="card-minimal"><CardContent className="p-4">
          <div className="flex items-center gap-2 text-muted-foreground text-sm"><Star className="h-4 w-4" />Avg Quality</div>
          <div className="text-2xl font-bold mt-1">{vendorMetrics.length > 0 ? (vendorMetrics.reduce((s, v) => s + v.qualityRate, 0) / vendorMetrics.length).toFixed(0) : 0}%</div>
        </CardContent></Card>
      </div>

      <Card className="card-elevated">
        <CardHeader><CardTitle>Performance Comparison</CardTitle></CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
              <XAxis dataKey="name" stroke="hsl(var(--muted-foreground))" fontSize={11} />
              <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} domain={[0, 100]} />
              <Tooltip contentStyle={{ backgroundColor: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: '8px' }} />
              <Legend />
              <Bar dataKey="onTime" fill="#10b981" name="On-Time %" radius={[4, 4, 0, 0]} />
              <Bar dataKey="quality" fill="#3b82f6" name="Quality %" radius={[4, 4, 0, 0]} />
              <Bar dataKey="reliability" fill="hsl(var(--primary))" name="Reliability %" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <Card className="card-elevated">
        <CardHeader><CardTitle>Vendor Scorecard</CardTitle></CardHeader>
        <CardContent>
          {loading ? <p className="text-muted-foreground">Loading...</p> : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Vendor</TableHead>
                  <TableHead className="text-right">POs</TableHead>
                  <TableHead className="text-right">Spend (₹)</TableHead>
                  <TableHead className="text-center">On-Time</TableHead>
                  <TableHead className="text-right">Avg Delay</TableHead>
                  <TableHead className="text-center">Quality</TableHead>
                  <TableHead className="text-center">Reliability</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {vendorMetrics.map((v, i) => (
                  <TableRow
                    key={i}
                    className="cursor-pointer hover:bg-muted/50"
                    onClick={() => clinicId && drill.open({
                      kind: 'purchase_orders',
                      title: `POs — ${v.vendor_name}`,
                      filters: {
                        clinicId,
                        branchId: selectedBranchId || undefined,
                        dateFrom, dateTo,
                        vendorId: v.id,
                      },
                    })}
                  >
                    <TableCell className="font-medium">{v.vendor_name}</TableCell>
                    <TableCell className="text-right">{v.totalPOs}</TableCell>
                    <TableCell className="text-right">₹{v.totalSpend.toLocaleString()}</TableCell>
                    <TableCell className="text-center">{getScoreBadge(v.onTimeRate)}</TableCell>
                    <TableCell className="text-right">{v.avgDelay > 0 ? `${v.avgDelay.toFixed(1)} days` : '-'}</TableCell>
                    <TableCell className="text-center">{getScoreBadge(v.qualityRate)}</TableCell>
                    <TableCell className="text-center">{getScoreBadge(v.reliability)}</TableCell>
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
