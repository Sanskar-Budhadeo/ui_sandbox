import React, { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { GPDermaHeader } from '../components/GPDermaHeader';
import { Check, Loader2, Mail } from 'lucide-react';

const PLANS = [
  {
    key: 'starter', name: 'GP Starter', price: '₹999', per: '/month',
    quota: '30 scans/month',
    features: ['Targeted + skin cancer scans', 'Dual-system Rx (Allopathy + Ayurveda)', 'Referral letters', 'PDF reports'],
  },
  {
    key: 'practice', name: 'GP Practice', price: '₹2,499', per: '/month',
    quota: '150 scans/month', highlight: true,
    features: ['Everything in Starter', 'Bulk patient export', 'Priority AI queue', 'WhatsApp report sharing', 'Email support'],
  },
  {
    key: 'clinic', name: 'Clinic', price: 'Custom', per: '',
    quota: 'Unlimited',
    features: ['Multi-GP seats', 'Consolidated analytics', 'Custom branding', 'Dedicated success manager'],
  },
];

export const GPDermaSubscription: React.FC = () => {
  const { user } = useAuth();
  const [usage, setUsage] = useState<{ scans: number; since: string } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    const since = new Date(); since.setDate(1); since.setHours(0, 0, 0, 0);
    (async () => {
      const { count } = await supabase
        .from('gp_derma_reports')
        .select('id', { count: 'exact', head: true })
        .eq('gp_user_id', user.id)
        .gte('created_at', since.toISOString());
      setUsage({ scans: count ?? 0, since: since.toLocaleDateString() });
      setLoading(false);
    })();
  }, [user?.id]);

  return (
    <div className="w-full bg-gradient-to-b from-muted/40 to-background pb-20 md:pb-8">
      <GPDermaHeader subtitle="Subscription" showBack />
      <main className="p-4 max-w-2xl mx-auto space-y-4">
        <Card className="border-0 shadow-sm bg-gradient-to-br from-emerald-50 to-white border-emerald-100">
          <CardHeader className="pb-2"><CardTitle className="text-base">This month</CardTitle></CardHeader>
          <CardContent>
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
            ) : (
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-bold text-emerald-700">{usage?.scans ?? 0}</span>
                <span className="text-sm text-muted-foreground">scans since {usage?.since}</span>
              </div>
            )}
            <p className="text-xs text-muted-foreground mt-2">
              Current plan: <Badge variant="secondary">Trial</Badge> — separate from any Medikno consumer plan.
            </p>
          </CardContent>
        </Card>

        {PLANS.map(p => (
          <Card key={p.key} className={`border shadow-sm ${p.highlight ? 'border-emerald-400 ring-2 ring-emerald-200' : 'border-border'}`}>
            <CardHeader className="pb-2 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-base">{p.name}</CardTitle>
                <p className="text-xs text-muted-foreground mt-0.5">{p.quota}</p>
              </div>
              <div className="text-right">
                <span className="text-xl font-bold">{p.price}</span>
                <span className="text-xs text-muted-foreground">{p.per}</span>
              </div>
            </CardHeader>
            <CardContent className="space-y-2">
              <ul className="space-y-1.5">
                {p.features.map(f => (
                  <li key={f} className="flex items-start gap-2 text-sm">
                    <Check className="w-4 h-4 text-emerald-600 mt-0.5 flex-shrink-0" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
              <Button
                className="w-full h-11 mt-2"
                variant={p.highlight ? 'default' : 'outline'}
                onClick={() => window.location.href = `mailto:sales@example.com?subject=GP Derma ${p.name} plan`}
              >
                <Mail className="w-4 h-4 mr-2" /> Contact sales
              </Button>
            </CardContent>
          </Card>
        ))}

        <p className="text-[10px] text-center text-muted-foreground pt-2">
          GP subscriptions are billed separately from consumer plans. GST invoice issued by Demo Health Systems.
        </p>
      </main>
    </div>
  );
};

export default GPDermaSubscription;
