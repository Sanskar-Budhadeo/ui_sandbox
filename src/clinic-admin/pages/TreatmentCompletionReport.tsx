import { useState, useEffect } from 'react';
import { useClinic } from '@/hooks/useClinic';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Download, CheckCircle } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { format, startOfMonth, endOfMonth } from 'date-fns';
import { useBranchFilter } from '../hooks/useBranchFilter';
import { useDrillDown } from '../components/reports/DrillDownProvider';
import { toast } from 'sonner';
import { fetchAllRows, fetchAllRowsIn } from '@/lib/supabase/fetchAllRows';

interface TreatmentCompletion {
  procedureName: string;
  totalBooked: number;
  completed: number;
  cancelled: number;
  noShow: number;
  inProgress: number;
  completionRate: number;
  performedBy: string;
  soldBy: string;
}

export default function TreatmentCompletionReport() {
  const { clinic } = useClinic();
  const { selectedBranchId } = useBranchFilter();
  const drill = useDrillDown();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<TreatmentCompletion[]>([]);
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
      // Scope on the server: the old join named a column that does not exist and
      // pulled every clinic's sessions, so the report was slow and empty.
      let query = supabase
        .from('procedure_sessions')
        .select('id, status, therapist_id, therapist_name, completed_by, procedure_bookings!inner(id, branch_id, appointment_id, clinic_procedures(procedure_name))')
        .eq('clinic_id', clinic.id)
        .gte('scheduled_date', dateRange.from)
        .lte('scheduled_date', dateRange.to)
        .order('id');
      if (selectedBranchId) query = query.eq('procedure_bookings.branch_id', selectedBranchId);
      const { data: sessions, error } = await fetchAllRows(query);
      if (error) throw error;
      const filtered: any[] = sessions || [];

      // Sellers come from the bills linked to each booking's visit.
      const apptIds = [...new Set(filtered.map((s) => s.procedure_bookings?.appointment_id).filter(Boolean))];
      const { data: bills } = apptIds.length
        ? await fetchAllRowsIn((ids) => supabase.from('invoices').select('token_id, sold_by_user_id, invoice_items(sold_by)').eq('clinic_id', clinic.id).neq('status', 'cancelled').in('token_id', ids), apptIds)
        : { data: [] as any[] };
      const sellersByAppt = new Map<string, Set<string>>();
      (bills || []).forEach((b: any) => {
        const set = sellersByAppt.get(b.token_id) || new Set<string>();
        [b.sold_by_user_id, ...((b.invoice_items || []).map((it: any) => it.sold_by))].filter(Boolean).forEach((id: string) => set.add(id));
        sellersByAppt.set(b.token_id, set);
      });
      const personIds = new Set<string>();
      filtered.forEach((s) => { if (s.therapist_id) personIds.add(s.therapist_id); if (s.completed_by) personIds.add(s.completed_by); });
      sellersByAppt.forEach((set) => set.forEach((id) => personIds.add(id)));
      const { data: profs } = personIds.size
        ? await fetchAllRowsIn((ids) => supabase.from('profiles').select('id, full_name').in('id', ids), [...personIds])
        : { data: [] as any[] };
      const names = new Map<string, string>((profs || []).map((p: any) => [p.id, p.full_name || 'Staff']));

      const procedureMap = new Map<string, TreatmentCompletion>();
      const performers = new Map<string, Set<string>>();
      const sellers = new Map<string, Set<string>>();
      filtered.forEach((s: any) => {
        const name = s.procedure_bookings?.clinic_procedures?.procedure_name || 'Unknown';
        const existing = procedureMap.get(name) || { procedureName: name, totalBooked: 0, completed: 0, cancelled: 0, noShow: 0, inProgress: 0, completionRate: 0, performedBy: '', soldBy: '' };
        existing.totalBooked++;
        if (s.status === 'completed') existing.completed++;
        else if (s.status === 'cancelled') existing.cancelled++;
        else if (s.status === 'no_show') existing.noShow++;
        else existing.inProgress++;
        existing.completionRate = existing.totalBooked > 0 ? (existing.completed / existing.totalBooked) * 100 : 0;
        const perf = s.therapist_name || names.get(s.therapist_id) || names.get(s.completed_by);
        if (perf) { const set = performers.get(name) || new Set(); set.add(perf); performers.set(name, set); }
        const sold = sellersByAppt.get(s.procedure_bookings?.appointment_id);
        if (sold) { const set = sellers.get(name) || new Set(); sold.forEach((id) => names.get(id) && set.add(names.get(id)!)); sellers.set(name, set); }
        procedureMap.set(name, existing);
      });
      procedureMap.forEach((v, k) => {
        v.performedBy = [...(performers.get(k) || [])].join(', ');
        v.soldBy = [...(sellers.get(k) || [])].join(', ');
      });

      setData(Array.from(procedureMap.values()).sort((a, b) => b.totalBooked - a.totalBooked));
    } catch (e) {
      console.error('Treatment completion error:', e);
      toast.error('Could not load treatments completed');
    } finally {
      setLoading(false);
    }
  };

  const overall = data.reduce(
    (acc, d) => ({ total: acc.total + d.totalBooked, completed: acc.completed + d.completed, cancelled: acc.cancelled + d.cancelled, noShow: acc.noShow + d.noShow }),
    { total: 0, completed: 0, cancelled: 0, noShow: 0 }
  );
  const overallRate = overall.total > 0 ? (overall.completed / overall.total) * 100 : 0;

  const exportExcel = async () => {
    try {
      const XLSX = await import('xlsx');
      const rows = data.map(d => ({
        Procedure: d.procedureName, Booked: d.totalBooked, Completed: d.completed,
        Cancelled: d.cancelled, 'No-Show': d.noShow, 'In Progress': d.inProgress,
        'Completion %': Number(d.completionRate.toFixed(1)),
        'Performed by': d.performedBy, 'Sold by': d.soldBy,
      }));
      const sheet = XLSX.utils.json_to_sheet(rows, { header: ['Procedure', 'Booked', 'Completed', 'Cancelled', 'No-Show', 'In Progress', 'Completion %', 'Performed by', 'Sold by'] });
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, sheet, 'Treatment Completion');
      XLSX.writeFile(workbook, `treatment_completion_${dateRange.from}_${dateRange.to}.xlsx`);
    } catch (error) {
      console.error('Treatment export error:', error);
      toast.error('Could not export the Excel sheet');
    }
  };

  if (loading) return <div className="flex items-center justify-center min-h-[400px]"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" /></div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div><h1 className="sr-only">Treatment Completion Rate</h1><p className="text-muted-foreground">Session completion analytics by procedure</p></div>
        <Button variant="outline" onClick={exportExcel}><Download className="h-4 w-4 mr-2" />Export Excel</Button>
      </div>

      <Card><CardContent className="pt-4"><div className="flex items-end gap-4">
        <div><Label className="text-xs">From</Label><Input type="date" value={dateRange.from} onChange={e => setDateRange({ ...dateRange, from: e.target.value })} className="w-40" /></div>
        <div><Label className="text-xs">To</Label><Input type="date" value={dateRange.to} onChange={e => setDateRange({ ...dateRange, to: e.target.value })} className="w-40" /></div>
      </div></CardContent></Card>

      <div className="grid gap-4 md:grid-cols-4">
        <Card><CardContent className="pt-4"><p className="text-sm text-muted-foreground">Total Sessions</p><p className="text-2xl font-bold">{overall.total}</p></CardContent></Card>
        <Card><CardContent className="pt-4"><p className="text-sm text-muted-foreground">Completed</p><p className="text-2xl font-bold text-scoring-excellent">{overall.completed}</p></CardContent></Card>
        <Card><CardContent className="pt-4"><p className="text-sm text-muted-foreground">Completion Rate</p><p className="text-2xl font-bold">{overallRate.toFixed(1)}%</p><Progress value={overallRate} className="mt-2" /></CardContent></Card>
        <Card><CardContent className="pt-4"><p className="text-sm text-muted-foreground">No-Shows</p><p className="text-2xl font-bold text-scoring-poor">{overall.noShow}</p></CardContent></Card>
      </div>

      {data.length > 0 && (
        <Card>
          <CardHeader><CardTitle>Completion by Procedure</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={data.slice(0, 10)} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                <XAxis type="number" stroke="hsl(var(--muted-foreground))" />
                <YAxis dataKey="procedureName" type="category" width={150} stroke="hsl(var(--muted-foreground))" className="text-xs" />
                <Tooltip contentStyle={{ backgroundColor: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: '8px' }} />
                <Bar dataKey="completed" fill="#10b981" name="Completed" stackId="a" />
                <Bar dataKey="inProgress" fill="#3b82f6" name="In Progress" stackId="a" />
                <Bar dataKey="cancelled" fill="#ef4444" name="Cancelled" stackId="a" />
                <Bar dataKey="noShow" fill="#6b7280" name="No-Show" stackId="a" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}

      <Card>
        <Table>
          <TableHeader><TableRow>
            <TableHead>Procedure</TableHead><TableHead className="text-right">Booked</TableHead><TableHead className="text-right">Completed</TableHead>
            <TableHead className="text-right">Cancelled</TableHead><TableHead className="text-right">No-Show</TableHead><TableHead className="text-right">Rate</TableHead><TableHead>Performed by</TableHead><TableHead>Sold by</TableHead>
          </TableRow></TableHeader>
          <TableBody>
            {data.map(d => (
              <TableRow
                key={d.procedureName}
                className="cursor-pointer hover:bg-muted/50"
                onClick={() => clinic?.id && drill.open({
                  kind: 'sessions',
                  title: `Sessions — ${d.procedureName}`,
                  filters: {
                    clinicId: clinic.id,
                    branchId: selectedBranchId || undefined,
                    dateFrom: dateRange.from,
                    dateTo: dateRange.to,
                    extra: { procedure_name: d.procedureName },
                  },
                })}
              >
                <TableCell className="font-medium">{d.procedureName}</TableCell>
                <TableCell className="text-right">{d.totalBooked}</TableCell>
                <TableCell className="text-right">{d.completed}</TableCell>
                <TableCell className="text-right">{d.cancelled}</TableCell>
                <TableCell className="text-right">{d.noShow}</TableCell>
                <TableCell className="text-right">
                  <Badge variant={d.completionRate >= 80 ? 'default' : d.completionRate >= 50 ? 'secondary' : 'destructive'}>{d.completionRate.toFixed(1)}%</Badge>
                </TableCell>
                <TableCell className="max-w-48 truncate text-sm" title={d.performedBy}>{d.performedBy || '—'}</TableCell>
                <TableCell className="max-w-48 truncate text-sm" title={d.soldBy}>{d.soldBy || '—'}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
