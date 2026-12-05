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
import { Download, IndianRupee, TrendingUp, AlertTriangle, Link2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { format, subDays } from 'date-fns';
import { useDrillDown } from '../components/reports/DrillDownProvider';
import { fetchAllRows, fetchAllRowsIn } from '@/lib/supabase/fetchAllRows';

interface ProcedureCost {
  procedure_id: string;
  procedure_name: string;
  total_revenue: number;
  total_consumable_cost: number;
  margin: number;
  margin_pct: number;
  times_performed: number;
  has_mapping: boolean;
}

export default function ProcedureCostingReport() {
  const { clinicId } = useClinicAdminAuth();
  const { selectedBranchId, setSelectedBranchId } = useBranchFilter();
  const drill = useDrillDown();
  const navigate = useNavigate();
  const [dateFrom, setDateFrom] = useState(format(subDays(new Date(), 30), 'yyyy-MM-dd'));
  const [dateTo, setDateTo] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [data, setData] = useState<ProcedureCost[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!clinicId) return;
    fetchData();
  }, [clinicId, selectedBranchId, dateFrom, dateTo]);

  const fetchData = async () => {
    if (!clinicId) return;
    setLoading(true);
    try {
      // Get procedures with consumable mappings
      const { data: procedures } = await supabase
        .from('clinic_procedures' as any)
        .select('id, procedure_name')
        .eq('clinic_id', clinicId)
        .eq('is_active', true);

      // Get consumable mappings (table has no clinic_id — scope by this clinic's procedures)
      const procIds = ((procedures || []) as any[]).map((p: any) => p.id);
      let mappings: any[] = [];
      for (let i = 0; i < procIds.length; i += 200) {
        const { data: chunk } = await (supabase as any)
          .from('procedure_consumables_map')
          .select('procedure_id, inventory_item_id, default_quantity, inventory_items(purchase_price, item_name)')
          .in('procedure_id', procIds.slice(i, i + 200));
        mappings = mappings.concat(chunk || []);
      }

      // Get invoice items for revenue — simple query without joins to avoid type issues
      const { data: allInvoices, error: invoiceError } = await fetchAllRows(supabase
        .from('invoices')
        .select('id')
        .eq('clinic_id', clinicId)
        .gte('invoice_date', dateFrom)
        .lte('invoice_date', dateTo)
        .eq(selectedBranchId ? 'branch_id' : 'clinic_id', selectedBranchId || clinicId).order('id'));
      if (invoiceError) throw invoiceError;
      
      const invoiceIds = (allInvoices || []).map((inv: any) => inv.id);
      let invoiceItems: any[] = [];
      if (invoiceIds.length > 0) {
        const { data: items, error: itemError } = await fetchAllRowsIn(ids => supabase
          .from('invoice_items')
          .select('ref_id, item_id, total_amount, quantity')
          .in('invoice_id', ids)
          .eq('item_type', 'procedure').order('id'), invoiceIds);
        if (itemError) throw itemError;
        invoiceItems = items || [];
      }

      // Build procedure cost data
      const procMap = new Map<string, ProcedureCost>();

      ((procedures || []) as any[]).forEach((p: any) => {
        procMap.set(p.id, {
          procedure_id: p.id,
          procedure_name: p.procedure_name,
          total_revenue: 0,
          total_consumable_cost: 0,
          margin: 0,
          margin_pct: 0,
          times_performed: 0,
          has_mapping: false,
        });
      });

      // Aggregate revenue
      (invoiceItems || []).forEach((item: any) => {
        const entry = procMap.get(item.ref_id || item.item_id);
        if (entry) {
          entry.total_revenue += Number(item.total_amount) || 0;
          entry.times_performed += 1;
        }
      });

      // Calculate consumable cost per procedure
      const costPerProc = new Map<string, number>();
      (mappings || []).forEach((m: any) => {
        const costPrice = m.inventory_items?.purchase_price || 0;
        const qty = Number(m.default_quantity) || 1;
        const prev = costPerProc.get(m.procedure_id) || 0;
        costPerProc.set(m.procedure_id, prev + (costPrice * qty));
        const e = procMap.get(m.procedure_id); if (e) e.has_mapping = true;
      });

      procMap.forEach((entry) => {
        const unitCost = costPerProc.get(entry.procedure_id) || 0;
        entry.total_consumable_cost = unitCost * entry.times_performed;
        entry.margin = entry.total_revenue - entry.total_consumable_cost;
        entry.margin_pct = entry.total_revenue > 0 ? (entry.margin / entry.total_revenue) * 100 : 0;
      });

      const result = Array.from(procMap.values())
        .filter(p => p.times_performed > 0)
        .sort((a, b) => b.total_revenue - a.total_revenue);

      setData(result);
    } catch (err) {
      console.error('Error fetching procedure costing:', err);
    } finally {
      setLoading(false);
    }
  };

  const totalRevenue = data.reduce((s, d) => s + d.total_revenue, 0);
  const totalCost = data.reduce((s, d) => s + d.total_consumable_cost, 0);
  const totalMargin = totalRevenue - totalCost;
  const avgMarginPct = totalRevenue > 0 ? (totalMargin / totalRevenue) * 100 : 0;

  const chartData = data.slice(0, 10).map(d => ({
    name: d.procedure_name.length > 20 ? d.procedure_name.slice(0, 20) + '…' : d.procedure_name,
    Revenue: d.total_revenue,
    Cost: d.total_consumable_cost,
  }));

  const exportCSV = () => {
    const header = 'Procedure,Revenue,Consumable Cost,Margin,Margin %,Times Performed\n';
    const rows = data.map(d => `"${d.procedure_name}",${d.total_revenue},${d.total_consumable_cost},${d.margin},${d.margin_pct.toFixed(1)},${d.times_performed}`).join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `procedure-costing-${dateFrom}-${dateTo}.csv`; a.click();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="sr-only">Procedure Costing Report</h1>
          <p className="text-muted-foreground">Consumable cost vs revenue per procedure</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <BranchSelect value={selectedBranchId} onChange={setSelectedBranchId} />
          <Input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} className="w-36" />
          <Input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} className="w-36" />
          <Button variant="outline" size="sm" onClick={exportCSV}><Download className="h-4 w-4 mr-1" />CSV</Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card><CardContent className="pt-6"><div className="flex items-center gap-2"><IndianRupee className="h-5 w-5 text-muted-foreground" /><div><p className="text-sm text-muted-foreground">Total Revenue</p><p className="text-2xl font-bold">₹{totalRevenue.toLocaleString()}</p></div></div></CardContent></Card>
        <Card><CardContent className="pt-6"><div className="flex items-center gap-2"><AlertTriangle className="h-5 w-5 text-muted-foreground" /><div><p className="text-sm text-muted-foreground">Total Consumable Cost</p><p className="text-2xl font-bold">₹{totalCost.toLocaleString()}</p></div></div></CardContent></Card>
        <Card><CardContent className="pt-6"><div className="flex items-center gap-2"><TrendingUp className="h-5 w-5 text-muted-foreground" /><div><p className="text-sm text-muted-foreground">Net Margin</p><p className="text-2xl font-bold">₹{totalMargin.toLocaleString()}</p></div></div></CardContent></Card>
        <Card><CardContent className="pt-6"><div className="flex items-center gap-2"><TrendingUp className="h-5 w-5 text-muted-foreground" /><div><p className="text-sm text-muted-foreground">Avg Margin %</p><p className="text-2xl font-bold">{avgMarginPct.toFixed(1)}%</p></div></div></CardContent></Card>
      </div>

      {chartData.length > 0 && (
        <Card>
          <CardHeader><CardTitle>Top 10 — Revenue vs Consumable Cost</CardTitle></CardHeader>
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
                <TableHead>Procedure</TableHead>
                <TableHead className="text-right">Times</TableHead>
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
                <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">No data for this period</TableCell></TableRow>
              ) : data.map(d => (
                <TableRow
                  key={d.procedure_id}
                  className="cursor-pointer hover:bg-muted/50"
                  onClick={() => drill.open({
                    kind: 'procedure_bookings',
                    title: `Bookings — ${d.procedure_name}`,
                    filters: { clinicId: clinicId!, branchId: selectedBranchId || undefined, procedureId: d.procedure_id, dateFrom, dateTo },
                  })}
                >
                  <TableCell className="font-medium">
                    <div className="flex flex-wrap items-center gap-2">
                      <span>{d.procedure_name}</span>
                      {!d.has_mapping && (
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); navigate('/clinic-admin/master/consumables-map'); }}
                          className="inline-flex items-center gap-1 rounded-full border border-scoring-average/40 bg-scoring-average/10 px-2 py-0.5 text-[11px] font-medium text-scoring-average hover:bg-scoring-average/20"
                        >
                          <Link2 className="h-3 w-3" /> No consumables mapped — Map now
                        </button>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-right">{d.times_performed}</TableCell>
                  <TableCell className="text-right">₹{d.total_revenue.toLocaleString()}</TableCell>
                  <TableCell className="text-right">₹{d.total_consumable_cost.toLocaleString()}</TableCell>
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
