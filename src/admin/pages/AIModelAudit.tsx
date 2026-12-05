import { useCallback, useEffect, useMemo, useState } from 'react';
import { Activity, AlertTriangle, CheckCircle2, Clock, Loader2, RefreshCw, Route, ShieldCheck, Zap } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';

interface ModelResolution {
  provider: 'gemini' | 'openai';
  modelTier?: string;
  requestedModel: string;
  resolvedModel: string;
  configSource: string;
  aliasApplied: boolean;
  aliasSource?: string | null;
}

interface AiCallLog {
  id: string;
  request_id: string | null;
  function_name: string;
  provider: 'gemini' | 'openai';
  model_tier: string | null;
  requested_model: string;
  resolved_model: string;
  config_source: string;
  alias_applied: boolean;
  alias_source: string | null;
  status_code: number | null;
  was_successful: boolean;
  duration_ms: number | null;
  error_summary: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
}

interface HealthCheck {
  id: string;
  run_id: string;
  provider: 'gemini' | 'openai';
  model_tier: string;
  requested_model: string;
  resolved_model: string;
  config_source: string;
  alias_applied: boolean;
  alias_source: string | null;
  status: 'healthy' | 'degraded' | 'failed' | 'skipped';
  status_code: number | null;
  latency_ms: number | null;
  error_summary: string | null;
  metadata: Record<string, unknown> | null;
  checked_at: string;
}

interface AuditPayload {
  configuredModels: ModelResolution[];
  aliases: ModelResolution[];
  logs: AiCallLog[];
  healthChecks: HealthCheck[];
}

const emptyAudit: AuditPayload = {
  configuredModels: [],
  aliases: [],
  logs: [],
  healthChecks: [],
};

const fmt = (iso: string | null) => (iso ? new Date(iso).toLocaleString() : '—');

const statusBadge = (status: string, ok?: boolean) => {
  if (status === 'healthy' || ok) return <Badge className="bg-primary/10 text-primary border-primary/20">Healthy</Badge>;
  if (status === 'failed' || ok === false) return <Badge variant="destructive">Failed</Badge>;
  return <Badge variant="outline">{status}</Badge>;
};

