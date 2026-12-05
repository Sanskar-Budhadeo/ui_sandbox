import { useState, useEffect } from 'react';
import { useClinic } from '@/hooks/useClinic';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Download, AlertTriangle, ShieldCheck } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { format, startOfMonth, endOfMonth } from 'date-fns';
import { useBranchFilter } from '../hooks/useBranchFilter';
import { useDrillDown } from '../components/reports/DrillDownProvider';

interface ComplicationData {
  procedureName: string;
  totalSessions: number;
  complications: number;
  complicationRate: number;
  details: string[];
}

export default function ComplicationRateReport() {
  const { clinic } = useClinic();
  const { selectedBranchId } = useBranchFilter();
  const drill = useDrillDown();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<ComplicationData[]>([]);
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
      // Fetch procedure sessions with complications flag from notes/status
      let query = supabase
        .from('procedure_sessions')
        .select('id, status, session_notes, complications, procedure_bookings!inner(clinic_id, branch_id, clinic_procedures(procedure_name))')
        .eq('clinic_id', clinic.id)
        .gte('scheduled_date', dateRange.from)
        .lte('scheduled_date', dateRange.to);

      const { data: sessions } = await query;

      const filtered = sessions?.filter((s: any) => {
        if (s.procedure_bookings?.clinic_id !== clinic.id) return false;
        if (selectedBranchId && s.procedure_bookings?.branch_id !== selectedBranchId) return false;
        return s.status === 'completed';
      }) || [];

      const procedureMap = new Map<string, ComplicationData>();
      filtered.forEach((s: any) => {
        const name = s.procedure_bookings?.clinic_procedures?.procedure_name || 'Unknown';
        const existing = procedureMap.get(name) || { procedureName: name, totalSessions: 0, complications: 0, complicationRate: 0, details: [] };
        existing.totalSessions++;
        // Check for complications from the complications field or notes
        const hasComplication = (s.complications && typeof s.complications === 'string' && s.complications.trim().length > 0)
          || (typeof s.session_notes === 'string' && /complication|adverse|reaction|issue|side.?effect/i.test(s.session_notes));
        if (hasComplication) {
          existing.complications++;
          if (s.session_notes) existing.details.push(s.session_notes.substring(0, 80));
        }
        existing.complicationRate = existing.totalSessions > 0 ? (existing.complications / existing.totalSessions) * 100 : 0;
        procedureMap.set(name, existing);
      });

      setData(Array.from(procedureMap.values()).sort((a, b) => b.complicationRate - a.complicationRate));
    } catch (e) {
      console.error('Complication rate error:', e);
    } finally {
      setLoading(false);
    }
  };

  const overall = data.reduce((acc, d) => ({ total: acc.total + d.totalSessions, complications: acc.complications + d.complications }), { total: 0, complications: 0 });
  const overallRate = overall.total > 0 ? (overall.complications / overall.total) * 100 : 0;

  const exportCSV = () => {
    const headers = 'Procedure,Total Sessions,Complications,Rate %';
    const rows = data.map(d => `${d.procedureName},${d.totalSessions},${d.complications},${d.complicationRate.toFixed(2)}`);
    const blob = new Blob([[headers, ...rows].join('\n')], { type: 'text/csv' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `complication_rate_${dateRange.from}.csv`; a.click();
  };

  if (loading) return <div className="flex items-center justify-center min-h-[400px]"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" /></div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div><h1 className="sr-only">Complication Rate Report</h1><p className="text-muted-foreground">Adverse outcomes by procedure type</p></div>
        <Button variant="outline" onClick={exportCSV}><Download className="h-4 w-4 mr-2" />Export</Button>
      </div>

      <Card><CardContent className="pt-4"><div className="flex items-end gap-4">
        <div><Label className="text-xs">From</Label><Input type="date" value={dateRange.from} onChange={e => setDateRange({ ...dateRange, from: e.target.value })} className="w-40" /></div>
        <div><Label className="text-xs">To</Label><Input type="date" value={dateRange.to} onChange={e => setDateRange({ ...dateRange, to: e.target.value })} className="w-40" /></div>
      </div></CardContent></Card>

      <div className="grid gap-4 md:grid-cols-3">
        <Card><CardContent className="pt-4 flex items-center gap-3"><ShieldCheck className="h-8 w-8 text-scoring-excellent" /><div><p className="text-sm text-muted-foreground">Total Sessions</p><p className="text-2xl font-bold">{overall.total}</p></div></CardContent></Card>
        <Card><CardContent className="pt-4 flex items-center gap-3"><AlertTriangle className="h-8 w-8 text-scoring-poor" /><div><p className="text-sm text-muted-foreground">Complications</p><p className="text-2xl font-bold text-scoring-poor">{overall.complications}</p></div></CardContent></Card>
        <Card><CardContent className="pt-4"><p className="text-sm text-muted-foreground">Overall Rate</p><p className={`text-2xl font-bold ${overallRate <= 2 ? 'text-scoring-excellent' : overallRate <= 5 ? 'text-scoring-average' : 'text-scoring-critical'}`}>{overallRate.toFixed(2)}%</p></CardContent></Card>
      </div>

      {data.filter(d => d.complications > 0).length > 0 && (
        <Card>
          <CardHeader><CardTitle>Complication Rates by Procedure</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={data.filter(d => d.totalSessions >= 5).slice(0, 10)}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                <XAxis dataKey="procedureName" stroke="hsl(var(--muted-foreground))" className="text-xs" />
                <YAxis stroke="hsl(var(--muted-foreground))" unit="%" />
                <Tooltip contentStyle={{ backgroundColor: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: '8px' }} formatter={(v: number) => `${v.toFixed(2)}%`} />
                <Bar dataKey="complicationRate" fill="#ef4444" name="Rate %" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}

      <Card>
        <Table>
          <TableHeader><TableRow>
            <TableHead>Procedure</TableHead><TableHead className="text-right">Sessions</TableHead><TableHead className="text-right">Complications</TableHead><TableHead className="text-right">Rate</TableHead><TableHead>Risk Level</TableHead>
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
                    status: 'completed',
                    extra: { procedure_name: d.procedureName },
                  },
                })}
              >
                <TableCell className="font-medium">{d.procedureName}</TableCell>
                <TableCell className="text-right">{d.totalSessions}</TableCell>
                <TableCell className="text-right">{d.complications}</TableCell>
                <TableCell className="text-right">{d.complicationRate.toFixed(2)}%</TableCell>
                <TableCell>
                  <Badge variant={d.complicationRate <= 1 ? 'default' : d.complicationRate <= 5 ? 'secondary' : 'destructive'}>
                    {d.complicationRate <= 1 ? 'Low' : d.complicationRate <= 5 ? 'Moderate' : 'High'}
                  </Badge>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
