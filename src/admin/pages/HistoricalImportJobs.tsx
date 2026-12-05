import { HistoricalExtractionPanel } from '@/components/patient-profile/HistoricalExtractionPanel';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Clock, FileStack, Loader2, RefreshCw, XCircle } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from 'sonner';

interface JobRow {
  id: string;
  clinic_id: string | null;
  patient_id: string | null;
  submitted_by: string | null;
  status: string;
  total_documents: number | null;
  processed_documents: number | null;
  failed_documents: number | null;
  sheets_extracted: number | null;
  model_used: string | null;
  error_message: string | null;
  started_at: string | null;
  completed_at: string | null;
  created_at: string | null;
  updated_at: string | null;
}

const STATUS_FILTERS = ['all', 'queued', 'running', 'ready_for_review', 'completed', 'failed'] as const;
type StatusFilter = (typeof STATUS_FILTERS)[number];

const STATUS_LABELS: Record<string, string> = {
  queued: 'Queued',
  running: 'Running',
  ready_for_review: 'Ready for review',
  completed: 'Completed',
  failed: 'Failed',
  paused: 'Paused',
};

const statusBadge = (status: string) => {
  switch (status) {
    case 'completed':
      return { variant: 'default' as const, icon: CheckCircle2 };
    case 'failed':
      return { variant: 'destructive' as const, icon: XCircle };
    case 'running':
      return { variant: 'secondary' as const, icon: Loader2 };
    case 'ready_for_review':
      return { variant: 'outline' as const, icon: AlertCircle };
    default:
      return { variant: 'outline' as const, icon: Clock };
  }
};

