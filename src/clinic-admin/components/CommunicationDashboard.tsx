import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { MessageCircle, MessageSquare, Mic, CheckCircle2, XCircle, AlertCircle, Send, TrendingUp, AlertTriangle, Stethoscope, Loader2 } from 'lucide-react';
import { useCommunicationStatus } from '../hooks/useCommunicationStatus';
import { Skeleton } from '@/components/ui/skeleton';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

interface CommunicationDashboardProps {
  clinicId: string;
  onNavigateTab: (tab: string) => void;
  stats: { total: number; delivered: number; failed: number };
}

const channelIcons: Record<string, React.ElementType> = {
  whatsapp: MessageCircle,
  sms: MessageSquare,
  voice: Mic,
};

const statusConfig = {
  connected: { label: 'Connected', icon: CheckCircle2, color: 'text-scoring-excellent', bg: 'bg-scoring-excellent/10' },
  not_configured: { label: 'Not Configured', icon: AlertCircle, color: 'text-muted-foreground', bg: 'bg-muted/50' },
  error: { label: 'Error', icon: XCircle, color: 'text-scoring-poor', bg: 'bg-scoring-poor/10' },
};

const tabMapping: Record<string, string> = {
  whatsapp: 'whatsapp',
  sms: 'sms',
  voice: 'voice',
};

export const CommunicationDashboard = ({ clinicId, onNavigateTab, stats }: CommunicationDashboardProps) => {
  const { channels, loading } = useCommunicationStatus(clinicId);
  const { toast } = useToast();
  const [diagLoading, setDiagLoading] = useState(false);
  const [diagResult, setDiagResult] = useState<any>(null);
  const [testPhone, setTestPhone] = useState('');

  const deliveryRate = stats.total > 0 ? Math.round((stats.delivered / stats.total) * 100) : 0;

  const runDiagnostic = async () => {
    setDiagLoading(true);
    setDiagResult(null);
    try {
      const { data, error } = await supabase.functions.invoke('diagnose-whatsapp-otp', {
        body: testPhone ? { test_phone: testPhone } : {},
      });
      if (error) throw error;
      setDiagResult(data);
      toast({ title: 'Diagnostic complete', description: data?.green_api?.authorized ? 'WhatsApp gateway is connected.' : 'Issues found — see details below.' });
    } catch (e: any) {
      toast({ title: 'Diagnostic failed', description: e.message || String(e), variant: 'destructive' });
    } finally {
      setDiagLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Channel Status Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        {loading ? (
          Array.from({ length: 3 }).map((_, i) => (
            <Card key={i} className="card-minimal">
              <CardContent className="p-4">
                <Skeleton className="h-20 w-full" />
              </CardContent>
            </Card>
          ))
        ) : (
          channels.map((ch) => {
            const Icon = channelIcons[ch.channel] || MessageSquare;
            const cfg = statusConfig[ch.status];
            const StatusIcon = cfg.icon;
            return (
              <Card key={ch.channel} className="card-minimal">
                <CardContent className="p-4">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <div className={`p-2 rounded-lg ${cfg.bg}`}>
                        <Icon className={`h-5 w-5 ${cfg.color}`} />
                      </div>
                      <div>
                        <p className="font-medium capitalize">{ch.channel}</p>
                        <p className="text-xs text-muted-foreground">{ch.provider}</p>
                      </div>
                    </div>
                    <Badge variant="outline" className={`${cfg.color} text-xs`}>
                      <StatusIcon className="h-3 w-3 mr-1" />
                      {cfg.label}
                    </Badge>
                  </div>
                  {ch.phone && (
                    <p className="text-xs text-muted-foreground mb-2">📞 {ch.phone}</p>
                  )}
                  {ch.details && (
                    <p className="text-xs text-muted-foreground mb-2">{ch.details}</p>
                  )}
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full mt-1"
                    onClick={() => onNavigateTab(tabMapping[ch.channel] || 'sms')}
                  >
                    Configure
                  </Button>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>

      {/* Stats Row */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="card-minimal">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/10">
              <Send className="h-5 w-5 text-primary" />
            </div>
            <div>
              <p className="text-2xl font-bold">{stats.total}</p>
              <p className="text-xs text-muted-foreground">Messages (30d)</p>
            </div>
          </CardContent>
        </Card>
        <Card className="card-minimal">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 rounded-lg bg-scoring-excellent/10">
              <TrendingUp className="h-5 w-5 text-scoring-excellent" />
            </div>
            <div>
              <p className="text-2xl font-bold">{deliveryRate}%</p>
              <p className="text-xs text-muted-foreground">Delivery Rate</p>
            </div>
          </CardContent>
        </Card>
        <Card className="card-minimal">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 rounded-lg bg-scoring-poor/10">
              <AlertTriangle className="h-5 w-5 text-scoring-poor" />
            </div>
            <div>
              <p className="text-2xl font-bold">{stats.failed}</p>
              <p className="text-xs text-muted-foreground">Failed (30d)</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* WhatsApp OTP Diagnostic */}
      <Card className="card-minimal">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Stethoscope className="h-4 w-4" />
            WhatsApp OTP Diagnostic
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-xs text-muted-foreground">
            Checks Green API instance state, connected number, and SMS fallback configuration. Optionally sends a test message.
          </p>
          <div className="flex gap-2">
            <Input
              placeholder="Optional: 10-digit phone for live test"
              value={testPhone}
              onChange={(e) => setTestPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
              className="max-w-xs"
            />
            <Button onClick={runDiagnostic} disabled={diagLoading} size="sm">
              {diagLoading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              Run Diagnostic
            </Button>
          </div>
          {diagResult && (
            <div className="space-y-2">
              <div className="flex flex-wrap gap-2 text-xs">
                <Badge variant={diagResult?.green_api?.authorized ? 'default' : 'destructive'}>
                  Green API: {diagResult?.green_api?.state ?? 'unknown'}
                </Badge>
                {diagResult?.green_api?.connected_phone && (
                  <Badge variant="outline">Connected: +{diagResult.green_api.connected_phone}</Badge>
                )}
                <Badge variant={diagResult?.sms_fallback?.twilio_configured || diagResult?.sms_fallback?.msg91_configured ? 'default' : 'destructive'}>
                  SMS fallback: {diagResult?.sms_fallback?.twilio_configured ? 'Twilio' : diagResult?.sms_fallback?.msg91_configured ? 'MSG91' : 'not configured'}
                </Badge>
                {diagResult?.test_send && (
                  <Badge variant={diagResult.test_send.ok ? 'default' : 'destructive'}>
                    Test send: {diagResult.test_send.ok ? 'delivered' : 'failed'}
                  </Badge>
                )}
              </div>
              {Array.isArray(diagResult?.recommendations) && diagResult.recommendations.length > 0 && (
                <ul className="text-xs text-muted-foreground list-disc pl-5 space-y-1">
                  {diagResult.recommendations.map((r: string, i: number) => <li key={i}>{r}</li>)}
                </ul>
              )}
              <details className="text-xs">
                <summary className="cursor-pointer text-muted-foreground">Raw response</summary>
                <pre className="mt-1 bg-muted p-2 rounded overflow-auto max-h-64">{JSON.stringify(diagResult, null, 2)}</pre>
              </details>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
