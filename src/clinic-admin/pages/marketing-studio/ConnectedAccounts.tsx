import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '@/clinic-admin/hooks/useClinicAdminAuth';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Instagram,
  Facebook,
  Linkedin,
  Youtube,
  Link2,
  AlertTriangle,
  RefreshCw,
  Unplug,
  Loader2,
} from 'lucide-react';
import { toast } from 'sonner';
import { formatDistanceToNow } from 'date-fns';

type Provider = 'meta' | 'linkedin' | 'youtube';
type Platform = 'instagram' | 'facebook' | 'linkedin' | 'youtube';

interface SafeAccount {
  id: string;
  clinic_id: string;
  branch_id: string | null;
  platform: Platform;
  account_label: string | null;
  account_handle: string | null;
  external_account_id: string | null;
  token_expires_at: string | null;
  status: string | null;
  last_publish_error: string | null;
  last_publish_error_at: string | null;
  last_refreshed_at: string | null;
  connection_state: 'connected' | 'expired' | 'disconnected' | string;
}

const PROVIDERS: {
  id: Provider;
  label: string;
  platforms: Platform[];
  icons: Record<string, typeof Instagram>;
  note: string;
}[] = [
  {
    id: 'meta',
    label: 'Instagram & Facebook',
    platforms: ['instagram', 'facebook'],
    icons: { instagram: Instagram, facebook: Facebook },
    note: 'Connect a Facebook Page; linked Instagram Business accounts come along automatically.',
  },
  {
    id: 'linkedin',
    label: 'LinkedIn',
    platforms: ['linkedin'],
    icons: { linkedin: Linkedin },
    note: 'Publish to a personal LinkedIn profile. Company pages require Marketing Developer Platform access.',
  },
  {
    id: 'youtube',
    label: 'YouTube Shorts',
    platforms: ['youtube'],
    icons: { youtube: Youtube },
    note: 'Upload Shorts via the YouTube Data API. One channel per Google account.',
  },
];

