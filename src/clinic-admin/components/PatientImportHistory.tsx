import { useEffect, useState } from 'react';
import * as XLSX from 'xlsx';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Download, History, RefreshCw } from 'lucide-react';

interface Session {
  id: string;
  file_name: string | null;
  total_rows: number | null;
  successful_rows: number | null;
  failed_rows: number | null;
  status: string;
  created_at: string | null;
  imported_by: string | null;
  failures: any;
}

/** Past patient uploads for this clinic, newest first, with a per-upload problem list download. */
export function PatientImportHistory({ clinicId, refreshKey }: { clinicId: string; refreshKey?: number }) {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    const { data } = await supabase
      .from('bulk_import_sessions')
      .select('id, file_name, total_rows, successful_rows, failed_rows, status, created_at, imported_by, failures')
      .eq('clinic_id', clinicId)
      .eq('import_type', 'patients')
      .order('created_at', { ascending: false })
      .limit(50);
    const list = (data || []) as Session[];
    setSessions(list);
    const ids = [...new Set(list.map((s) => s.imported_by).filter(Boolean))] as string[];
    if (ids.length) {
      const { data: profs } = await supabase.from('profiles').select('id, full_name').in('id', ids);
      setNames(Object.fromEntries((profs || []).map((p: any) => [p.id, p.full_name || ''])));
    }
    setLoading(false);
  };

  useEffect(() => { if (clinicId) load(); }, [clinicId, refreshKey]);

  const download = (s: Session) => {
    const rows = Array.isArray(s.failures) ? s.failures : [];
    const ws = XLSX.utils.json_to_sheet(rows.map((f: any) => ({ Row: f.row, Name: f.name, Phone: f.phone, Email: f.email, Status: f.status, Reason: f.reason })));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Not imported');
    XLSX.writeFile(wb, `import-${(s.created_at || '').slice(0, 10)}-${s.id.slice(0, 6)}.xlsx`);
  };

  return (
    <Card className="card-minimal">
      <CardHeader className="pb-2 flex flex-row items-center justify-between">
        <CardTitle className="text-heading-sm flex items-center gap-2"><History className="h-4 w-4" /> Import History</CardTitle>
        <Button variant="ghost" size="sm" onClick={load} disabled={loading}><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /></Button>
      </CardHeader>
      <CardContent className="space-y-2 max-h-80 overflow-y-auto">
        {!sessions.length && <p className="text-body-sm text-muted-foreground">No uploads yet.</p>}
        {sessions.map((s) => {
          const problems = Array.isArray(s.failures) ? s.failures.length : 0;
          return (
            <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border p-2 text-body-sm">
              <div className="min-w-0">
                <div className="font-medium truncate">{s.file_name || 'Patient upload'}</div>
                <div className="text-body-xs text-muted-foreground">
                  {s.created_at ? new Date(s.created_at).toLocaleString() : ''}{s.imported_by && names[s.imported_by] ? ` · ${names[s.imported_by]}` : ''}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="secondary">{s.total_rows ?? 0} sent</Badge>
                <Badge className="bg-scoring-excellent/15 text-scoring-excellent border-0">{s.successful_rows ?? 0} added</Badge>
                {(s.failed_rows ?? 0) > 0 && <Badge variant="destructive">{s.failed_rows} not added</Badge>}
                {s.status === 'rolled_back' && <Badge variant="outline">Undone</Badge>}
                {problems > 0 && (
                  <Button variant="outline" size="sm" onClick={() => download(s)}><Download className="h-3.5 w-3.5 mr-1" /> List</Button>
                )}
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
