import { useCallback, useEffect, useMemo, useState } from 'react';
import { Activity, AlertTriangle, Bell, Loader2, RefreshCw, Webhook } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from 'sonner';

interface ApiLogRow {
  route: string | null;
  status_code: number | null;
  latency_ms: number | null;
  error_code: string | null;
  created_at: string;
}

interface DeliveryRow {
  id: string;
  event_type: string;
  status: string;
  attempts: number;
  response_status: number | null;
  last_error: string | null;
  created_at: string;
}

interface JobRow {
  id: string;
  status: string;
  error_message: string | null;
  created_at: string;
}

interface CrashRow {
  id: string;
  message: string | null;
  route: string | null;
  created_at: string;
}

interface AlertRule {
  id: string;
  metric: string;
  label: string;
  comparator: string;
  threshold: number;
  window_minutes: number;
  channel: string;
  recipients: string[] | null;
  is_active: boolean;
  last_triggered_at: string | null;
  last_value: number | null;
}

const fmt = (iso: string | null) => (iso ? new Date(iso).toLocaleString() : '—');

export default function AdminPlatformHealth() {
  const [loading, setLoading] = useState(true);
  const [apiLogs, setApiLogs] = useState<ApiLogRow[]>([]);
  const [deliveries, setDeliveries] = useState<DeliveryRow[]>([]);
  const [jobs, setJobs] = useState<JobRow[]>([]);
  const [crashes, setCrashes] = useState<CrashRow[]>([]);
  const [rules, setRules] = useState<AlertRule[]>([]);
  const [draining, setDraining] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const [logsRes, delRes, jobRes, crashRes, ruleRes] = await Promise.all([
      supabase
        .from('api_request_logs' as any)
        .select('route, status_code, latency_ms, error_code, created_at')
        .gte('created_at', since)
        .order('created_at', { ascending: false })
        .limit(1000),
      supabase
        .from('webhook_deliveries' as any)
        .select('id, event_type, status, attempts, response_status, last_error, created_at')
        .order('created_at', { ascending: false })
        .limit(50),
      supabase
        .from('clinical_report_jobs' as any)
        .select('id, status, error_message, created_at')
        .gte('created_at', since)
        .order('created_at', { ascending: false })
        .limit(200),
      supabase
        .from('crash_logs' as any)
        .select('id, message, route, created_at')
        .gte('created_at', since)
        .order('created_at', { ascending: false })
        .limit(50),
      supabase.from('platform_alert_rules' as any).select('*').order('label'),
    ]);

    if (logsRes.error) console.error('api logs', logsRes.error);
    setApiLogs(((logsRes.data as any[]) || []) as ApiLogRow[]);
    setDeliveries(((delRes.data as any[]) || []) as DeliveryRow[]);
    setJobs(((jobRes.data as any[]) || []) as JobRow[]);
    setCrashes(((crashRes.data as any[]) || []) as CrashRow[]);
    setRules(((ruleRes.data as any[]) || []) as AlertRule[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const metrics = useMemo(() => {
    const total = apiLogs.length;
    const errors = apiLogs.filter((l) => (l.status_code ?? 0) >= 400).length;
    const errorRate = total ? (errors / total) * 100 : 0;
    const latencies = apiLogs.map((l) => Number(l.latency_ms || 0)).filter((n) => n > 0).sort((a, b) => a - b);
    const p95 = latencies.length ? latencies[Math.floor(latencies.length * 0.95) - 1] || latencies[latencies.length - 1] : 0;
    const backlog = deliveries.filter((d) => d.status === 'pending' || d.status === 'retrying').length;
    const failedHooks = deliveries.filter((d) => d.status === 'failed').length;
    const failedJobs = jobs.filter((j) => j.status === 'failed').length;
    return { total, errors, errorRate, p95, backlog, failedHooks, failedJobs, crashes: crashes.length };
  }, [apiLogs, deliveries, jobs, crashes]);

  const routeBreakdown = useMemo(() => {
    const map = new Map<string, { total: number; errors: number; latency: number }>();
    apiLogs.forEach((l) => {
      const key = l.route || 'unknown';
      const cur = map.get(key) || { total: 0, errors: 0, latency: 0 };
      cur.total += 1;
      if ((l.status_code ?? 0) >= 400) cur.errors += 1;
      cur.latency += Number(l.latency_ms || 0);
      map.set(key, cur);
    });
    return Array.from(map.entries())
      .map(([route, v]) => ({ route, ...v, avg: v.total ? Math.round(v.latency / v.total) : 0 }))
      .sort((a, b) => b.errors - a.errors || b.total - a.total)
      .slice(0, 20);
  }, [apiLogs]);

  const drainWebhooks = async () => {
    setDraining(true);
    const { error } = await supabase.functions.invoke('webhook-dispatcher', { body: { limit: 50 } });
    if (error) toast.error('Dispatcher run failed');
    else {
      toast.success('Webhook queue drained');
      await load();
    }
    setDraining(false);
  };

  const patchRule = async (id: string, patch: Partial<AlertRule>) => {
    setRules((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
    const { error } = await supabase.from('platform_alert_rules' as any).update(patch as any).eq('id', id);
    if (error) toast.error('Could not save alert rule');
  };

  const stat = (label: string, value: string, tone: 'ok' | 'warn' | 'bad', icon: React.ReactNode) => (
    <Card className="card-minimal">
      <CardContent className="p-4 flex items-center gap-3">
        <div
          className={
            tone === 'bad'
              ? 'p-2 rounded-lg bg-destructive/10 text-destructive'
              : tone === 'warn'
                ? 'p-2 rounded-lg bg-accent text-accent-foreground'
                : 'p-2 rounded-lg bg-primary/10 text-primary'
          }
        >
          {icon}
        </div>
        <div>
          <p className="text-body-xs text-muted-foreground">{label}</p>
          <p className="text-heading-sm font-semibold">{value}</p>
        </div>
      </CardContent>
    </Card>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-body-sm text-muted-foreground">Last 24 hours across API, webhooks, report jobs and crashes.</p>
        <Button variant="outline" size="sm" onClick={() => void load()} disabled={loading}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
          <span className="ml-2">Refresh</span>
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {stat('API requests', String(metrics.total), 'ok', <Activity className="h-4 w-4" />)}
        {stat('Error rate', `${metrics.errorRate.toFixed(1)}%`, metrics.errorRate > 5 ? 'bad' : 'ok', <AlertTriangle className="h-4 w-4" />)}
        {stat('p95 latency', `${metrics.p95} ms`, metrics.p95 > 2000 ? 'warn' : 'ok', <Activity className="h-4 w-4" />)}
        {stat('Webhook backlog', String(metrics.backlog), metrics.backlog > 25 ? 'bad' : 'ok', <Webhook className="h-4 w-4" />)}
      </div>

      <Tabs defaultValue="routes">
        <TabsList>
          <TabsTrigger value="routes">API routes</TabsTrigger>
          <TabsTrigger value="queues">Queues &amp; jobs</TabsTrigger>
          <TabsTrigger value="crashes">Crashes</TabsTrigger>
          <TabsTrigger value="alerts">Alert rules</TabsTrigger>
        </TabsList>

        <TabsContent value="routes" className="mt-4">
          <Card className="card-minimal">
            <CardHeader>
              <CardTitle className="text-heading-sm">Top routes by errors</CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Route</TableHead>
                    <TableHead className="text-right">Calls</TableHead>
                    <TableHead className="text-right">Errors</TableHead>
                    <TableHead className="text-right">Avg latency</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {routeBreakdown.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={4} className="text-center text-muted-foreground">
                        No API traffic recorded in the last 24 hours.
                      </TableCell>
                    </TableRow>
                  )}
                  {routeBreakdown.map((r) => (
                    <TableRow key={r.route}>
                      <TableCell className="font-mono text-body-xs">{r.route}</TableCell>
                      <TableCell className="text-right">{r.total}</TableCell>
                      <TableCell className="text-right">
                        {r.errors > 0 ? <Badge variant="destructive">{r.errors}</Badge> : 0}
                      </TableCell>
                      <TableCell className="text-right">{r.avg} ms</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="queues" className="mt-4 space-y-4">
          <Card className="card-minimal">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-heading-sm">Webhook deliveries</CardTitle>
              <Button size="sm" variant="outline" onClick={() => void drainWebhooks()} disabled={draining}>
                {draining ? <Loader2 className="h-4 w-4 animate-spin" /> : <Webhook className="h-4 w-4" />}
                <span className="ml-2">Drain queue</span>
              </Button>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Event</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Attempts</TableHead>
                    <TableHead>Last error</TableHead>
                    <TableHead>Queued</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {deliveries.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center text-muted-foreground">
                        No webhook deliveries yet.
                      </TableCell>
                    </TableRow>
                  )}
                  {deliveries.map((d) => (
                    <TableRow key={d.id}>
                      <TableCell className="font-mono text-body-xs">{d.event_type}</TableCell>
                      <TableCell>
                        <Badge variant={d.status === 'failed' ? 'destructive' : d.status === 'delivered' ? 'secondary' : 'outline'}>
                          {d.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">{d.attempts}</TableCell>
                      <TableCell className="max-w-[280px] truncate text-body-xs text-muted-foreground">{d.last_error || '—'}</TableCell>
                      <TableCell className="text-body-xs">{fmt(d.created_at)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          <Card className="card-minimal">
            <CardHeader>
              <CardTitle className="text-heading-sm">Report jobs (24h) — {metrics.failedJobs} failed</CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Status</TableHead>
                    <TableHead>Error</TableHead>
                    <TableHead>Created</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {jobs.slice(0, 25).map((j) => (
                    <TableRow key={j.id}>
                      <TableCell>
                        <Badge variant={j.status === 'failed' ? 'destructive' : 'outline'}>{j.status}</Badge>
                      </TableCell>
                      <TableCell className="max-w-[380px] truncate text-body-xs text-muted-foreground">{j.error_message || '—'}</TableCell>
                      <TableCell className="text-body-xs">{fmt(j.created_at)}</TableCell>
                    </TableRow>
                  ))}
                  {jobs.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={3} className="text-center text-muted-foreground">
                        No report jobs in the last 24 hours.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="crashes" className="mt-4">
          <Card className="card-minimal">
            <CardHeader>
              <CardTitle className="text-heading-sm">Client crashes (24h)</CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Message</TableHead>
                    <TableHead>Route</TableHead>
                    <TableHead>When</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {crashes.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={3} className="text-center text-muted-foreground">
                        No crashes reported.
                      </TableCell>
                    </TableRow>
                  )}
                  {crashes.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell className="max-w-[420px] truncate">{c.message || '—'}</TableCell>
                      <TableCell className="font-mono text-body-xs">{c.route || '—'}</TableCell>
                      <TableCell className="text-body-xs">{fmt(c.created_at)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="alerts" className="mt-4">
          <Card className="card-minimal">
            <CardHeader>
              <CardTitle className="text-heading-sm flex items-center gap-2">
                <Bell className="h-4 w-4" /> Alert rules
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {rules.map((r) => (
                <div key={r.id} className="flex flex-col gap-3 rounded-xl border border-border p-3 md:flex-row md:items-center">
                  <div className="flex-1">
                    <p className="font-medium">{r.label}</p>
                    <p className="font-mono text-body-xs text-muted-foreground">
                      {r.metric} {r.comparator === 'lt' ? '<' : '>'} threshold · window {r.window_minutes}m
                    </p>
                    <p className="text-body-xs text-muted-foreground">
                      Last triggered {fmt(r.last_triggered_at)}
                      {r.last_value != null ? ` at ${r.last_value}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Input
                      type="number"
                      className="h-10 w-24"
                      value={r.threshold}
                      onChange={(e) => patchRule(r.id, { threshold: Number(e.target.value) })}
                    />
                    <Input
                      className="h-10 w-64"
                      placeholder="alerts@clinic.com, ops@example.com"
                      defaultValue={(r.recipients || []).join(', ')}
                      onBlur={(e) =>
                        patchRule(r.id, {
                          recipients: e.target.value
                            .split(',')
                            .map((s) => s.trim())
                            .filter(Boolean),
                        })
                      }
                    />
                    <Switch checked={r.is_active} onCheckedChange={(v) => patchRule(r.id, { is_active: v })} />
                  </div>
                </div>
              ))}
              {rules.length === 0 && <p className="text-body-sm text-muted-foreground">No alert rules configured.</p>}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