export default function AIModelAudit() {
  const [payload, setPayload] = useState<AuditPayload>(emptyAudit);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [provider, setProvider] = useState<'all' | 'gemini' | 'openai'>('all');
  const [query, setQuery] = useState('');
  const [onlyAliases, setOnlyAliases] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase.functions.invoke('ai-model-audit', {
      body: {
        limit: 200,
        provider: provider === 'all' ? undefined : provider,
        onlyAliases,
      },
    });
    if (error) {
      toast.error('Could not load AI model audit');
      console.error('ai-model-audit failed', error);
    } else {
      setPayload((data as AuditPayload) || emptyAudit);
    }
    setLoading(false);
  }, [onlyAliases, provider]);

  useEffect(() => {
    void load();
  }, [load]);

  const runHealthCheck = async () => {
    setChecking(true);
    const { data, error } = await supabase.functions.invoke('ai-model-health-check', { body: {} });
    if (error) {
      toast.error('AI model health check failed');
      console.error('ai-model-health-check failed', error);
    } else {
      const summary = (data as { summary?: { total: number; healthy: number; failed: number } })?.summary;
      if (summary?.failed) {
        toast.error(`${summary.failed} of ${summary.total} model checks failed — alerts dispatched`);
      } else {
        toast.success(`All ${summary?.total ?? 0} model tiers and aliases passed`);
      }
      await load();
    }
    setChecking(false);
  };

  const filteredLogs = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return payload.logs;
    return payload.logs.filter((row) =>
      [row.function_name, row.provider, row.model_tier, row.requested_model, row.resolved_model, row.config_source, row.alias_source]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(needle)),
    );
  }, [payload.logs, query]);

  const latestByTier = useMemo(() => {
    const map = new Map<string, HealthCheck>();
    payload.healthChecks.forEach((row) => {
      const key = `${row.provider}:${row.model_tier}:${row.requested_model}`;
      if (!map.has(key)) map.set(key, row);
    });
    return map;
  }, [payload.healthChecks]);

  const metrics = useMemo(() => {
    const total = payload.logs.length;
    const failed = payload.logs.filter((row) => !row.was_successful).length;
    const aliased = payload.logs.filter((row) => row.alias_applied).length;
    const avgLatency = total
      ? Math.round(payload.logs.reduce((sum, row) => sum + Number(row.duration_ms || 0), 0) / total)
      : 0;
    return { total, failed, aliased, avgLatency };
  }, [payload.logs]);

  const stat = (label: string, value: string, icon: React.ReactNode, tone: 'ok' | 'warn' | 'bad' = 'ok') => (
    <Card className="card-minimal">
      <CardContent className="flex items-center gap-3 p-4">
        <div
          className={
            tone === 'bad'
              ? 'rounded-lg bg-destructive/10 p-2 text-destructive'
              : tone === 'warn'
                ? 'rounded-lg bg-accent p-2 text-accent-foreground'
                : 'rounded-lg bg-primary/10 p-2 text-primary'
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
        <div>
          <h1 className="sr-only">AI Model Audit</h1>
          <p className="text-body-sm text-muted-foreground">Runtime model resolution, retired-ID aliasing and health checks.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => void load()} disabled={loading || checking}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
            <span className="ml-2">Refresh</span>
          </Button>
          <Button onClick={() => void runHealthCheck()} disabled={loading || checking}>
            {checking ? <Loader2 className="h-4 w-4 animate-spin" /> : <Activity className="h-4 w-4" />}
            <span className="ml-2">Run model health check</span>
          </Button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {stat('Logged AI calls', String(metrics.total), <Route className="h-4 w-4" />)}
        {stat('Failed calls', String(metrics.failed), <AlertTriangle className="h-4 w-4" />, metrics.failed ? 'bad' : 'ok')}
        {stat('Alias-routed calls', String(metrics.aliased), <Zap className="h-4 w-4" />, metrics.aliased ? 'warn' : 'ok')}
        {stat('Avg latency', `${metrics.avgLatency} ms`, <Clock className="h-4 w-4" />)}
      </div>

      <Tabs defaultValue="models">
        <TabsList className="flex w-full justify-start overflow-x-auto">
          <TabsTrigger value="models">Configured tiers</TabsTrigger>
          <TabsTrigger value="logs">Runtime calls</TabsTrigger>
          <TabsTrigger value="aliases">Alias routing</TabsTrigger>
          <TabsTrigger value="health">Health history</TabsTrigger>
        </TabsList>

        <TabsContent value="models" className="mt-4">
          <Card className="card-minimal">
            <CardHeader>
              <CardTitle className="text-heading-sm">Configured model tiers</CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Provider</TableHead>
                    <TableHead>Tier</TableHead>
                    <TableHead>Resolved model</TableHead>
                    <TableHead>Config source</TableHead>
                    <TableHead>Latest check</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {payload.configuredModels.map((row) => {
                    const check = latestByTier.get(`${row.provider}:${row.modelTier}:${row.requestedModel}`);
                    return (
                      <TableRow key={`${row.provider}-${row.modelTier}`}>
                        <TableCell className="capitalize">{row.provider}</TableCell>
                        <TableCell>{row.modelTier || 'direct'}</TableCell>
                        <TableCell className="font-mono text-body-xs">{row.resolvedModel}</TableCell>
                        <TableCell className="font-mono text-body-xs">{row.configSource}</TableCell>
                        <TableCell>{check ? statusBadge(check.status) : <Badge variant="outline">Not checked</Badge>}</TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="logs" className="mt-4 space-y-3">
          <div className="flex flex-col gap-2 md:flex-row md:items-center">
            <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search function, model or alias" className="md:max-w-sm" />
            <Select value={provider} onValueChange={(value) => setProvider(value as 'all' | 'gemini' | 'openai')}>
              <SelectTrigger className="md:w-44">
                <SelectValue placeholder="Provider" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All providers</SelectItem>
                <SelectItem value="gemini">Gemini</SelectItem>
                <SelectItem value="openai">OpenAI</SelectItem>
              </SelectContent>
            </Select>
            <Button variant={onlyAliases ? 'default' : 'outline'} onClick={() => setOnlyAliases((value) => !value)}>
              <ShieldCheck className="h-4 w-4" />
              <span className="ml-2">Alias only</span>
            </Button>
          </div>
          <Card className="card-minimal">
            <CardContent className="overflow-x-auto p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Time</TableHead>
                    <TableHead>Function</TableHead>
                    <TableHead>Provider</TableHead>
                    <TableHead>Requested</TableHead>
                    <TableHead>Resolved</TableHead>
                    <TableHead>Alias route</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Latency</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredLogs.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={8} className="py-8 text-center text-muted-foreground">
                        No AI model calls recorded yet.
                      </TableCell>
                    </TableRow>
                  )}
                  {filteredLogs.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell className="whitespace-nowrap text-body-xs">{fmt(row.created_at)}</TableCell>
                      <TableCell className="font-medium">{row.function_name}</TableCell>
                      <TableCell className="capitalize">{row.provider}</TableCell>
                      <TableCell className="font-mono text-body-xs">{row.requested_model}</TableCell>
                      <TableCell className="font-mono text-body-xs">
                        <div className="flex flex-col gap-1">
                          <span>{row.resolved_model}</span>
                          {row.alias_applied && <Badge variant="outline">{row.alias_source || 'alias'}</Badge>}
                        </div>
                      </TableCell>
                      <TableCell className="font-mono text-body-xs text-muted-foreground">
                        {row.alias_applied
                          ? `${row.alias_source || row.requested_model} → ${row.model_tier || 'direct'}`
                          : '—'}
                      </TableCell>
                      <TableCell>{statusBadge(row.was_successful ? 'healthy' : 'failed', row.was_successful)}</TableCell>
                      <TableCell className="text-right">{row.duration_ms ?? '—'} ms</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="aliases" className="mt-4">
          <Card className="card-minimal">
            <CardHeader>
              <CardTitle className="text-heading-sm">Retired and legacy ID routing</CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Provider</TableHead>
                    <TableHead>Retired or legacy ID</TableHead>
                    <TableHead>Route</TableHead>
                    <TableHead>Resolved model</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {payload.aliases.map((row) => (
                    <TableRow key={`${row.provider}-${row.requestedModel}`}>
                      <TableCell className="capitalize">{row.provider}</TableCell>
                      <TableCell className="font-mono text-body-xs">{row.requestedModel}</TableCell>
                      <TableCell>{row.aliasApplied ? <Badge variant="outline">{row.aliasSource}</Badge> : <Badge variant="destructive">No alias</Badge>}</TableCell>
                      <TableCell className="font-mono text-body-xs">{row.resolvedModel}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="health" className="mt-4">
          <Card className="card-minimal">
            <CardHeader>
              <CardTitle className="text-heading-sm">Recent health checks</CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Checked</TableHead>
                    <TableHead>Provider</TableHead>
                    <TableHead>Tier</TableHead>
                    <TableHead>Resolved model</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Detail</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {payload.healthChecks.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                        No health checks have been run.
                      </TableCell>
                    </TableRow>
                  )}
                  {payload.healthChecks.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell className="whitespace-nowrap text-body-xs">{fmt(row.checked_at)}</TableCell>
                      <TableCell className="capitalize">{row.provider}</TableCell>
                      <TableCell>{row.model_tier}</TableCell>
                      <TableCell className="font-mono text-body-xs">{row.resolved_model}</TableCell>
                      <TableCell>{row.status === 'healthy' ? <CheckCircle2 className="h-4 w-4 text-primary" /> : statusBadge(row.status)}</TableCell>
                      <TableCell className="max-w-lg text-body-xs text-muted-foreground">
                        {row.error_summary || (row.latency_ms ? `${row.latency_ms} ms` : row.alias_source || '—')}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}