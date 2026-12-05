import { invokeWhatsApp } from '@/lib/invokeWhatsApp';
import { useAuth } from '@/contexts/AuthContext';
import { useEffect, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { MessageCircle, Loader2, CheckCircle, XCircle, AlertCircle, Eye, EyeOff, Save, Plug } from 'lucide-react';

interface PlatformWaConfig {
  id: string;
  instance_id: string;
  api_token: string;
  connected_phone: string | null;
  connection_status: string;
  last_verified_at: string | null;
  is_active: boolean;
}

/** Platform-wide default Green API (WhatsApp) credentials used by every clinic
 * that has not connected its own WhatsApp account. */
export const PlatformWhatsAppCard = () => {
  const { session, loading: authLoading } = useAuth();
  const [config, setConfig] = useState<PlatformWaConfig | null>(null);
  const [instanceId, setInstanceId] = useState('');
  const [apiToken, setApiToken] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [showToken, setShowToken] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('platform_whatsapp_credentials')
      .select('*')
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle();

    if (error) {
      console.error('Failed to load platform WhatsApp credentials:', error);
    } else if (data) {
      const row = data as PlatformWaConfig;
      setConfig(row);
      setInstanceId(row.instance_id || '');
      setApiToken(row.api_token || '');
      setIsActive(row.is_active ?? true);
    }
    setLoading(false);
  };

  useEffect(() => {
    if (!authLoading && session?.access_token) load();
    else { setConfig(null); setInstanceId(''); setApiToken(''); }
  }, [authLoading, session?.access_token]);

  const handleTest = async () => {
    if (!instanceId.trim() || !apiToken.trim()) {
      toast.error('Enter both Instance ID and API Token first.');
      return;
    }
    setTesting(true);
    try {
      const { data, error } = await invokeWhatsApp('verify-whatsapp-connection', {
        body: { instance_id: instanceId.trim(), api_token: apiToken.trim() },
      });
      if (error) throw error;
      if (data?.connected) {
        toast.success(`Connected${data.phone ? `: ${data.phone}` : ''}`);
      } else {
        toast.error(data?.message || 'Not authorized — scan the QR code in the Green API console.');
      }
    } catch (err: any) {
      toast.error(err.message || 'Could not verify connection.');
    } finally {
      setTesting(false);
    }
  };

  const handleSave = async () => {
    if (!instanceId.trim() || !apiToken.trim()) {
      toast.error('Instance ID and API Token are required.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        instance_id: instanceId.trim(),
        api_token: apiToken.trim(),
        is_active: isActive,
      };

      let saved: PlatformWaConfig;
      if (config) {
        const { data, error } = await supabase
          .from('platform_whatsapp_credentials')
          .update(payload)
          .eq('id', config.id)
          .select()
          .single();
        if (error) throw error;
        saved = data as PlatformWaConfig;
      } else {
        const { data, error } = await supabase
          .from('platform_whatsapp_credentials')
          .insert(payload)
          .select()
          .single();
        if (error) throw error;
        saved = data as PlatformWaConfig;
      }

      const { data: verify } = await invokeWhatsApp('verify-whatsapp-connection', {
        body: { instance_id: payload.instance_id, api_token: payload.api_token },
      });

      if (verify?.connected) {
        await supabase
          .from('platform_whatsapp_credentials')
          .update({
            connection_status: 'connected',
            connected_phone: verify.phone || null,
            last_verified_at: new Date().toISOString(),
          })
          .eq('id', saved.id);
      }

      toast.success('Platform WhatsApp credentials saved.');
      await load();
    } catch (err: any) {
      toast.error(err.message || 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  const statusBadge = () => {
    if (!config) return <Badge variant="outline" className="text-muted-foreground">Not configured</Badge>;
    if (!config.is_active) return <Badge variant="outline">Disabled</Badge>;
    if (config.connection_status === 'connected') {
      return <Badge className="bg-scoring-excellent text-primary-foreground"><CheckCircle className="h-3 w-3 mr-1" /> Connected</Badge>;
    }
    if (config.connection_status === 'disconnected') {
      return <Badge variant="destructive"><XCircle className="h-3 w-3 mr-1" /> Disconnected</Badge>;
    }
    return <Badge variant="outline"><AlertCircle className="h-3 w-3 mr-1" /> Pending</Badge>;
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <MessageCircle className="h-5 w-5 text-scoring-excellent" />
            <CardTitle>Default WhatsApp (Green API)</CardTitle>
          </div>
          {statusBadge()}
        </div>
        <CardDescription>
          Platform-wide Green API credentials. Clinics set to "Use Medikno default" send WhatsApp messages
          through this account; clinics with their own credentials keep using theirs.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {loading ? (
          <div className="flex justify-center py-6"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
        ) : (
          <>
            {config?.connected_phone && (
              <div className="rounded-lg border bg-muted/50 p-3 text-sm">
                <span className="text-muted-foreground">Connected phone: </span>
                {config.connected_phone}
                {config.last_verified_at && (
                  <span className="block text-xs text-muted-foreground mt-0.5">
                    Last verified {new Date(config.last_verified_at).toLocaleString()}
                  </span>
                )}
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="platform-wa-instance">Instance ID</Label>
                <Input
                  id="platform-wa-instance"
                  value={instanceId}
                  onChange={(e) => setInstanceId(e.target.value)}
                  placeholder="e.g. 1101234567"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="platform-wa-token">API Token</Label>
                <div className="relative">
                  <Input
                    id="platform-wa-token"
                    type={showToken ? 'text' : 'password'}
                    value={apiToken}
                    onChange={(e) => setApiToken(e.target.value)}
                    placeholder="Green API token"
                    className="pr-10"
                  />
                  <button
                    type="button"
                    aria-label={showToken ? 'Hide API token' : 'Show API token'}
                    onClick={() => setShowToken((v) => !v)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground"
                  >
                    {showToken ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-lg border p-3">
              <div>
                <p className="text-sm font-medium">Enabled as platform default</p>
                <p className="text-xs text-muted-foreground">Turn off to stop clinics from falling back to this account.</p>
              </div>
              <Switch checked={isActive} onCheckedChange={setIsActive} aria-label="Enable platform default WhatsApp" />
            </div>

            <div className="flex flex-wrap gap-2">
              <Button onClick={handleSave} disabled={saving}>
                {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
                Save credentials
              </Button>
              <Button variant="outline" onClick={handleTest} disabled={testing}>
                {testing ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Plug className="h-4 w-4 mr-2" />}
                Test connection
              </Button>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
};

export default PlatformWhatsAppCard;
