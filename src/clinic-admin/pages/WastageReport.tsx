import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { useBranchFilter } from '../hooks/useBranchFilter';
import { BranchSelect } from '../components/BranchSelect';
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { Download, Trash2, AlertTriangle, IndianRupee } from 'lucide-react';
import { format, subDays } from 'date-fns';
import { useDrillDown } from '../components/reports/DrillDownProvider';

const COLORS = ['hsl(var(--destructive))', '#f59e0b', '#8b5cf6', '#3b82f6', '#10b981'];

export default function WastageReport() {
  const { clinicId } = useClinicAdminAuth();
  const { selectedBranchId, setSelectedBranchId } = useBranchFilter();
  const drill = useDrillDown();
  const [dateFrom, setDateFrom] = useState(format(subDays(new Date(), 90), 'yyyy-MM-dd'));
  const [dateTo, setDateTo] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [writeoffs, setWriteoffs] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!clinicId) return;
    fetchData();
  }, [clinicId, selectedBranchId, dateFrom, dateTo]);

  const fetchData = async () => {
    if (!clinicId) return;
    setLoading(true);
    try {
      let query = supabase
        .from('inventory_writeoffs')
        .select('*, inventory_items(item_name, unit_of_measure, purchase_price)')
        .eq('clinic_id', clinicId)
        .gte('writeoff_date', dateFrom)
        .lte('writeoff_date', dateTo)
        .order('writeoff_date', { ascending: false });

      if (selectedBranchId) {
        query = query.eq('branch_id', selectedBranchId);
      }
      const { data, error } = await query;
      if (error) throw error;
      setWriteoffs(data || []);
    } catch (err) {
      console.error('Error fetching wastage:', err);
    } finally {
      setLoading(false);
    }
  };

  const totalValue = writeoffs.reduce((s, w) => s + (Number(w.total_value) || 0), 0);
  const totalQty = writeoffs.reduce((s, w) => s + (Number(w.quantity) || 0), 0);

  // Pie chart by writeoff type
  const byType = writeoffs.reduce((acc: Record<string, number>, w) => {
    const type = w.writeoff_type || 'other';
    acc[type] = (acc[type] || 0) + (Number(w.total_value) || 0);
    return acc;
  }, {});
  const pieData = Object.entries(byType).map(([name, value]) => ({ name, value }));

  // Monthly trend
  const byMonth: Record<string, number> = {};
  writeoffs.forEach(w => {
    const month = format(new Date(w.writeoff_date), 'MMM yy');
    byMonth[month] = (byMonth[month] || 0) + (Number(w.total_value) || 0);
  });
  const trendData = Object.entries(byMonth).map(([month, value]) => ({ month, value }));

  const exportCSV = () => {
    const header = 'Item,Type,Quantity,Unit Cost,Total Value,Date,Reason\n';
    const rows = writeoffs.map(w => `"${w.inventory_items?.item_name || ''}","${w.writeoff_type}",${w.quantity},${w.unit_cost},${w.total_value},"${w.writeoff_date}","${w.reason || ''}"`).join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `wastage-${dateFrom}-${dateTo}.csv`; a.click();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="sr-only">Wastage Report</h1>
          <p className="text-muted-foreground">Track inventory losses from expiry, damage, and write-offs</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <BranchSelect value={selectedBranchId} onChange={setSelectedBranchId} />
          <Input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} className="w-36" />
          <Input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} className="w-36" />
          <Button variant="outline" size="sm" onClick={exportCSV}><Download className="h-4 w-4 mr-1" />CSV</Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card><CardContent className="pt-6"><div className="flex items-center gap-2"><Trash2 className="h-5 w-5 text-destructive" /><div><p className="text-sm text-muted-foreground">Total Write-offs</p><p className="text-2xl font-bold">{writeoffs.length}</p></div></div></CardContent></Card>
        <Card><CardContent className="pt-6"><div className="flex items-center gap-2"><AlertTriangle className="h-5 w-5 text-destructive" /><div><p className="text-sm text-muted-foreground">Total Qty Lost</p><p className="text-2xl font-bold">{totalQty.toLocaleString()}</p></div></div></CardContent></Card>
        <Card><CardContent className="pt-6"><div className="flex items-center gap-2"><IndianRupee className="h-5 w-5 text-destructive" /><div><p className="text-sm text-muted-foreground">Total Value Lost</p><p className="text-2xl font-bold text-destructive">₹{totalValue.toLocaleString()}</p></div></div></CardContent></Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {pieData.length > 0 && (
          <Card>
            <CardHeader><CardTitle>By Write-off Type</CardTitle></CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={250}>
                <PieChart>
                  <Pie data={pieData} cx="50%" cy="50%" outerRadius={80} dataKey="value" label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}>
                    {pieData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Pie>
                  <Tooltip formatter={(val: number) => `₹${val.toLocaleString()}`} />
                </PieChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        )}
        {trendData.length > 0 && (
          <Card>
            <CardHeader><CardTitle>Monthly Wastage Trend</CardTitle></CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={trendData}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                  <XAxis dataKey="month" className="text-xs" stroke="hsl(var(--muted-foreground))" />
                  <YAxis className="text-xs" stroke="hsl(var(--muted-foreground))" />
                  <Tooltip contentStyle={{ backgroundColor: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: '8px' }} formatter={(val: number) => `₹${val.toLocaleString()}`} />
                  <Bar dataKey="value" fill="hsl(var(--destructive))" name="Value Lost" />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        )}
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Item</TableHead>
                <TableHead>Type</TableHead>
                <TableHead className="text-right">Qty</TableHead>
                <TableHead className="text-right">Value</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Reason</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">Loading…</TableCell></TableRow>
              ) : writeoffs.length === 0 ? (
                <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">No write-offs found</TableCell></TableRow>
              ) : writeoffs.map(w => (
                <TableRow
                  key={w.id}
                  className="cursor-pointer hover:bg-muted/50"
                  onClick={() => clinicId && w.inventory_item_id && drill.open({
                    kind: 'inventory_writeoffs',
                    title: `Write-offs — ${w.inventory_items?.item_name || 'Item'}`,
                    filters: {
                      clinicId,
                      branchId: selectedBranchId || undefined,
                      dateFrom, dateTo,
                      extra: { inventory_item_id: w.inventory_item_id },
                    },
                  })}
                >
                  <TableCell className="font-medium">{w.inventory_items?.item_name || '—'}</TableCell>
                  <TableCell><Badge variant="outline">{w.writeoff_type}</Badge></TableCell>
                  <TableCell className="text-right">{w.quantity}</TableCell>
                  <TableCell className="text-right text-destructive">₹{Number(w.total_value).toLocaleString()}</TableCell>
                  <TableCell>{format(new Date(w.writeoff_date), 'dd MMM yyyy')}</TableCell>
                  <TableCell className="max-w-[200px] truncate">{w.reason || '—'}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
