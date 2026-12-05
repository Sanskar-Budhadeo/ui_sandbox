import { FinanceKpiGrid, inr, pct } from "@/clinic-admin/components/reports/FinanceKpiGrid";
import { useState, useEffect } from 'react';
import { useClinic } from '@/hooks/useClinic';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Download, Receipt, TrendingUp } from 'lucide-react';
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { format, startOfMonth, endOfMonth, parseISO } from 'date-fns';
import { useBranchFilter } from '../hooks/useBranchFilter';
import { useDoctorNameResolver } from '@/hooks/useDoctorNameResolver';
import { useDrillDown } from '../components/reports/DrillDownProvider';

interface DailyTicket {
  date: string;
  invoices: number;
  totalRevenue: number;
  avgTicket: number;
}

interface DoctorTicket {
  doctorId: string;
  doctorName: string;
  invoices: number;
  totalRevenue: number;
  avgTicket: number;
}

export default function AverageTicketSizeReport() {
  const { clinic } = useClinic();
  const { selectedBranchId } = useBranchFilter();
  const { resolve: resolveDoctor } = useDoctorNameResolver(clinic?.id);
  const drill = useDrillDown();
  const [loading, setLoading] = useState(true);
  const [dailyData, setDailyData] = useState<DailyTicket[]>([]);
  const [doctorData, setDoctorData] = useState<DoctorTicket[]>([]);
  const [overallAvg, setOverallAvg] = useState(0);
  const [dateRange, setDateRange] = useState({
    from: format(startOfMonth(new Date()), 'yyyy-MM-dd'),
    to: format(endOfMonth(new Date()), 'yyyy-MM-dd'),
  });

  useEffect(() => {
    if (clinic?.id) fetchData();
  }, [clinic?.id, dateRange, selectedBranchId]);

  const fetchData = async () => {
    if (!clinic?.id) return;
    setLoading(true);
    try {
      let query = supabase
        .from('invoices')
        .select('id, invoice_date, total_amount, doctor_id')
        .eq('clinic_id', clinic.id)
        .gte('invoice_date', dateRange.from)
        .lte('invoice_date', dateRange.to);

      if (selectedBranchId) query = (query as any).eq('branch_id', selectedBranchId);
      const { data: invoices } = await query;

      if (!invoices?.length) { setDailyData([]); setDoctorData([]); setOverallAvg(0); return; }

      // Daily
      const dayMap = new Map<string, { count: number; total: number }>();
      invoices.forEach(inv => {
        const d = inv.invoice_date;
        const e = dayMap.get(d) || { count: 0, total: 0 };
        e.count++;
        e.total += inv.total_amount || 0;
        dayMap.set(d, e);
      });
      const daily = Array.from(dayMap.entries()).map(([date, d]) => ({
        date: format(parseISO(date), 'dd MMM'),
        invoices: d.count,
        totalRevenue: d.total,
        avgTicket: d.count > 0 ? d.total / d.count : 0,
      })).sort((a, b) => a.date.localeCompare(b.date));
      setDailyData(daily);

      // Doctor breakdown (names resolved via shared hook)
      const docMap = new Map<string, { count: number; total: number }>();
      invoices.forEach(inv => {
        if (!inv.doctor_id) return;
        const e = docMap.get(inv.doctor_id) || { count: 0, total: 0 };
        e.count++;
        e.total += inv.total_amount || 0;
        docMap.set(inv.doctor_id, e);
      });
      setDoctorData(Array.from(docMap.entries()).map(([id, d]) => ({
        doctorId: id,
        doctorName: resolveDoctor(id),
        invoices: d.count,
        totalRevenue: d.total,
        avgTicket: d.count > 0 ? d.total / d.count : 0,
      })).sort((a, b) => b.avgTicket - a.avgTicket));

      const totalRev = invoices.reduce((s, i) => s + (i.total_amount || 0), 0);
      setOverallAvg(invoices.length > 0 ? totalRev / invoices.length : 0);
    } catch (e) {
      console.error('Avg ticket size error:', e);
    } finally {
      setLoading(false);
    }
  };

  const exportCSV = () => {
    const headers = 'Date,Invoices,Revenue,Avg Ticket';
    const rows = dailyData.map(d => `${d.date},${d.invoices},${d.totalRevenue.toFixed(2)},${d.avgTicket.toFixed(2)}`);
    const blob = new Blob([[headers, ...rows].join('\n')], { type: 'text/csv' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `avg_ticket_${dateRange.from}.csv`; a.click();
  };

  if (loading) return <div className="flex items-center justify-center min-h-[400px]"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" /></div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div><h1 className="sr-only">Average Ticket Size</h1><p className="text-muted-foreground">Revenue per invoice analysis</p></div>
        <Button variant="outline" onClick={exportCSV}><Download className="h-4 w-4 mr-2" />Export</Button>
      </div>

      <Card><CardContent className="pt-4"><div className="flex items-end gap-4">
        <div><Label className="text-xs">From</Label><Input type="date" value={dateRange.from} onChange={e => setDateRange({ ...dateRange, from: e.target.value })} className="w-40" /></div>
        <div><Label className="text-xs">To</Label><Input type="date" value={dateRange.to} onChange={e => setDateRange({ ...dateRange, to: e.target.value })} className="w-40" /></div>
      </div></CardContent></Card>

      <FinanceKpiGrid title="Bill value" cols={3} items={[
        { label: 'Invoices', value: dailyData.reduce((s, d) => s + d.invoices, 0) },
        { label: 'Total revenue', value: inr(dailyData.reduce((s, d) => s + d.totalRevenue, 0)), tone: 'positive' },
        { label: 'Average bill', value: inr(overallAvg), hint: 'Revenue ÷ invoices' },
      ]} />

      {dailyData.length > 0 && (
        <Card>
          <CardHeader><CardTitle>Daily Avg Ticket Trend</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={dailyData}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                <XAxis dataKey="date" stroke="hsl(var(--muted-foreground))" className="text-xs" />
                <YAxis stroke="hsl(var(--muted-foreground))" />
                <Tooltip contentStyle={{ backgroundColor: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: '8px' }} formatter={(v: number) => `₹${v.toFixed(0)}`} />
                <Line type="monotone" dataKey="avgTicket" stroke="#3b82f6" strokeWidth={2} name="Avg Ticket" dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}

      {doctorData.length > 0 && (
        <Card>
          <CardHeader><CardTitle>By Doctor</CardTitle></CardHeader>
          <Table>
            <TableHeader><TableRow>
              <TableHead>Doctor</TableHead><TableHead className="text-right">Invoices</TableHead><TableHead className="text-right">Revenue</TableHead><TableHead className="text-right">Avg Ticket</TableHead>
            </TableRow></TableHeader>
            <TableBody>
              {doctorData.map(d => (
                <TableRow
                  key={d.doctorId}
                  className="cursor-pointer hover:bg-muted/50"
                  onClick={() => drill.open({
                    kind: 'invoices',
                    title: `Invoices • ${d.doctorName}`,
                    subtitle: `${d.invoices} invoices • ₹${d.totalRevenue.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`,
                    filters: {
                      clinicId: clinic!.id,
                      branchId: selectedBranchId ?? null,
                      dateFrom: dateRange.from,
                      dateTo: dateRange.to,
                      doctorId: d.doctorId,
                    },
                  })}
                >
                  <TableCell className="font-medium">{d.doctorName}</TableCell>
                  <TableCell className="text-right">{d.invoices}</TableCell>
                  <TableCell className="text-right">₹{d.totalRevenue.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</TableCell>
                  <TableCell className="text-right font-semibold">₹{d.avgTicket.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  );
}
