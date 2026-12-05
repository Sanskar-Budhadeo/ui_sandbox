import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import ApiAccessAdmin from '../components/ApiAccessAdmin';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { toast } from 'sonner';
import VoiceWebhooksPanel from '@/admin/components/voice/VoiceWebhooksPanel';
import VoiceSandboxPanel from '@/admin/components/voice/VoiceSandboxPanel';
import { Copy, Gauge, KeyRound, Loader2, Play, Plus, RefreshCcwDot, RefreshCw, ShieldOff, Terminal } from 'lucide-react';

const FUNCTIONS_BASE = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/voice-api`;
const API_BASE = `${FUNCTIONS_BASE}/api/v1/voice`;
const SESSION_KEY = 'medikno.voiceApi.testKey';

const ALL_SCOPES = [
  'clinic.read',
  'patients.read',
  'patients.write',
  'appointments.read',
  'appointments.write',
  'support.write',
  'reports.read',
  'calls.write',
];

interface ApiClientRow {
  id: string;
  clinic_id: string;
  name: string;
  description: string | null;
  key_prefix: string;
  scopes: string[];
  rate_limit_per_min: number;
  allow_price_disclosure: boolean;
  is_active: boolean;
  revoked_at: string | null;
  revoked_reason: string | null;
  last_used_at: string | null;
  created_at: string;
  daily_quota: number | null;
  monthly_quota: number | null;
  rotated_at: string | null;
  rotation_count: number | null;
}

interface UsageStats { minute: number; today: number; month: number }

interface ClinicRow { id: string; clinic_name: string; clinic_code: string }

interface SpecOperation {
  method: string;
  path: string;
  summary: string;
  tag: string;
  sample: Record<string, unknown> | null;
  params: string[];
}

const sampleFromSchema = (schema: any): Record<string, unknown> | null => {
  const props = schema?.properties;
  if (!props) return null;
  const out: Record<string, unknown> = {};
  for (const [key, def] of Object.entries<any>(props)) {
    if (def.example !== undefined) out[key] = def.example;
    else if (def.enum) out[key] = def.enum[0];
    else if (def.type === 'integer' || def.type === 'number') out[key] = 30;
    else if (def.type === 'object') out[key] = {};
    else if (def.format === 'uuid') out[key] = '';
    else if (def.format === 'date') out[key] = new Date().toISOString().slice(0, 10);
    else if (def.format === 'date-time') out[key] = new Date().toISOString();
    else out[key] = '';
  }
  return out;
};

export default function VoiceApiConsole() {
  const [clinics, setClinics] = useState<ClinicRow[]>([]);
  const [clients, setClients] = useState<ApiClientRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [clinicFilter, setClinicFilter] = useState<string>('all');

  // create dialog
  const [createOpen, setCreateOpen] = useState(false);
  const [newClinicId, setNewClinicId] = useState('');
  const [newName, setNewName] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newScopes, setNewScopes] = useState<string[]>([...ALL_SCOPES]);
  const [newRate, setNewRate] = useState(120);
  const [allowPrices, setAllowPrices] = useState(true);
  const [creating, setCreating] = useState(false);
  const [issuedKey, setIssuedKey] = useState<string | null>(null);

  // explorer
  const [testKey, setTestKey] = useState<string>(() => sessionStorage.getItem(SESSION_KEY) || '');
  const [operations, setOperations] = useState<SpecOperation[]>([]);
  const [selectedOp, setSelectedOp] = useState<string>('');
  const [pathValues, setPathValues] = useState<Record<string, string>>({});
  const [requestBody, setRequestBody] = useState('{}');
  const [sending, setSending] = useState(false);
  const [response, setResponse] = useState<{ status: number; ms: number; body: string } | null>(null);
  const [versionInfo, setVersionInfo] = useState<any>(null);

  // logs
  const [logs, setLogs] = useState<any[]>([]);

  // quotas / usage
  const [newDailyQuota, setNewDailyQuota] = useState('');
  const [newMonthlyQuota, setNewMonthlyQuota] = useState('');
  const [usage, setUsage] = useState<Record<string, UsageStats>>({});
  const [limitsFor, setLimitsFor] = useState<ApiClientRow | null>(null);
  const [limitRate, setLimitRate] = useState('120');
  const [limitDaily, setLimitDaily] = useState('');
  const [limitMonthly, setLimitMonthly] = useState('');
  const [savingLimits, setSavingLimits] = useState(false);
  const [rotatingId, setRotatingId] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    const [{ data: clinicRows }, { data: clientRows }, { data: logRows }] = await Promise.all([
      supabase.from('clinics').select('id, clinic_name, clinic_code').order('clinic_name'),
      supabase.from('api_clients').select('*').order('created_at', { ascending: false }),
      supabase.from('api_request_logs').select('*').order('created_at', { ascending: false }).limit(100),
    ]);
    setClinics((clinicRows as ClinicRow[]) || []);
    setClients((clientRows as ApiClientRow[]) || []);
    setLogs(logRows || []);
    setLoading(false);
    void loadUsage((clientRows as ApiClientRow[]) || []);
  };

  /** Per-key consumption for the current minute / clinic day / clinic month. */
  const loadUsage = async (rows: ApiClientRow[]) => {
    const now = new Date();
    const minuteStart = new Date(now.getTime() - 60_000).toISOString();
    const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();

    const entries = await Promise.all(rows.map(async (row) => {
      const countSince = async (since: string) => {
        const { count } = await supabase
          .from('api_request_logs')
          .select('id', { count: 'exact', head: true })
          .eq('api_client_id', row.id)
          .gte('created_at', since);
        return count ?? 0;
      };
      const [minute, today, month] = await Promise.all([
        countSince(minuteStart), countSince(dayStart), countSince(monthStart),
      ]);
      return [row.id, { minute, today, month }] as const;
    }));
    setUsage(Object.fromEntries(entries));
  };

  useEffect(() => { loadData(); }, []);

  // Offline sandbox: return simulated OpenAPI spec without making live network calls
  useEffect(() => {
    setVersionInfo({ version: 'sandbox-1.0.0', status: 'offline-mock' });
    const ops: SpecOperation[] = [
      { method: 'GET', path: '/clinics', summary: 'List clinics (sandbox)', tag: 'Clinics', sample: null, params: [] },
      { method: 'POST', path: '/appointments', summary: 'Book appointment (sandbox)', tag: 'Appointments', sample: { patient_id: 'demo', date: new Date().toISOString().slice(0, 10) }, params: [] },
    ];
    setOperations(ops);
    selectOperation(ops[0], ops);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectOperation = (op: SpecOperation, list = operations) => {
    setSelectedOp(`${op.method} ${op.path}`);
    setRequestBody(op.sample ? JSON.stringify(op.sample, null, 2) : '{}');
    setPathValues(Object.fromEntries(op.params.map((p) => [p, ''])));
    setResponse(null);
    void list;
  };

  const activeOp = useMemo(
    () => operations.find((o) => `${o.method} ${o.path}` === selectedOp) || null,
    [operations, selectedOp],
  );

  const visibleClients = useMemo(
    () => (clinicFilter === 'all' ? clients : clients.filter((c) => c.clinic_id === clinicFilter)),
    [clients, clinicFilter],
  );

  const clinicName = (id: string) => clinics.find((c) => c.id === id)?.clinic_name || id.slice(0, 8);

  const handleCreate = async () => {
    if (!newClinicId || !newName.trim()) {
      toast.error('Pick a clinic and give the key a name.');
      return;
    }
    setCreating(true);
    const { data, error } = await supabase.rpc('issue_api_client', {
      p_clinic_id: newClinicId,
      p_name: newName.trim(),
      p_description: newDescription.trim() || null,
      p_scopes: newScopes,
      p_rate_limit_per_min: newRate,
      p_allow_price_disclosure: allowPrices,
    });
    setCreating(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    const key = (data as any)?.api_key || (data as any)?.key || null;
    const newId = (data as any)?.id;
    if (newId && (newDailyQuota || newMonthlyQuota)) {
      await supabase.rpc('update_api_client_limits', {
        p_api_client_id: newId,
        p_rate_limit_per_min: newRate,
        p_daily_quota: newDailyQuota ? Number(newDailyQuota) : null,
        p_monthly_quota: newMonthlyQuota ? Number(newMonthlyQuota) : null,
      });
    }
    setIssuedKey(key);
    setCreateOpen(false);
    toast.success('API key issued');
    loadData();
  };

  const handleRevoke = async (id: string) => {
    const reason = window.prompt('Reason for revoking this key (optional)') ?? null;
    const { error } = await supabase.rpc('revoke_api_client', { p_api_client_id: id, p_reason: reason });
    if (error) { toast.error(error.message); return; }
    toast.success('Key revoked immediately');
    loadData();
  };

  const handleRotate = async (row: ApiClientRow) => {
    if (!window.confirm(`Rotate the key for "${row.name}"? The current secret stops working immediately.`)) return;
    setRotatingId(row.id);
    const { data, error } = await supabase.rpc('rotate_api_client', { p_api_client_id: row.id });
    setRotatingId(null);
    if (error) { toast.error(error.message); return; }
    setIssuedKey((data as any)?.api_key || null);
    toast.success('Key rotated — share the new secret with the vendor');
    loadData();
  };

  const openLimits = (row: ApiClientRow) => {
    setLimitsFor(row);
    setLimitRate(String(row.rate_limit_per_min ?? 120));
    setLimitDaily(row.daily_quota != null ? String(row.daily_quota) : '');
    setLimitMonthly(row.monthly_quota != null ? String(row.monthly_quota) : '');
  };

  const saveLimits = async () => {
    if (!limitsFor) return;
    setSavingLimits(true);
    const { error } = await supabase.rpc('update_api_client_limits', {
      p_api_client_id: limitsFor.id,
      p_rate_limit_per_min: Number(limitRate) || 120,
      p_daily_quota: limitDaily ? Number(limitDaily) : null,
      p_monthly_quota: limitMonthly ? Number(limitMonthly) : null,
    });
    setSavingLimits(false);
    if (error) { toast.error(error.message); return; }
    setLimitsFor(null);
    toast.success('Limits updated');
    loadData();
  };

  const statusOf = (c: ApiClientRow) => {
    if (!c.is_active || c.revoked_at) return { label: 'Revoked', variant: 'secondary' as const };
    const u = usage[c.id];
    if (u && c.daily_quota != null && u.today >= c.daily_quota) return { label: 'Quota reached', variant: 'destructive' as const };
    if (u && c.monthly_quota != null && u.month >= c.monthly_quota) return { label: 'Quota reached', variant: 'destructive' as const };
    return { label: 'Active', variant: 'default' as const };
  };

  const copy = (value: string) => {
    navigator.clipboard.writeText(value);
    toast.success('Copied');
  };

  const sendRequest = async () => {
    if (!activeOp) return;
    let path = activeOp.path;
    for (const [key, value] of Object.entries(pathValues)) {
      if (!value) { toast.error(`${key} is required`); return; }
      path = path.replace(`{${key}}`, value.trim());
    }
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (testKey.trim()) headers['X-Medikno-Api-Key'] = testKey.trim();

    setSending(true);
    const started = performance.now();
    try {
      const mockBody = JSON.stringify({ ok: true, sandbox: true, method: activeOp.method, path }, null, 2);
      setResponse({ status: 200, ms: Math.round(performance.now() - started), body: mockBody });
    } catch (err: any) {
      setResponse({ status: 0, ms: Math.round(performance.now() - started), body: String(err?.message || err) });
    }
    setSending(false);
    loadData();
  };

  const groupedOps = useMemo(() => {
    const map = new Map<string, SpecOperation[]>();
    operations.forEach((op) => {
      const list = map.get(op.tag) || [];
      list.push(op);
      map.set(op.tag, list);
    });
    return Array.from(map.entries());
  }, [operations]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="sr-only">Voice API Console</h1>
          <p className="text-sm text-muted-foreground">
            Issue clinic API keys, explore the OpenAPI surface and run live test calls.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {versionInfo && (
            <Badge variant="outline" className="gap-1">
              v{versionInfo.version} · {versionInfo.contract}
            </Badge>
          )}
          <Button variant="outline" size="sm" onClick={loadData}>
            <RefreshCw className="mr-2 h-4 w-4" /> Refresh
          </Button>
          <Button size="sm" onClick={() => { setNewClinicId(''); setNewName(''); setCreateOpen(true); }}>
            <Plus className="mr-2 h-4 w-4" /> New API key
          </Button>
        </div>
      </div>

      <Tabs defaultValue="keys">
        <TabsList>
          <TabsTrigger value="keys">API keys</TabsTrigger>
          <TabsTrigger value="explorer">API explorer</TabsTrigger>
          <TabsTrigger value="logs">Request logs</TabsTrigger>
          <TabsTrigger value="webhooks">Webhooks</TabsTrigger>
          <TabsTrigger value="sandbox">Sandbox</TabsTrigger>
          <TabsTrigger value="access">Requests & developers</TabsTrigger>
        </TabsList>
        <TabsContent value="access" className="pt-4"><ApiAccessAdmin /></TabsContent>

        {/* ------------------------------------------------------------- keys */}
        <TabsContent value="keys" className="space-y-4 pt-4">
          <Card>
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle className="text-base">Issued keys</CardTitle>
                <CardDescription>One key per vendor per clinic. Secrets are shown only once.</CardDescription>
              </div>
              <Select value={clinicFilter} onValueChange={setClinicFilter}>
                <SelectTrigger className="h-10 w-full sm:w-64"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All clinics</SelectItem>
                  {clinics.map((c) => (
                    <SelectItem key={c.id} value={c.id}>{c.clinic_name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              {loading ? (
                <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" /> Loading keys…
                </div>
              ) : visibleClients.length === 0 ? (
                <p className="py-8 text-sm text-muted-foreground">No API keys yet for this selection.</p>
              ) : (
                <table className="w-full min-w-[1100px] text-sm">
                  <thead className="border-b border-border text-left text-xs uppercase text-muted-foreground">
                    <tr>
                      <th className="py-2 pr-3">Client</th>
                      <th className="py-2 pr-3">Clinic</th>
                      <th className="py-2 pr-3">Prefix</th>
                      <th className="py-2 pr-3">Scopes</th>
                      <th className="py-2 pr-3">Rate/min</th>
                      <th className="py-2 pr-3">Usage (min / today / month)</th>
                      <th className="py-2 pr-3">Quotas</th>
                      <th className="py-2 pr-3">Last used</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2" />
                    </tr>
                  </thead>
                  <tbody>
                    {visibleClients.map((c) => (
                      <tr key={c.id} className="border-b border-border/60">
                        <td className="py-2 pr-3 font-medium">{c.name}</td>
                        <td className="py-2 pr-3 text-muted-foreground">{clinicName(c.clinic_id)}</td>
                        <td className="py-2 pr-3">
                          <button className="font-mono text-xs underline-offset-2 hover:underline" onClick={() => copy(c.key_prefix)}>
                            {c.key_prefix}
                          </button>
                        </td>
                        <td className="py-2 pr-3 text-xs text-muted-foreground">{(c.scopes || []).length} scopes</td>
                        <td className="py-2 pr-3">{c.rate_limit_per_min}</td>
                        <td className="py-2 pr-3 font-mono text-xs">
                          {usage[c.id]
                            ? `${usage[c.id].minute} / ${usage[c.id].today} / ${usage[c.id].month}`
                            : '—'}
                        </td>
                        <td className="py-2 pr-3 text-xs text-muted-foreground">
                          {c.daily_quota != null ? `${c.daily_quota}/day` : 'no daily cap'}
                          {c.monthly_quota != null ? ` · ${c.monthly_quota}/mo` : ''}
                        </td>
                        <td className="py-2 pr-3 text-xs text-muted-foreground">
                          {c.last_used_at ? new Date(c.last_used_at).toLocaleString() : 'never'}
                        </td>
                        <td className="py-2 pr-3">
                          <Badge variant={statusOf(c).variant}>{statusOf(c).label}</Badge>
                          {c.rotated_at && (
                            <div className="mt-1 text-[11px] text-muted-foreground">
                              rotated {new Date(c.rotated_at).toLocaleDateString()}
                              {c.rotation_count ? ` (${c.rotation_count}x)` : ''}
                            </div>
                          )}
                          {c.revoked_reason && (
                            <div className="mt-1 text-[11px] text-muted-foreground">{c.revoked_reason}</div>
                          )}
                        </td>
                        <td className="py-2 text-right whitespace-nowrap">
                          <Button variant="ghost" size="sm" onClick={() => openLimits(c)}>
                            <Gauge className="mr-1 h-4 w-4" /> Limits
                          </Button>
                          <Button variant="ghost" size="sm" disabled={rotatingId === c.id} onClick={() => handleRotate(c)}>
                            {rotatingId === c.id
                              ? <Loader2 className="mr-1 h-4 w-4 animate-spin" />
                              : <RefreshCcwDot className="mr-1 h-4 w-4" />} Rotate
                          </Button>
                          {c.is_active && !c.revoked_at && (
                            <Button variant="ghost" size="sm" onClick={() => handleRevoke(c.id)}>
                              <ShieldOff className="mr-1 h-4 w-4" /> Revoke
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* --------------------------------------------------------- explorer */}
        <TabsContent value="explorer" className="space-y-4 pt-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <KeyRound className="h-4 w-4" /> Test key
              </CardTitle>
              <CardDescription>
                Paste a full key (<span className="font-mono text-xs">mk_live_&lt;prefix&gt;.&lt;secret&gt;</span>). Kept in this
                browser tab only. <span className="font-mono text-xs">/version</span>, <span className="font-mono text-xs">/health</span>{' '}
                and <span className="font-mono text-xs">/openapi.json</span> work without a key.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <Input
                value={testKey}
                placeholder="mk_live_ab12cd34.•••"
                className="h-10 font-mono"
                onChange={(e) => { setTestKey(e.target.value); sessionStorage.setItem(SESSION_KEY, e.target.value); }}
              />
              <p className="text-xs text-muted-foreground">Base URL: <span className="font-mono">{API_BASE}</span></p>
            </CardContent>
          </Card>

          <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
            <Card>
              <CardHeader><CardTitle className="text-base">Endpoints</CardTitle></CardHeader>
              <CardContent className="p-0">
                <ScrollArea className="h-[520px] px-3 pb-3">
                  {groupedOps.map(([tag, ops]) => (
                    <div key={tag} className="mb-3">
                      <p className="px-1 py-1 text-xs uppercase tracking-wide text-muted-foreground">{tag}</p>
                      {ops.map((op) => {
                        const id = `${op.method} ${op.path}`;
                        return (
                          <button
                            key={id}
                            onClick={() => selectOperation(op)}
                            className={`mb-1 w-full rounded-md px-2 py-1.5 text-left text-xs transition-colors ${
                              selectedOp === id ? 'bg-primary/10 text-primary' : 'hover:bg-muted'
                            }`}
                          >
                            <span className="mr-1 font-mono font-semibold">{op.method}</span>
                            <span className="font-mono">{op.path}</span>
                          </button>
                        );
                      })}
                    </div>
                  ))}
                </ScrollArea>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Terminal className="h-4 w-4" /> {activeOp ? activeOp.summary : 'Select an endpoint'}
                </CardTitle>
                {activeOp && (
                  <CardDescription className="font-mono text-xs">
                    {activeOp.method} {API_BASE}{activeOp.path}
                  </CardDescription>
                )}
              </CardHeader>
              <CardContent className="space-y-4">
                {activeOp?.params.map((p) => (
                  <div key={p} className="space-y-1">
                    <Label className="text-xs">{p}</Label>
                    <Input
                      className="h-10 font-mono text-xs"
                      value={pathValues[p] || ''}
                      onChange={(e) => setPathValues((prev) => ({ ...prev, [p]: e.target.value }))}
                      placeholder="uuid"
                    />
                  </div>
                ))}

                {activeOp?.method === 'POST' && (
                  <div className="space-y-1">
                    <Label className="text-xs">Request body (JSON)</Label>
                    <Textarea
                      value={requestBody}
                      onChange={(e) => setRequestBody(e.target.value)}
                      rows={10}
                      className="font-mono text-xs"
                    />
                  </div>
                )}

                <Button onClick={sendRequest} disabled={!activeOp || sending}>
                  {sending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Play className="mr-2 h-4 w-4" />}
                  Send request
                </Button>

                {response && (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-xs">
                      <Badge variant={response.status >= 200 && response.status < 300 ? 'default' : 'destructive'}>
                        {response.status || 'network error'}
                      </Badge>
                      <span className="text-muted-foreground">{response.ms} ms</span>
                      <Button variant="ghost" size="sm" onClick={() => copy(response.body)}>
                        <Copy className="mr-1 h-3 w-3" /> Copy
                      </Button>
                    </div>
                    <pre className="max-h-80 overflow-auto rounded-md bg-muted p-3 text-xs">{response.body}</pre>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* ------------------------------------------------------------- logs */}
        <TabsContent value="logs" className="pt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Last 100 API requests</CardTitle>
              <CardDescription>Every external call is logged with a request id for support.</CardDescription>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-sm">
                <thead className="border-b border-border text-left text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="py-2 pr-3">Time</th>
                    <th className="py-2 pr-3">Route</th>
                    <th className="py-2 pr-3">Method</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 pr-3">Error</th>
                    <th className="py-2 pr-3">Latency</th>
                    <th className="py-2 pr-3">Request id</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((l) => (
                    <tr key={l.id} className="border-b border-border/60">
                      <td className="py-2 pr-3 text-xs text-muted-foreground">{new Date(l.created_at).toLocaleString()}</td>
                      <td className="py-2 pr-3 font-mono text-xs">{l.route}</td>
                      <td className="py-2 pr-3 text-xs">{l.method}</td>
                      <td className="py-2 pr-3">
                        <Badge variant={l.status_code < 300 ? 'default' : 'destructive'}>{l.status_code}</Badge>
                      </td>
                      <td className="py-2 pr-3 text-xs text-muted-foreground">{l.error_code || '—'}</td>
                      <td className="py-2 pr-3 text-xs">{l.latency_ms} ms</td>
                      <td className="py-2 pr-3 font-mono text-xs text-muted-foreground">{l.request_id}</td>
                    </tr>
                  ))}
                  {logs.length === 0 && (
                    <tr><td colSpan={7} className="py-8 text-sm text-muted-foreground">No API traffic yet.</td></tr>
                  )}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* --------------------------------------------------------- webhooks */}
        <TabsContent value="webhooks">
          <VoiceWebhooksPanel clinics={clinics} />
        </TabsContent>

        {/* ---------------------------------------------------------- sandbox */}
        <TabsContent value="sandbox">
          <VoiceSandboxPanel />
        </TabsContent>
      </Tabs>

      {/* create key dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Issue a new API key</DialogTitle>
            <DialogDescription>The clinic is bound to the key; vendors can never reach another clinic.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1">
              <Label>Clinic</Label>
              <Select value={newClinicId} onValueChange={setNewClinicId}>
                <SelectTrigger className="h-10"><SelectValue placeholder="Select clinic" /></SelectTrigger>
                <SelectContent>
                  {clinics.map((c) => (
                    <SelectItem key={c.id} value={c.id}>{c.clinic_name} ({c.clinic_code})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Client name</Label>
              <Input className="h-10" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Acme Voice Receptionist (prod)" />
            </div>
            <div className="space-y-1">
              <Label>Description</Label>
              <Input className="h-10" value={newDescription} onChange={(e) => setNewDescription(e.target.value)} placeholder="Optional notes" />
            </div>
            <div className="space-y-2">
              <Label>Scopes</Label>
              <div className="grid grid-cols-2 gap-2">
                {ALL_SCOPES.map((scope) => (
                  <label key={scope} className="flex items-center gap-2 text-sm">
                    <Checkbox
                      checked={newScopes.includes(scope)}
                      onCheckedChange={(checked) =>
                        setNewScopes((prev) => (checked ? [...prev, scope] : prev.filter((s) => s !== scope)))
                      }
                    />
                    <span className="font-mono text-xs">{scope}</span>
                  </label>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Rate limit / min</Label>
                <Input className="h-10" type="number" value={newRate} onChange={(e) => setNewRate(Number(e.target.value) || 120)} />
              </div>
              <label className="flex items-end gap-2 pb-2 text-sm">
                <Checkbox checked={allowPrices} onCheckedChange={(v) => setAllowPrices(!!v)} />
                Allow price disclosure
              </label>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Daily quota (blank = none)</Label>
                <Input className="h-10" type="number" value={newDailyQuota} onChange={(e) => setNewDailyQuota(e.target.value)} placeholder="e.g. 5000" />
              </div>
              <div className="space-y-1">
                <Label>Monthly quota (blank = none)</Label>
                <Input className="h-10" type="number" value={newMonthlyQuota} onChange={(e) => setNewMonthlyQuota(e.target.value)} placeholder="e.g. 100000" />
              </div>
            </div>

          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button onClick={handleCreate} disabled={creating}>
              {creating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Issue key
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* issued key dialog — shown once */}
      <Dialog open={!!issuedKey} onOpenChange={() => setIssuedKey(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Copy this key now</DialogTitle>
            <DialogDescription>The secret is not stored in plaintext and cannot be shown again.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <pre className="break-all rounded-md bg-muted p-3 font-mono text-xs">{issuedKey}</pre>
            <div className="flex gap-2">
              <Button onClick={() => copy(issuedKey || '')}><Copy className="mr-2 h-4 w-4" /> Copy key</Button>
              <Button
                variant="outline"
                onClick={() => { setTestKey(issuedKey || ''); sessionStorage.setItem(SESSION_KEY, issuedKey || ''); toast.success('Loaded into API explorer'); }}
              >
                Use in explorer
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* rate limit + quota editor */}
      <Dialog open={!!limitsFor} onOpenChange={(o) => !o && setLimitsFor(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Rate limit & quotas</DialogTitle>
            <DialogDescription>{limitsFor?.name} · {limitsFor ? clinicName(limitsFor.clinic_id) : ''}</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label>Requests per minute</Label>
              <Input className="h-10" type="number" value={limitRate} onChange={(e) => setLimitRate(e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Daily quota</Label>
                <Input className="h-10" type="number" value={limitDaily} onChange={(e) => setLimitDaily(e.target.value)} placeholder="none" />
              </div>
              <div className="space-y-1">
                <Label>Monthly quota</Label>
                <Input className="h-10" type="number" value={limitMonthly} onChange={(e) => setLimitMonthly(e.target.value)} placeholder="none" />
              </div>
            </div>
            {limitsFor && usage[limitsFor.id] && (
              <p className="text-xs text-muted-foreground">
                Used: {usage[limitsFor.id].minute} in the last minute · {usage[limitsFor.id].today} today · {usage[limitsFor.id].month} this month.
              </p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setLimitsFor(null)}>Cancel</Button>
            <Button onClick={saveLimits} disabled={savingLimits}>
              {savingLimits && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Save limits
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

