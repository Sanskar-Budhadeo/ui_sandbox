import { useCallback, useEffect, useMemo, useState } from 'react';
import { Bot, CreditCard, Loader2, MessageCircle, RefreshCw, Save, Server, Sparkles } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from 'sonner';
import { ClinicVideoPanel } from '@/components/marketing/ClinicVideoPanel';
import { ClinicWhatsAppBotPanel } from '@/components/marketing/ClinicWhatsAppBotPanel';
import { ClinicBotInbox } from '@/components/marketing/ClinicBotInbox';
import { WhatsAppPartnerHub } from '../components/WhatsAppPartnerHub';
import { CreatePlanDialog } from '../components/CreatePlanDialog';

interface Plan {
  id: string;
  plan_code: string;
  plan_label: string;
  price: number;
  currency: string;
  billing_cycle: string;
  max_branches: number;
  max_kiosks: number;
  max_seats: number;
  quotas: Record<string, number>;
  features: Record<string, boolean>;
  is_active: boolean;
}

interface Clinic {
  id: string;
  clinic_name: string;
  clinic_code: string | null;
  is_active: boolean;
  is_sandbox: boolean | null;
}

interface Subscription {
  id: string;
  clinic_id: string;
  plan_id: string | null;
  status: string;
  seats: number;
  started_at: string;
  renews_at: string | null;
  trial_ends_at: string | null;
}

interface Entitlement {
  id: string;
  clinic_id: string;
  feature_key: string;
  enabled: boolean;
}

interface UsageRow {
  clinic_id: string | null;
  metric: string;
  usage_date: string;
  usage_count: number;
}

const STATUSES = ['trial', 'active', 'past_due', 'suspended', 'cancelled'];
const FEATURE_KEYS = ['dermatoscope', 'digital_twin', 'voice_api', 'academy', 'clinical_trials', 'diet', 'lab', 'instagram'];

