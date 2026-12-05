import { fetchAllRows, fetchAllRowsIn } from '@/lib/supabase/fetchAllRows';
import { useState, useEffect, useMemo } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Download, MessageSquare, Star } from 'lucide-react';
import { format, subDays } from 'date-fns';
import { toast } from 'sonner';
import * as XLSX from 'xlsx';
import { summarizeNps } from '@/lib/clinical/careFeedback';

type FB = {
  id: string;
  created_at: string;
  overall_rating: number;
  experience_rating: number | null;
  staff_rating: number | null;
  wait_time_rating: number | null;
  would_recommend: boolean | null;
  doctor_id: string | null;
  comment: string | null;
  source: string | null;
  nps_score: number | null;
};

export default function FeedbackAnalyticsReport() {
  const { clinicId } = useClinicAdminAuth();
  const [loading, setLoading] = useState(true);
  const [dateFrom, setDateFrom] = useState(format(subDays(new Date(), 90), 'yyyy-MM-dd'));
  const [dateTo, setDateTo] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [rows, setRows] = useState<FB[]>([]);
  const [doctorMap, setDoctorMap] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!clinicId) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const { data, error } = await fetchAllRows(supabase
          .from('patient_feedback')
          .select('id, created_at, overall_rating, experience_rating, staff_rating, wait_time_rating, would_recommend, doctor_id, comment, feedback_source, nps_score')
          .eq('clinic_id', clinicId)
          .gte('created_at', `${dateFrom}T00:00:00`)
          .lte('created_at', `${dateTo}T23:59:59`)
          .order('created_at', { ascending: false })
          );
        if (error) throw error;

        const list: FB[] = (data || []).map((f: any) => ({
          id: f.id, created_at: f.created_at,
          overall_rating: Number(f.overall_rating || 0),
          experience_rating: f.experience_rating, staff_rating: f.staff_rating, wait_time_rating: f.wait_time_rating,
          would_recommend: f.would_recommend, doctor_id: f.doctor_id,
          comment: f.comment, source: f.feedback_source, nps_score: f.nps_score,
        }));

        const dIds = [...new Set(list.map(l => l.doctor_id).filter(Boolean) as string[])];
        if (dIds.length) {
          const { data: ds } = await supabase.from('profiles').select('id, full_name').in('id', dIds);
          const m: Record<string, string> = {};
          (ds || []).forEach((d: any) => { m[d.id] = d.full_name || ''; });
          if (!cancelled) setDoctorMap(m);
        }
        if (!cancelled) setRows(list);
      } catch (e: any) {
        console.error(e);
        toast.error('Failed to load feedback');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [clinicId, dateFrom, dateTo]);

  const stats = useMemo(() => {
    if (!rows.length) return { count: 0, avg: 0, nps: 0, promoters: 0, detractors: 0, passives: 0, recommendPct: 0 };
    const avg = rows.reduce((s, r) => s + r.overall_rating, 0) / rows.length;
    const { nps, promoters, detractors, passives } = summarizeNps(rows.map(r => r.nps_score));
    const recommendCount = rows.filter(r => r.would_recommend).length;
    const recommendPct = Math.round((recommendCount / rows.length) * 100);
    return { count: rows.length, avg, nps, promoters, detractors, passives, recommendPct };
  }, [rows]);

  const byDoctor = useMemo(() => {
    const m: Record<string, { id: string; count: number; sum: number }> = {};
    rows.forEach(r => {
      if (!r.doctor_id) return;
      const e = m[r.doctor_id] ||= { id: r.doctor_id, count: 0, sum: 0 };
      e.count++; e.sum += r.overall_rating;
    });
    return Object.values(m).map(e => ({ id: e.id, name: doctorMap[e.id] || 'Doctor', count: e.count, avg: e.sum / e.count })).sort((a, b) => b.count - a.count);
  }, [rows, doctorMap]);

  const exportExcel = () => {
    const sheet = rows.map(r => ({
      Date: r.created_at, Overall: r.overall_rating, NPS: r.nps_score, Experience: r.experience_rating,
      Staff: r.staff_rating, WaitTime: r.wait_time_rating,
      Doctor: r.doctor_id ? doctorMap[r.doctor_id] || '' : '',
      WouldRecommend: r.would_recommend ? 'Yes' : 'No', Source: r.source, Comment: r.comment || '',
    }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sheet), 'Feedback');
    XLSX.writeFile(wb, `feedback_${dateFrom}_${dateTo}.xlsx`);
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <CardTitle className="flex items-center gap-2"><MessageSquare className="h-5 w-5" /> Feedback Analytics</CardTitle>
          <Button size="sm" variant="outline" onClick={exportExcel} disabled={!rows.length}>
            <Download className="h-4 w-4 mr-1" /> Export Excel
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="flex gap-3 items-end flex-wrap mb-4">
          <div><Label className="text-xs">From</Label><Input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} className="h-9 w-40" /></div>
          <div><Label className="text-xs">To</Label><Input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} className="h-9 w-40" /></div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-4">
          <div className="rounded-md border p-3"><div className="text-xs text-muted-foreground">Responses</div><div className="text-lg font-semibold">{stats.count}</div></div>
          <div className="rounded-md border p-3"><div className="text-xs text-muted-foreground flex items-center gap-1"><Star className="h-3 w-3" /> Avg Rating</div><div className="text-lg font-semibold">{stats.avg.toFixed(2)}/5</div></div>
          <div className="rounded-md border p-3"><div className="text-xs text-muted-foreground">NPS</div><div className={`text-lg font-semibold ${stats.nps >= 50 ? 'text-scoring-excellent' : stats.nps >= 0 ? 'text-scoring-average' : 'text-scoring-poor'}`}>{rows.some(r => r.nps_score !== null) ? stats.nps : '—'}</div></div>
          <div className="rounded-md border p-3"><div className="text-xs text-muted-foreground">Would Recommend</div><div className="text-lg font-semibold">{stats.recommendPct}%</div></div>
          <div className="rounded-md border p-3"><div className="text-xs text-muted-foreground">P / Pa / D</div><div className="text-sm font-semibold"><span className="text-scoring-excellent">{stats.promoters}</span> / <span className="text-scoring-average">{stats.passives}</span> / <span className="text-scoring-poor">{stats.detractors}</span></div></div>
        </div>

        {byDoctor.length > 0 && (
          <div className="mb-4">
            <div className="text-xs font-medium text-muted-foreground mb-2">By Doctor</div>
            <div className="border rounded-md">
              <Table>
                <TableHeader><TableRow><TableHead>Doctor</TableHead><TableHead className="text-right">Responses</TableHead><TableHead className="text-right">Avg Rating</TableHead></TableRow></TableHeader>
                <TableBody>
                  {byDoctor.map(d => (
                    <TableRow key={d.id}>
                      <TableCell>{d.name}</TableCell>
                      <TableCell className="text-right">{d.count}</TableCell>
                      <TableCell className="text-right">{d.avg.toFixed(2)}/5</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        )}

        <div className="text-xs font-medium text-muted-foreground mb-2">Recent Responses</div>
        <div className="border rounded-md">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead className="text-right">Overall</TableHead>
                <TableHead className="text-right">NPS / 10</TableHead>
                <TableHead className="text-right">Experience</TableHead>
                <TableHead className="text-right">Staff</TableHead>
                <TableHead className="text-right">Wait</TableHead>
                <TableHead>Recommend</TableHead>
                <TableHead>Source</TableHead>
                <TableHead>Comment</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={9} className="text-center py-8 text-muted-foreground">Loading…</TableCell></TableRow>
              ) : rows.length === 0 ? (
                <TableRow><TableCell colSpan={9} className="text-center py-8 text-muted-foreground">No feedback in this range.</TableCell></TableRow>
              ) : rows.slice(0, 200).map(r => (
                <TableRow key={r.id}>
                  <TableCell className="text-xs">{format(new Date(r.created_at), 'yyyy-MM-dd')}</TableCell>
                  <TableCell className="text-right font-semibold">{r.overall_rating}</TableCell>
                  <TableCell className="text-right">{r.nps_score ?? '—'}</TableCell>
                  <TableCell className="text-right">{r.experience_rating ?? '—'}</TableCell>
                  <TableCell className="text-right">{r.staff_rating ?? '—'}</TableCell>
                  <TableCell className="text-right">{r.wait_time_rating ?? '—'}</TableCell>
                  <TableCell>{r.would_recommend == null ? '—' : r.would_recommend ? 'Yes' : 'No'}</TableCell>
                  <TableCell className="text-xs">{r.source || '—'}</TableCell>
                  <TableCell className="text-xs max-w-[300px] truncate">{r.comment || ''}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
