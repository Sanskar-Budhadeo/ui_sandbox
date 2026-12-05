import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { CreditCard, CheckCircle2, XCircle, Gauge, Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';

const FEATURE_LABELS: Record<string, string> = {
  dermatoscope: 'Dermatoscope',
  digital_twin: 'Digital Twin',
  voice_api: 'Voice API',
  academy: 'Academy',
  clinical_trials: 'Clinical Trials',
  diet: 'Diet & Nutrition',
  lab: 'Diagnostics / Lab',
};

const METRIC_LABELS: Record<string, string> = {
  ai_scans: 'AI scans',
  reports: 'Reports generated',
  voice_api_calls: 'Voice API calls',
  sms: 'SMS sent',
  whatsapp: 'WhatsApp messages',
  storage_mb: 'Storage (MB)',
};

const STATUS_TONE: Record<string, string> = {
  active: 'bg-scoring-excellent text-white',
  trial: 'bg-scoring-average text-white',
  past_due: 'bg-scoring-poor text-white',
  suspended: 'bg-scoring-critical text-white',
  cancelled: 'bg-muted text-muted-foreground',
};

const formatDate = (value: string | null) =>
  value ? new Date(value).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';

const SubscriptionPage = () => {
  const { clinicId, loading: clinicLoading } = useClinicAdminAuth();

  const { data, isLoading } = useQuery({
    queryKey: ['clinic-plan-usage', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      const monthStart = new Date();
      monthStart.setDate(1);
      const since = monthStart.toISOString().slice(0, 10);

      const [subRes, entRes, usageRes] = await Promise.all([
        supabase.from('clinic_subscriptions' as any).select('*').eq('clinic_id', clinicId!).maybeSingle(),
        supabase.from('clinic_entitlements' as any).select('feature_key, enabled').eq('clinic_id', clinicId!),
        supabase
          .from('platform_usage_daily' as any)
          .select('metric, usage_count')
          .eq('clinic_id', clinicId!)
          .gte('usage_date', since),
      ]);

      const sub = (subRes.data as any) || null;
      let plan: any = null;
      if (sub?.plan_id) {
        const { data: planData } = await supabase
          .from('platform_plans' as any)
          .select('*')
          .eq('id', sub.plan_id)
          .maybeSingle();
        plan = planData || null;
      }

      const usage = new Map<string, number>();
      ((usageRes.data as any[]) || []).forEach((row) => {
        usage.set(row.metric, (usage.get(row.metric) || 0) + Number(row.usage_count || 0));
      });

      return {
        sub,
        plan,
        overrides: ((entRes.data as any[]) || []) as { feature_key: string; enabled: boolean }[],
        usage,
      };
    },
  });

  const features = useMemo(() => {
    const map = new Map<string, boolean>();
    Object.keys(FEATURE_LABELS).forEach((key) => map.set(key, Boolean(data?.plan?.features?.[key])));
    (data?.overrides || []).forEach((o) => map.set(o.feature_key, o.enabled));
    return Array.from(map.entries());
  }, [data]);

  const quotas = useMemo(() => {
    const q = (data?.plan?.quotas || {}) as Record<string, number>;
    const keys = new Set([...Object.keys(q), ...Array.from(data?.usage?.keys() || [])]);
    return Array.from(keys).map((metric) => ({
      metric,
      used: data?.usage?.get(metric) || 0,
      limit: Number(q[metric] || 0),
    }));
  }, [data]);

  if (clinicLoading || isLoading) {
    return (
      <div className="py-4 flex items-center gap-2 text-body-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading your plan…
      </div>
    );
  }

  const sub = data?.sub;
  const status = sub?.status || 'trial';

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="sr-only">Plan & Usage</h1>
        <p className="text-body-sm text-muted-foreground">
          Your current Medikno plan, enabled modules and this month&apos;s usage.
        </p>
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <CreditCard className="h-5 w-5" /> Current Plan
          </CardTitle>
          <Badge className={STATUS_TONE[status] || 'bg-muted text-muted-foreground'}>
            {status.replace('_', ' ')}
          </Badge>
        </CardHeader>
        <CardContent className="space-y-3 text-body-sm">
          {[
            ['Plan', data?.plan?.plan_label || 'Not assigned yet'],
            ['Billing cycle', data?.plan?.billing_cycle || '—'],
            ['Seats', sub?.seats ?? '—'],
            ['Started on', formatDate(sub?.started_at ?? null)],
            ['Next renewal', formatDate(sub?.renews_at ?? null)],
            ['Trial ends', formatDate(sub?.trial_ends_at ?? null)],
            ['Branch limit', data?.plan?.max_branches ?? '—'],
            ['Kiosk limit', data?.plan?.max_kiosks ?? '—'],
          ].map(([label, value]) => (
            <div key={String(label)} className="flex justify-between gap-4">
              <span className="text-muted-foreground">{label}</span>
              <span className="font-medium capitalize">{String(value)}</span>
            </div>
          ))}
          {!sub && (
            <p className="text-body-xs text-muted-foreground pt-2">
              No subscription record yet — contact your Medikno account manager to activate a plan.
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Enabled modules</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-2 sm:grid-cols-2 text-body-sm">
          {features.map(([key, enabled]) => (
            <div key={key} className="flex items-center gap-2">
              {enabled ? (
                <CheckCircle2 className="h-4 w-4 text-scoring-excellent" />
              ) : (
                <XCircle className="h-4 w-4 text-muted-foreground" />
              )}
              <span className={enabled ? '' : 'text-muted-foreground'}>
                {FEATURE_LABELS[key] || key}
              </span>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Gauge className="h-5 w-5" /> Usage this month
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-body-sm">
          {quotas.length === 0 && (
            <p className="text-muted-foreground">No usage recorded for this month yet.</p>
          )}
          {quotas.map(({ metric, used, limit }) => {
            const percent = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;
            const over = limit > 0 && used > limit;
            return (
              <div key={metric} className="space-y-1.5">
                <div className="flex justify-between">
                  <span>{METRIC_LABELS[metric] || metric}</span>
                  <span className={over ? 'text-scoring-poor font-medium' : 'font-medium'}>
                    {used.toLocaleString('en-IN')}
                    {limit > 0 ? ` / ${limit.toLocaleString('en-IN')}` : ''}
                  </span>
                </div>
                {limit > 0 && <Progress value={percent} className="h-2" />}
                {over && <p className="text-body-xs text-scoring-poor">Over plan quota</p>}
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
};

export default SubscriptionPage;
