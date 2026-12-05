import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { invokeWhatsApp } from '@/lib/invokeWhatsApp';
import { useAuth } from '@/contexts/AuthContext';
import {
  ShieldCheck,
  Key,
  Globe,
  Eye,
  EyeOff,
  Loader2,
  CheckCircle2,
  Plug,
  Save,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Database,
  Lock,
} from 'lucide-react';

interface PartnerConfigData {
  partner_url: string;
  is_configured: boolean;
  token_preview: string | null;
  source: 'database' | 'secrets' | 'unconfigured';
  has_supabase_management_token: boolean;
}

interface WhatsAppPartnerConfigCardProps {
  onSaved?: () => void;
  className?: string;
}

export const WhatsAppPartnerConfigCard: React.FC<WhatsAppPartnerConfigCardProps> = ({
  onSaved,
  className = '',
}) => {
  const { session, loading: authLoading } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [showToken, setShowToken] = useState(false);
  const [showSbToken, setShowSbToken] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const [config, setConfig] = useState<PartnerConfigData | null>(null);
  const [partnerApiUrl, setPartnerApiUrl] = useState('https://api.green-api.com');
  const [partnerToken, setPartnerToken] = useState('');
  const [supabaseAccessToken, setSupabaseAccessToken] = useState('');

  const loadConfig = async () => {
    setLoading(true);
    try {
      const { data, error } = await invokeWhatsApp('green-api-partner-manager', {
        body: { action: 'get_partner_config' },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      setConfig(data);
      if (data.partner_url) setPartnerApiUrl(data.partner_url);
    } catch (err: any) {
      console.warn('Failed to load partner config:', err);
      // Non-blocking in case not configured yet
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!authLoading && session?.access_token) {
      void loadConfig();
    }
  }, [authLoading, session?.access_token]);

  const handleTest = async () => {
    if (!partnerToken.trim() && !config?.is_configured) {
      toast.error('Please enter the Green API Partner Key Token to test.');
      return;
    }
    setTesting(true);
    try {
      const { data, error } = await invokeWhatsApp('green-api-partner-manager', {
        body: {
          action: 'test_partner_config',
          partner_api_url: partnerApiUrl.trim() || undefined,
          partner_token: partnerToken.trim() || undefined,
        },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      toast.success(
        `Green API Partner connection successful! (${data.count ?? 0} instance${data.count === 1 ? '' : 's'} found)`
      );
    } catch (err: any) {
      toast.error('Partner API test failed: ' + (err.message || 'Check URL and token.'));
    } finally {
      setTesting(false);
    }
  };

  const handleSave = async () => {
    if (!partnerToken.trim() && !config?.is_configured) {
      toast.error('Green API Partner Key Token is required.');
      return;
    }
    setSaving(true);
    try {
      const { data, error } = await invokeWhatsApp('green-api-partner-manager', {
        body: {
          action: 'update_partner_config',
          partner_api_url: partnerApiUrl.trim(),
          partner_token: partnerToken.trim() || undefined,
          supabase_access_token: supabaseAccessToken.trim() || undefined,
        },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      toast.success(data.message || 'Partner credentials saved successfully!');
      setPartnerToken('');
      setSupabaseAccessToken('');
      await loadConfig();
      onSaved?.();
    } catch (err: any) {
      toast.error('Failed to save partner credentials: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  const statusBadge = () => {
    if (loading) return <Badge variant="outline"><Loader2 className="h-3 w-3 animate-spin mr-1" /> Checking</Badge>;
    if (config?.is_configured) {
      return (
        <div className="flex items-center gap-1.5">
          <Badge className="bg-emerald-600 text-white text-xs">
            <CheckCircle2 className="h-3 w-3 mr-1" />
            Active
          </Badge>
          <Badge variant="outline" className="text-xs">
            {config.source === 'database' ? 'Database config' : 'Supabase Secrets'}
          </Badge>
        </div>
      );
    }
    return (
      <Badge variant="outline" className="text-amber-600 border-amber-300">
        <AlertTriangle className="h-3 w-3 mr-1" />
        Not Configured
      </Badge>
    );
  };

  return (
    <Card className={className}>
      <CardHeader className="pb-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-emerald-600" />
            <div>
              <CardTitle className="text-base">Green API Partner Credentials</CardTitle>
              <CardDescription className="text-xs">
                Master Partner API URL and Token for auto-provisioning numbers, pairing QR codes, and softphone voice calls.
              </CardDescription>
            </div>
          </div>
          {statusBadge()}
        </div>
      </CardHeader>

      <CardContent className="space-y-4 pt-1">
        {loading ? (
          <div className="flex justify-center py-6">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <>
            {config?.token_preview && !partnerToken && (
              <div className="flex items-center justify-between rounded-lg border bg-muted/40 px-3 py-2 text-xs">
                <span className="text-muted-foreground">Current active key token:</span>
                <span className="font-mono font-medium text-foreground">{config.token_preview}</span>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="partner-api-url" className="text-xs font-semibold flex items-center gap-1">
                  <Globe className="h-3.5 w-3.5 text-muted-foreground" />
                  Partner API URL
                </Label>
                <Input
                  id="partner-api-url"
                  value={partnerApiUrl}
                  onChange={(e) => setPartnerApiUrl(e.target.value)}
                  placeholder="https://api.green-api.com"
                  className="font-mono text-xs"
                />
                <p className="text-[11px] text-muted-foreground">
                  Default: <code>https://api.green-api.com</code> (or your custom cluster node e.g. <code>https://7103.api.greenapi.com</code>).
                </p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="partner-token" className="text-xs font-semibold flex items-center gap-1">
                  <Key className="h-3.5 w-3.5 text-muted-foreground" />
                  Partner Key Token
                </Label>
                <div className="relative">
                  <Input
                    id="partner-token"
                    type={showToken ? 'text' : 'password'}
                    value={partnerToken}
                    onChange={(e) => setPartnerToken(e.target.value)}
                    placeholder={config?.is_configured ? 'Leave blank to keep existing token' : 'Enter Green API partner key token'}
                    className="pr-10 font-mono text-xs"
                  />
                  <button
                    type="button"
                    aria-label={showToken ? 'Hide token' : 'Show token'}
                    onClick={() => setShowToken((v) => !v)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    {showToken ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  </button>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Found in your Green API Partner Console under Developer / Partner Settings.
                </p>
              </div>
            </div>

            {/* Advanced: Sync to Supabase Project Secrets */}
            <div className="rounded-lg border border-border/70 p-3 bg-muted/20">
              <button
                type="button"
                onClick={() => setShowAdvanced((v) => !v)}
                className="flex w-full items-center justify-between text-left text-xs font-medium text-muted-foreground hover:text-foreground"
              >
                <span className="flex items-center gap-1.5">
                  <Lock className="h-3.5 w-3.5" />
                  Advanced: Sync directly to Supabase Vault / Secrets
                  {config?.has_supabase_management_token && (
                    <Badge variant="outline" className="text-[10px] text-emerald-600 border-emerald-300 py-0">Configured</Badge>
                  )}
                </span>
                {showAdvanced ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </button>

              {showAdvanced && (
                <div className="mt-3 space-y-2 border-t pt-3">
                  <Label htmlFor="supabase-access-token" className="text-xs">
                    Supabase Personal Access Token (optional)
                  </Label>
                  <div className="relative">
                    <Input
                      id="supabase-access-token"
                      type={showSbToken ? 'text' : 'password'}
                      value={supabaseAccessToken}
                      onChange={(e) => setSupabaseAccessToken(e.target.value)}
                      placeholder="sbp_xxxxxxxxxxxxxxxxxxxx"
                      className="pr-10 font-mono text-xs"
                    />
                    <button
                      type="button"
                      aria-label={showSbToken ? 'Hide token' : 'Show token'}
                      onClick={() => setShowSbToken((v) => !v)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                      {showSbToken ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    When provided, saves <code>GREEN_API_PARTNER_API_URL</code> and <code>GREEN_API_PARTNER_TOKEN</code> into project secrets via the Supabase Management API. Credentials are always saved securely to the application database.
                  </p>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Button
                onClick={handleSave}
                disabled={saving || (!partnerToken.trim() && !config?.is_configured)}
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
                size="sm"
              >
                {saving ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <Save className="h-4 w-4 mr-1.5" />}
                Save Partner Credentials
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleTest}
                disabled={testing || (!partnerToken.trim() && !config?.is_configured)}
              >
                {testing ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <Plug className="h-4 w-4 mr-1.5" />}
                Test Partner API Connection
              </Button>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
};

export default WhatsAppPartnerConfigCard;
