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
import { Download, UserCheck, Users, TrendingUp } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { format, startOfMonth, endOfMonth, differenceInDays } from 'date-fns';
import { useBranchFilter } from '../hooks/useBranchFilter';
import { useDrillDown } from '../components/reports/DrillDownProvider';

interface SourceConversion {
  source: string;
  rawSource: string;
  total: number;
  converted: number;
  rate: number;
  avgDaysToConvert: number;
}

export default function LeadConversionReport() {
  const { clinic } = useClinic();
  const { selectedBranchId } = useBranchFilter();
  const drill = useDrillDown();
  const [loading, setLoading] = useState(true);
  const [sourceData, setSourceData] = useState<SourceConversion[]>([]);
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
        .from('patient_enquiries')
        .select('id, source, status, created_at, converted_at, branch_id')
        .eq('clinic_id', clinic.id)
        .gte('created_at', dateRange.from + 'T00:00:00')
        .lte('created_at', dateRange.to + 'T23:59:59');

      if (selectedBranchId) query = query.eq('branch_id', selectedBranchId);
      const { data: enquiries } = await query;

      const sourceMap = new Map<string, { total: number; converted: number; totalDays: number }>();
      enquiries?.forEach(e => {
        const src = e.source || 'unknown';
        const existing = sourceMap.get(src) || { total: 0, converted: 0, totalDays: 0 };
        existing.total++;
        if (e.status === 'converted' || e.converted_at) {
          existing.converted++;
          if (e.converted_at) {
            existing.totalDays += differenceInDays(new Date(e.converted_at), new Date(e.created_at));
          }
        }
        sourceMap.set(src, existing);
      });

      const results: SourceConversion[] = Array.from(sourceMap.entries()).map(([source, data]) => ({
        source: source.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()),
        rawSource: source,
        total: data.total,
        converted: data.converted,
        rate: data.total > 0 ? (data.converted / data.total) * 100 : 0,
        avgDaysToConvert: data.converted > 0 ? data.totalDays / data.converted : 0,
      })).sort((a, b) => b.total - a.total);

      setSourceData(results);
    } catch (e) {
      console.error('Lead conversion error:', e);
    } finally {
      setLoading(false);
    }
  };

  const totals = sourceData.reduce((acc, s) => ({ total: acc.total + s.total, converted: acc.converted + s.converted }), { total: 0, converted: 0 });
  const overallRate = totals.total > 0 ? (totals.converted / totals.total) * 100 : 0;

  const exportCSV = () => {
    const headers = 'Source,Total Leads,Converted,Rate %,Avg Days to Convert';
    const rows = sourceData.map(s => `${s.source},${s.total},${s.converted},${s.rate.toFixed(1)},${s.avgDaysToConvert.toFixed(1)}`);
    const blob = new Blob([[headers, ...rows].join('\n')], { type: 'text/csv' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `lead_conversion_${dateRange.from}.csv`; a.click();
  };

  if (loading) return <div className="flex items-center justify-center min-h-[400px]"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" /></div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div><h1 className="sr-only">Lead Conversion %</h1><p className="text-muted-foreground">Enquiry-to-patient conversion by source</p></div>
        <Button variant="outline" onClick={exportCSV}><Download className="h-4 w-4 mr-2" />Export</Button>
      </div>

      <Card><CardContent className="pt-4"><div className="flex items-end gap-4">
        <div><Label className="text-xs">From</Label><Input type="date" value={dateRange.from} onChange={e => setDateRange({ ...dateRange, from: e.target.value })} className="w-40" /></div>
        <div><Label className="text-xs">To</Label><Input type="date" value={dateRange.to} onChange={e => setDateRange({ ...dateRange, to: e.target.value })} className="w-40" /></div>
      </div></CardContent></Card>

      <div className="grid gap-4 md:grid-cols-4">
        <Card><CardContent className="pt-4 flex items-center gap-3"><Users className="h-8 w-8 text-primary" /><div><p className="text-sm text-muted-foreground">Total Leads</p><p className="text-2xl font-bold">{totals.total}</p></div></CardContent></Card>
        <Card><CardContent className="pt-4 flex items-center gap-3"><UserCheck className="h-8 w-8 text-scoring-excellent" /><div><p className="text-sm text-muted-foreground">Converted</p><p className="text-2xl font-bold text-scoring-excellent">{totals.converted}</p></div></CardContent></Card>
        <Card><CardContent className="pt-4"><p className="text-sm text-muted-foreground">Conversion Rate</p><p className="text-2xl font-bold">{overallRate.toFixed(1)}%</p><Progress value={overallRate} className="mt-2" /></CardContent></Card>
        <Card><CardContent className="pt-4 flex items-center gap-3"><TrendingUp className="h-8 w-8 text-scoring-good" /><div><p className="text-sm text-muted-foreground">Sources</p><p className="text-2xl font-bold">{sourceData.length}</p></div></CardContent></Card>
      </div>

      {sourceData.length > 0 && (
        <Card>
          <CardHeader><CardTitle>Conversion by Source</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={sourceData}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                <XAxis dataKey="source" stroke="hsl(var(--muted-foreground))" className="text-xs" />
                <YAxis stroke="hsl(var(--muted-foreground))" />
                <Tooltip contentStyle={{ backgroundColor: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: '8px' }} />
                <Legend />
                <Bar dataKey="total" fill="#6b7280" name="Total Leads" />
                <Bar dataKey="converted" fill="#10b981" name="Converted" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}

      <Card>
        <Table>
          <TableHeader><TableRow>
            <TableHead>Source</TableHead><TableHead className="text-right">Total</TableHead><TableHead className="text-right">Converted</TableHead>
            <TableHead className="text-right">Rate</TableHead><TableHead className="text-right">Avg Days</TableHead>
          </TableRow></TableHeader>
          <TableBody>
            {sourceData.map(s => (
              <TableRow
                key={s.source}
                className="cursor-pointer hover:bg-muted/50"
                onClick={() => clinic?.id && drill.open({
                  kind: 'leads',
                  title: `Leads — ${s.source}`,
                  subtitle: `${s.total} leads · ${s.converted} converted (${s.rate.toFixed(1)}%)`,
                  filters: {
                    clinicId: clinic.id,
                    branchId: selectedBranchId || undefined,
                    dateFrom: dateRange.from,
                    dateTo: dateRange.to,
                    extra: { source: s.rawSource },
                  },
                })}
              >
                <TableCell className="font-medium">{s.source}</TableCell>
                <TableCell className="text-right">{s.total}</TableCell>
                <TableCell className="text-right">{s.converted}</TableCell>
                <TableCell className="text-right"><Badge variant={s.rate >= 30 ? 'default' : s.rate >= 10 ? 'secondary' : 'destructive'}>{s.rate.toFixed(1)}%</Badge></TableCell>
                <TableCell className="text-right">{s.avgDaysToConvert.toFixed(1)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
