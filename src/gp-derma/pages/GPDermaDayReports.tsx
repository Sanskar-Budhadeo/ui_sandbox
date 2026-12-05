import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { GPDermaHeader } from '../components/GPDermaHeader';
import { Loader2, Scan, ShieldAlert, ChevronRight, CalendarDays, Download } from 'lucide-react';
import { diagnosisText, diagnosisRationale } from '@/gp-derma/utils/diagnosisText';

interface Row { id: string; scan_type: string; created_at: string; ai_result: any; patient_id: string; }

export const GPDermaDayReports: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data } = await supabase
        .from('gp_derma_reports')
        .select('id, scan_type, created_at, ai_result, patient_id')
        .eq('gp_user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(500);
      setRows((data as Row[]) ?? []); setLoading(false);
    })();
  }, [user?.id]);

  const grouped = useMemo(() => {
    const map = new Map<string, Row[]>();
    rows.forEach(r => {
      const key = new Date(r.created_at).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric', weekday: 'short' });
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(r);
    });
    return Array.from(map.entries());
  }, [rows]);

  // AT-7 / GPD-12: export the listed reports as CSV.
  const exportCsv = () => {
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lines = [['Date', 'Time', 'Scan type', 'Diagnosis', 'Report ID'].join(',')];
    rows.forEach(r => {
      const d = new Date(r.created_at);
      lines.push([d.toLocaleDateString('en-CA'), d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), r.scan_type, diagnosisText(r.ai_result?.diagnosis) ?? 'Pending', r.id].map(esc).join(','));
    });
    const url = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url; a.download = `gp-derma-reports-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="w-full bg-gradient-to-b from-muted/40 to-background pb-20 md:pb-8">
      <GPDermaHeader subtitle="Day-wise reports" showBack />
      <main className="p-4 max-w-2xl mx-auto space-y-4">
        {rows.length > 0 && (
          <div className="flex justify-end">
            <Button variant="outline" size="sm" onClick={exportCsv}><Download className="w-4 h-4 mr-1.5" />Export Summary CSV</Button>
          </div>
        )}
        {loading ? (
          <div className="flex justify-center py-10"><Loader2 className="w-5 h-5 animate-spin text-muted-foreground" /></div>
        ) : grouped.length === 0 ? (
          <Card className="border-0 shadow-sm"><CardContent className="py-10 text-center">
            <div className="mx-auto w-12 h-12 rounded-full bg-muted flex items-center justify-center mb-2">
              <CalendarDays className="w-5 h-5 text-muted-foreground" />
            </div>
            <p className="text-sm text-muted-foreground">No reports yet.</p>
          </CardContent></Card>
        ) : grouped.map(([day, list]) => {
          const cancer = list.filter(l => l.scan_type === 'cancer').length;
          return (
            <Card key={day} className="border-0 shadow-sm">
              <CardHeader className="pb-2 flex flex-row items-center justify-between">
                <CardTitle className="text-sm">{day}</CardTitle>
                <div className="flex gap-1.5">
                  <Badge variant="secondary" className="text-[10px]">{list.length} total</Badge>
                  {cancer > 0 && <Badge className="text-[10px] bg-destructive/10 text-destructive hover:bg-destructive/10">{cancer} cancer</Badge>}
                </div>
              </CardHeader>
              <CardContent className="p-0">
                <ul className="divide-y">
                  {list.map(r => {
                    const isCancer = r.scan_type === 'cancer';
                    return (
                      <li key={r.id}>
                        <button onClick={() => navigate(`/gp-derma/report/${r.id}`)}
                          className="w-full flex items-center gap-3 px-4 py-3 hover:bg-emerald-50/60 text-left">
                          <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${isCancer ? 'bg-destructive/10 text-destructive' : 'bg-emerald-100 text-emerald-700'}`}>
                            {isCancer ? <ShieldAlert className="w-4 h-4" /> : <Scan className="w-4 h-4" />}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium truncate">{diagnosisText(r.ai_result?.diagnosis) ?? 'Pending'}</p>
                            <p className="text-xs text-muted-foreground">{new Date(r.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                          </div>
                          <ChevronRight className="w-4 h-4 text-muted-foreground" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </CardContent>
            </Card>
          );
        })}
      </main>
    </div>
  );
};

export default GPDermaDayReports;