export default function ConnectedAccounts() {
  const { clinicId } = useClinicAdminAuth();
  const queryClient = useQueryClient();
  const [connectingProvider, setConnectingProvider] = useState<Provider | null>(null);

  const { data: accounts, isLoading } = useQuery({
    queryKey: ['mkt-studio-accounts-safe', clinicId],
    enabled: !!clinicId,
    queryFn: async (): Promise<SafeAccount[]> => {
      const { data, error } = await supabase
        .from('mkt_studio_social_accounts_safe' as never)
        .select(
          'id, clinic_id, branch_id, platform, account_label, account_handle, external_account_id, token_expires_at, status, last_publish_error, last_publish_error_at, last_refreshed_at, connection_state',
        )
        .eq('clinic_id', clinicId!);
      if (error) throw error;
      return (data ?? []) as SafeAccount[];
    },
  });

  const connect = async (provider: Provider) => {
    if (!clinicId) return;
    setConnectingProvider(provider);
    try {
      const { data, error } = await supabase.functions.invoke('mkt-studio-oauth-start', {
        body: { provider, clinic_id: clinicId },
      });
      if (error) throw error;
      if ((data as any)?.setup_required) {
        toast.error('OAuth not configured yet', {
          description: (data as any)?.error ?? 'Platform admin needs to add API keys.',
        });
        return;
      }
      const url = (data as any)?.url;
      if (!url) throw new Error('No authorization URL returned');
      const popup = window.open(url, 'mkt-studio-oauth', 'width=600,height=720');
      if (!popup) {
        toast.error('Pop-up blocked. Please allow pop-ups and try again.');
        return;
      }
      const handler = (ev: MessageEvent) => {
        if (ev.data?.type !== 'mkt-studio-oauth') return;
        window.removeEventListener('message', handler);
        if (ev.data.ok) {
          toast.success('Account connected');
          queryClient.invalidateQueries({ queryKey: ['mkt-studio-accounts-safe', clinicId] });
        } else {
          toast.error('Connection failed');
        }
      };
      window.addEventListener('message', handler);
    } catch (e) {
      toast.error('Could not start connection', {
        description: e instanceof Error ? e.message : String(e),
      });
    } finally {
      setConnectingProvider(null);
    }
  };

  const disconnectMut = useMutation({
    mutationFn: async (accountId: string) => {
      const { data, error } = await supabase.functions.invoke('mkt-studio-disconnect-account', {
        body: { account_id: accountId },
      });
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      toast.success('Account disconnected');
      queryClient.invalidateQueries({ queryKey: ['mkt-studio-accounts-safe', clinicId] });
    },
    onError: (e) =>
      toast.error('Could not disconnect', { description: e instanceof Error ? e.message : String(e) }),
  });

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-semibold">Connected social accounts</h2>
        <p className="text-sm text-muted-foreground">
          Connect channels to publish AI-generated posts directly from Medikno. Tokens are stored
          encrypted and only edge functions can read them.
        </p>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {PROVIDERS.map((provider) => {
          const platformAccounts = (accounts ?? []).filter((a) =>
            provider.platforms.includes(a.platform),
          );
          const hasAny = platformAccounts.length > 0;
          const hasReauth = platformAccounts.some(
            (a) => a.connection_state === 'expired' || a.status === 'reauth_required',
          );

          return (
            <Card key={provider.id} className="border-border/60">
              <CardContent className="p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex -space-x-1">
                      {provider.platforms.map((p) => {
                        const Icon = provider.icons[p];
                        return (
                          <div
                            key={p}
                            className="h-9 w-9 rounded-lg bg-muted border border-background flex items-center justify-center"
                          >
                            <Icon className="h-4 w-4" />
                          </div>
                        );
                      })}
                    </div>
                    <div className="min-w-0">
                      <div className="font-medium">{provider.label}</div>
                      <div className="text-xs text-muted-foreground line-clamp-2">
                        {provider.note}
                      </div>
                    </div>
                  </div>
                  <div className="shrink-0">
                    {hasReauth ? (
                      <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200">
                        <AlertTriangle className="h-3 w-3 mr-1" /> Reauth
                      </Badge>
                    ) : hasAny ? (
                      <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200">
                        Connected
                      </Badge>
                    ) : (
                      <Badge variant="outline">Not connected</Badge>
                    )}
                  </div>
                </div>

                {isLoading ? (
                  <div className="text-xs text-muted-foreground flex items-center gap-2">
                    <Loader2 className="h-3 w-3 animate-spin" /> Loading accounts…
                  </div>
                ) : hasAny ? (
                  <ul className="space-y-2">
                    {platformAccounts.map((a) => {
                      const Icon = provider.icons[a.platform] ?? Link2;
                      const expired = a.connection_state === 'expired';
                      return (
                        <li
                          key={a.id}
                          className="flex items-center justify-between gap-2 rounded-md border border-border/60 px-3 py-2"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <Icon className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                            <div className="min-w-0">
                              <div className="text-sm truncate">{a.account_label ?? '—'}</div>
                              <div className="text-[11px] text-muted-foreground truncate">
                                {expired
                                  ? 'Token expired — reconnect'
                                  : a.token_expires_at
                                    ? `Token valid for ${formatDistanceToNow(new Date(a.token_expires_at))}`
                                    : 'No expiry recorded'}
                                {a.last_publish_error
                                  ? ` · Last error: ${a.last_publish_error}`
                                  : ''}
                              </div>
                            </div>
                          </div>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => disconnectMut.mutate(a.id)}
                            disabled={disconnectMut.isPending}
                          >
                            <Unplug className="h-3.5 w-3.5 mr-1" /> Disconnect
                          </Button>
                        </li>
                      );
                    })}
                  </ul>
                ) : null}

                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant={hasAny ? 'outline' : 'default'}
                    onClick={() => connect(provider.id)}
                    disabled={connectingProvider === provider.id || !clinicId}
                  >
                    {connectingProvider === provider.id ? (
                      <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                    ) : hasAny ? (
                      <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
                    ) : (
                      <Link2 className="h-3.5 w-3.5 mr-1.5" />
                    )}
                    {hasAny ? 'Connect another / reconnect' : 'Connect'}
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <p className="text-xs text-muted-foreground">
        Only Clinic Admins and staff with a marketing role can connect or disconnect accounts. Until
        platform OAuth keys are added in project settings, clicking Connect will show a “not
        configured” message and skip the redirect.
      </p>
    </div>
  );
}