const fmt = (value: string | null) => {
  if (!value) return '—';
  const d = new Date(value);
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const duration = (from: string | null, to: string | null) => {
  if (!from) return '—';
  const end = to ? new Date(to).getTime() : Date.now();
  const secs = Math.max(0, Math.round((end - new Date(from).getTime()) / 1000));
  if (secs < 60) return `${secs}s`;
  const mins = Math.floor(secs / 60);
  if (mins < 60) return `${mins}m ${secs % 60}s`;
  return `${Math.floor(mins / 60)}h ${mins % 60}m`;
};

export default function HistoricalImportJobs() {
  const [jobs, setJobs] = useState<JobRow[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [clinicNames, setClinicNames] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('historical_import_jobs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(200);

    if (error) {
      console.error('historical import jobs load failed', error);
      toast.error('Could not load import jobs');
      setJobs([]);
      setLoading(false);
      return;
    }

    const rows = ((data as any[]) || []) as JobRow[];
    setJobs(rows);

    const patientIds = Array.from(new Set(rows.map((r) => r.patient_id).filter(Boolean))) as string[];
    const clinicIds = Array.from(new Set(rows.map((r) => r.clinic_id).filter(Boolean))) as string[];

    const [profileRes, clinicRes] = await Promise.all([
      patientIds.length
        ? supabase.from('profiles').select('id, full_name').in('id', patientIds)
        : Promise.resolve({ data: [] as any[] }),
      clinicIds.length
        ? supabase.from('clinics').select('id, clinic_name').in('id', clinicIds)
        : Promise.resolve({ data: [] as any[] }),
    ]);

    setNames(
      Object.fromEntries(((profileRes.data as any[]) || []).map((p) => [p.id, p.full_name || 'Unnamed patient'])),
    );
    setClinicNames(
      Object.fromEntries(((clinicRes.data as any[]) || []).map((c) => [c.id, c.clinic_name || 'Clinic'])),
    );
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // Auto-refresh while any job is still moving.
  useEffect(() => {
    const active = jobs.some((j) => j.status === 'queued' || j.status === 'running');
    if (!active) return;
    const t = setInterval(() => void load(), 15000);
    return () => clearInterval(t);
  }, [jobs, load]);

  const counts = useMemo(() => {
    const base: Record<string, number> = { all: jobs.length };
    for (const j of jobs) base[j.status] = (base[j.status] || 0) + 1;
    return base;
  }, [jobs]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return jobs.filter((j) => {
      if (filter !== 'all' && j.status !== filter) return false;
      if (!q) return true;
      const patient = (j.patient_id && names[j.patient_id]) || '';
      const clinic = (j.clinic_id && clinicNames[j.clinic_id]) || '';
      return (
        patient.toLowerCase().includes(q) ||
        clinic.toLowerCase().includes(q) ||
        j.id.toLowerCase().includes(q)
      );
    });
  }, [jobs, filter, search, names, clinicNames]);

  const totals = useMemo(
    () => ({
      docs: jobs.reduce((s, j) => s + Number(j.total_documents || 0), 0),
      sheets: jobs.reduce((s, j) => s + Number(j.sheets_extracted || 0), 0),
      failedDocs: jobs.reduce((s, j) => s + Number(j.failed_documents || 0), 0),
    }),
    [jobs],
  );

  return (
    <div className="space-y-6">
      <HistoricalExtractionPanel admin />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="sr-only">Historical Import Jobs</h1>
          <p className="text-sm text-muted-foreground">
            Track every historical case-sheet extraction batch, its progress and timestamps.
          </p>
        </div>
        <Button variant="outline" onClick={() => void load()} disabled={loading}>
          {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
          Refresh
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">Batches</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-semibold">{jobs.length}</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">Documents submitted</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-semibold">{totals.docs}</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">Case sheets extracted</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-semibold">{totals.sheets}</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">Failed documents</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-semibold">{totals.failedDocs}</CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Tabs value={filter} onValueChange={(v) => setFilter(v as StatusFilter)}>
              <TabsList className="flex-wrap">
                {STATUS_FILTERS.map((s) => (
                  <TabsTrigger key={s} value={s} className="text-xs">
                    {s === 'all' ? 'All' : STATUS_LABELS[s] || s}
                    <span className="ml-1 text-muted-foreground">({counts[s] || 0})</span>
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
            <Input
              placeholder="Search patient, clinic or job id"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-10 w-full sm:w-72"
            />
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Status</TableHead>
                  <TableHead>Patient</TableHead>
                  <TableHead>Clinic</TableHead>
                  <TableHead>Progress</TableHead>
                  <TableHead>Sheets</TableHead>
                  <TableHead>Model</TableHead>
                  <TableHead>Submitted</TableHead>
                  <TableHead>Started</TableHead>
                  <TableHead>Completed</TableHead>
                  <TableHead>Duration</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading && jobs.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={10} className="py-10 text-center text-muted-foreground">
                      <Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin" />
                      Loading import jobs…
                    </TableCell>
                  </TableRow>
                ) : visible.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={10} className="py-10 text-center text-muted-foreground">
                      <FileStack className="mx-auto mb-2 h-5 w-5" />
                      No import batches found.
                    </TableCell>
                  </TableRow>
                ) : (
                  visible.map((j) => {
                    const badge = statusBadge(j.status);
                    const Icon = badge.icon;
                    const total = Number(j.total_documents || 0);
                    const done = Number(j.processed_documents || 0);
                    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
                    return (
                      <TableRow key={j.id}>
                        <TableCell>
                          <Badge variant={badge.variant} className="gap-1 whitespace-nowrap">
                            <Icon className={`h-3 w-3 ${j.status === 'running' ? 'animate-spin' : ''}`} />
                            {STATUS_LABELS[j.status] || j.status}
                          </Badge>
                          {j.error_message && (
                            <p className="mt-1 max-w-[220px] truncate text-xs text-destructive" title={j.error_message}>
                              {j.error_message}
                            </p>
                          )}
                        </TableCell>
                        <TableCell className="max-w-[180px] truncate">
                          {(j.patient_id && names[j.patient_id]) || '—'}
                        </TableCell>
                        <TableCell className="max-w-[180px] truncate">
                          {(j.clinic_id && clinicNames[j.clinic_id]) || '—'}
                        </TableCell>
                        <TableCell className="min-w-[140px]">
                          <Progress value={pct} className="h-2" />
                          <p className="mt-1 text-xs text-muted-foreground">
                            {done}/{total} docs
                            {Number(j.failed_documents || 0) > 0 && (
                              <span className="text-destructive"> · {j.failed_documents} failed</span>
                            )}
                          </p>
                        </TableCell>
                        <TableCell>{j.sheets_extracted ?? 0}</TableCell>
                        <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                          {j.model_used || '—'}
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-xs">{fmt(j.created_at)}</TableCell>
                        <TableCell className="whitespace-nowrap text-xs">{fmt(j.started_at)}</TableCell>
                        <TableCell className="whitespace-nowrap text-xs">{fmt(j.completed_at)}</TableCell>
                        <TableCell className="whitespace-nowrap text-xs">
                          {duration(j.started_at, j.completed_at)}
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