export default function AdminSubscriptions() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [clinics, setClinics] = useState<Clinic[]>([]);
  const [subs, setSubs] = useState<Subscription[]>([]);
  const [entitlements, setEntitlements] = useState<Entitlement[]>([]);
  const [usage, setUsage] = useState<UsageRow[]>([]);
  const [selectedClinic, setSelectedClinic] = useState<string>(() => new URLSearchParams(window.location.search).get('clinic') || localStorage.getItem('admin.subscriptions.clinic') || '');

  const initialParams = new URLSearchParams(window.location.search);
  const [tab, setTab] = useState(() => { const t = initialParams.get('tab'); return t === 'partner' ? 'whatsapp' : t || 'clinic'; });
  const [waTab, setWaTab] = useState(() => (initialParams.get('tab') === 'partner' ? 'fleet' : initialParams.get('wa') || 'bot'));

  useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.set('tab', tab);
    if (tab === 'whatsapp') url.searchParams.set('wa', waTab); else url.searchParams.delete('wa');
    window.history.replaceState(window.history.state, '', url);
  }, [tab, waTab]);

  const load = useCallback(async () => {
    setLoading(true);
    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const [planRes, clinicRes, subRes, entRes, usageRes] = await Promise.all([
      supabase.from('platform_plans' as any).select('*').order('display_order'),
      supabase.from('clinics').select('id, clinic_name, clinic_code, is_active, is_sandbox').order('clinic_name'),
      supabase.from('clinic_subscriptions' as any).select('*'),
      supabase.from('clinic_entitlements' as any).select('*'),
      supabase.from('platform_usage_daily' as any).select('clinic_id, metric, usage_date, usage_count').gte('usage_date', since),
    ]);
    if (planRes.error) toast.error('Could not load plans');
    setPlans(((planRes.data as any[]) || []) as Plan[]);
    setClinics(((clinicRes.data as any[]) || []) as Clinic[]);
    setSubs(((subRes.data as any[]) || []) as Subscription[]);
    setEntitlements(((entRes.data as any[]) || []) as Entitlement[]);
    setUsage(((usageRes.data as any[]) || []) as UsageRow[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!clinics.length) return;
    if (!selectedClinic || !clinics.some((c) => c.id === selectedClinic)) setSelectedClinic(clinics[0].id);
  }, [clinics, selectedClinic]);

  useEffect(() => {
    if (!selectedClinic) return;
    localStorage.setItem('admin.subscriptions.clinic', selectedClinic);
    const url = new URL(window.location.href);
    url.searchParams.set('clinic', selectedClinic);
    window.history.replaceState(window.history.state, '', url);
  }, [selectedClinic]);

  const sub = useMemo(() => subs.find((s) => s.clinic_id === selectedClinic) || null, [subs, selectedClinic]);
  const plan = useMemo(() => plans.find((p) => p.id === sub?.plan_id) || null, [plans, sub]);

  const clinicEntitlements = useMemo(() => {
    const map = new Map<string, boolean>();
    FEATURE_KEYS.forEach((k) => map.set(k, Boolean(plan?.features?.[k])));
    entitlements.filter((e) => e.clinic_id === selectedClinic).forEach((e) => map.set(e.feature_key, e.enabled));
    return map;
  }, [entitlements, selectedClinic, plan]);

  const clinicUsage = useMemo(() => {
    const map = new Map<string, number>();
    usage.filter((u) => u.clinic_id === selectedClinic).forEach((u) => {
      map.set(u.metric, (map.get(u.metric) || 0) + Number(u.usage_count || 0));
    });
    return map;
  }, [usage, selectedClinic]);

  const saveSubscription = async (patch: Partial<Subscription>) => {
    if (!selectedClinic) return;
    setSaving(true);
    const payload = { clinic_id: selectedClinic, ...(sub || {}), ...patch } as any;
    delete payload.created_at;
    delete payload.updated_at;
    const { error } = await supabase.from('clinic_subscriptions' as any).upsert(payload, { onConflict: 'clinic_id' });
    if (error) toast.error(`Save failed: ${error.message}`);
    else {
      toast.success('Subscription saved');
      await load();
    }
    setSaving(false);
  };

  const toggleEntitlement = async (featureKey: string, enabled: boolean) => {
    if (!selectedClinic) return;
    const { error } = await supabase
      .from('clinic_entitlements' as any)
      .upsert({ clinic_id: selectedClinic, feature_key: featureKey, enabled } as any, { onConflict: 'clinic_id,feature_key' });
    if (error) toast.error(`Could not update ${featureKey}`);
    else {
      setEntitlements((prev) => {
        const next = prev.filter((e) => !(e.clinic_id === selectedClinic && e.feature_key === featureKey));
        return [...next, { id: `${selectedClinic}-${featureKey}`, clinic_id: selectedClinic, feature_key: featureKey, enabled }];
      });
    }
  };

  const currentClinic = clinics.find((c) => c.id === selectedClinic);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-body-sm text-muted-foreground">Plans, per-clinic feature access, quotas and usage.</p>
        <Button variant="outline" size="sm" onClick={() => void load()} disabled={loading}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
          <span className="ml-2">Refresh</span>
        </Button>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="w-full justify-start overflow-x-auto">
          <TabsTrigger value="clinic">Clinic subscription</TabsTrigger>
          <TabsTrigger value="plans">Plans</TabsTrigger>
          <TabsTrigger value="overview">All clinics</TabsTrigger>
          <TabsTrigger value="whatsapp" className="gap-1.5"><MessageCircle className="h-4 w-4" /> WhatsApp</TabsTrigger>
        </TabsList>

        <TabsContent value="clinic" className="mt-4 space-y-4">
          <Card className="card-minimal">
            <CardHeader>
              <CardTitle className="text-heading-sm">Select clinic</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-3">
              <div className="space-y-1.5">
                <Label>Clinic</Label>
                <Select value={selectedClinic} onValueChange={setSelectedClinic}>
                  <SelectTrigger className="h-10">
                    <SelectValue placeholder="Select clinic" />
                  </SelectTrigger>
                  <SelectContent>
                    {clinics.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.clinic_name}
                        {c.is_sandbox ? ' (sandbox)' : ''}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Plan</Label>
                <Select value={sub?.plan_id || ''} onValueChange={(v) => saveSubscription({ plan_id: v })}>
                  <SelectTrigger className="h-10">
                    <SelectValue placeholder="No plan assigned" />
                  </SelectTrigger>
                  <SelectContent>
                    {plans.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.plan_label} — ₹{Number(p.price).toLocaleString('en-IN')}/{p.billing_cycle}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Status</Label>
                <Select value={sub?.status || 'trial'} onValueChange={(v) => saveSubscription({ status: v })}>
                  <SelectTrigger className="h-10">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {STATUSES.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s.replace('_', ' ')}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Seats</Label>
                <Input
                  type="number"
                  className="h-10"
                  defaultValue={sub?.seats ?? plan?.max_seats ?? 5}
                  onBlur={(e) => saveSubscription({ seats: Number(e.target.value) })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Renews on</Label>
                <Input
                  type="date"
                  className="h-10"
                  defaultValue={sub?.renews_at || ''}
                  onBlur={(e) => saveSubscription({ renews_at: e.target.value || null })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Trial ends</Label>
                <Input
                  type="date"
                  className="h-10"
                  defaultValue={sub?.trial_ends_at || ''}
                  onBlur={(e) => saveSubscription({ trial_ends_at: e.target.value || null })}
                />
              </div>
            </CardContent>
          </Card>

          {selectedClinic && <ClinicVideoPanel key={selectedClinic} clinicId={selectedClinic} admin />}

          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="card-minimal">
              <CardHeader>
                <CardTitle className="text-heading-sm flex items-center gap-2">
                  <Sparkles className="h-4 w-4" /> Feature entitlements
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {FEATURE_KEYS.map((key) => (
                  <div key={key} className="flex items-center justify-between rounded-lg border border-border px-3 py-2">
                    <div>
                      <p className="font-medium capitalize">{key.replace('_', ' ')}</p>
                      <p className="text-body-xs text-muted-foreground">
                        Plan default: {plan?.features?.[key] ? 'enabled' : 'disabled'}
                      </p>
                    </div>
                    <Switch checked={clinicEntitlements.get(key) || false} onCheckedChange={(v) => void toggleEntitlement(key, v)} />
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card className="card-minimal">
              <CardHeader>
                <CardTitle className="text-heading-sm">Usage vs quota (last 30 days)</CardTitle>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Metric</TableHead>
                      <TableHead className="text-right">Used</TableHead>
                      <TableHead className="text-right">Quota</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {Object.keys(plan?.quotas || {}).length === 0 && (
                      <TableRow>
                        <TableCell colSpan={3} className="text-center text-muted-foreground">
                          Assign a plan to see quotas.
                        </TableCell>
                      </TableRow>
                    )}
                    {Object.entries(plan?.quotas || {}).map(([metric, quota]) => {
                      const used = clinicUsage.get(metric) || 0;
                      const over = Number(quota) > 0 && used > Number(quota);
                      return (
                        <TableRow key={metric}>
                          <TableCell className="capitalize">{metric.replace(/_/g, ' ')}</TableCell>
                          <TableCell className="text-right">
                            {over ? <Badge variant="destructive">{used}</Badge> : used}
                          </TableCell>
                          <TableCell className="text-right">{Number(quota).toLocaleString('en-IN')}</TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
                {currentClinic && (
                  <p className="mt-3 text-body-xs text-muted-foreground">
                    {currentClinic.clinic_name} · {currentClinic.clinic_code || 'no code'} ·{' '}
                    {currentClinic.is_active ? 'active' : 'inactive'}
                  </p>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="plans" className="mt-4">
          <Card className="card-minimal">
            <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
              <CardTitle className="text-heading-sm flex items-center gap-2">
                <CreditCard className="h-4 w-4" /> Platform plans
              </CardTitle>
              <CreatePlanDialog nextOrder={plans.length + 1} onCreated={() => void load()} />
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Plan</TableHead>
                    <TableHead className="text-right">Price</TableHead>
                    <TableHead className="text-right">Branches</TableHead>
                    <TableHead className="text-right">Kiosks</TableHead>
                    <TableHead className="text-right">Seats</TableHead>
                    <TableHead>Features</TableHead>
                    <TableHead>Active</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {plans.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell>
                        <p className="font-medium">{p.plan_label}</p>
                        <p className="font-mono text-body-xs text-muted-foreground">{p.plan_code}</p>
                      </TableCell>
                      <TableCell className="text-right">
                        <Input
                          type="number"
                          className="h-9 w-28 text-right"
                          defaultValue={p.price}
                          onBlur={async (e) => {
                            const price = Number(e.target.value);
                            const { error } = await supabase.from('platform_plans' as any).update({ price } as any).eq('id', p.id);
                            if (error) toast.error('Could not update price');
                            else toast.success(`${p.plan_label} price updated`);
                          }}
                        />
                      </TableCell>
                      <TableCell className="text-right">{p.max_branches}</TableCell>
                      <TableCell className="text-right">{p.max_kiosks}</TableCell>
                      <TableCell className="text-right">{p.max_seats}</TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {Object.entries(p.features || {})
                            .filter(([, v]) => v)
                            .map(([k]) => (
                              <Badge key={k} variant="secondary" className="text-body-xs">
                                {k}
                              </Badge>
                            ))}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Switch
                          checked={p.is_active}
                          onCheckedChange={async (v) => {
                            setPlans((prev) => prev.map((x) => (x.id === p.id ? { ...x, is_active: v } : x)));
                            await supabase.from('platform_plans' as any).update({ is_active: v } as any).eq('id', p.id);
                          }}
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="overview" className="mt-4">
          <Card className="card-minimal">
            <CardHeader>
              <CardTitle className="text-heading-sm">Clinic subscription overview</CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Clinic</TableHead>
                    <TableHead>Plan</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Renews</TableHead>
                    <TableHead className="text-right">Seats</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {clinics.map((c) => {
                    const s = subs.find((x) => x.clinic_id === c.id);
                    const p = plans.find((x) => x.id === s?.plan_id);
                    return (
                      <TableRow key={c.id} className="cursor-pointer" onClick={() => setSelectedClinic(c.id)}>
                        <TableCell>
                          {c.clinic_name}
                          {c.is_sandbox && (
                            <Badge variant="outline" className="ml-2 text-body-xs">
                              sandbox
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell>{p?.plan_label || <span className="text-muted-foreground">Unassigned</span>}</TableCell>
                        <TableCell>
                          <Badge variant={s?.status === 'active' ? 'secondary' : s?.status === 'suspended' ? 'destructive' : 'outline'}>
                            {s?.status || 'none'}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-body-xs">{s?.renews_at || '—'}</TableCell>
                        <TableCell className="text-right">{s?.seats ?? '—'}</TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="whatsapp" className="mt-4 space-y-4">
          <Card className="card-minimal">
            <CardContent className="flex flex-wrap items-end gap-4 pt-6">
              <div className="min-w-[240px] flex-1 space-y-1.5">
                <Label>Clinic</Label>
                <Select value={selectedClinic} onValueChange={setSelectedClinic}>
                  <SelectTrigger className="h-10">
                    <SelectValue placeholder="Select clinic" />
                  </SelectTrigger>
                  <SelectContent>
                    {clinics.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.clinic_name}
                        {c.is_sandbox ? ' (sandbox)' : ''}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <p className="text-body-xs text-muted-foreground max-w-md">
                WhatsApp is billed separately from the clinic plan: bot add-on, message credits, numbers and live chat are managed here.
              </p>
            </CardContent>
          </Card>
          <Tabs value={waTab} onValueChange={setWaTab}>
            <TabsList className="w-full justify-start overflow-x-auto">
              <TabsTrigger value="bot" className="gap-1.5"><Bot className="h-4 w-4" /> Subscription &amp; bot</TabsTrigger>
              <TabsTrigger value="chat" className="gap-1.5"><MessageCircle className="h-4 w-4" /> Live chat</TabsTrigger>
              <TabsTrigger value="fleet" className="gap-1.5"><Server className="h-4 w-4" /> Numbers &amp; instances</TabsTrigger>
            </TabsList>
            <TabsContent value="bot" className="mt-4">
              {selectedClinic && <ClinicWhatsAppBotPanel key={`bot-${selectedClinic}`} clinicId={selectedClinic} />}
            </TabsContent>
            <TabsContent value="chat" className="mt-4">
              {selectedClinic && <ClinicBotInbox key={`inbox-${selectedClinic}`} clinicId={selectedClinic} />}
            </TabsContent>
            <TabsContent value="fleet" className="mt-4">
              <WhatsAppPartnerHub />
            </TabsContent>
          </Tabs>
        </TabsContent>
      </Tabs>

      {saving && (
        <p className="flex items-center gap-2 text-body-xs text-muted-foreground">
          <Save className="h-3 w-3" /> Saving…
        </p>
      )}
    </div>
  );
}
