import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import ApiKeyRequestCard from '../components/ApiKeyRequestCard';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { toast } from 'sonner';
import { Plug, MessageSquare, Phone, CreditCard, Calculator, Calendar, Mail, Settings, KeyRound, ExternalLink } from 'lucide-react';

type FieldType = 'text' | 'number' | 'email' | 'url';
type ProviderField = { key: string; label: string; type?: FieldType; placeholder?: string; required?: boolean; help?: string };
type ProviderDef = {
  key: string;
  label: string;
  icon: any;
  desc: string;
  fields: ProviderField[];
  secretNames: string[]; // env var names managed in Lovable Cloud → Secrets
  docsUrl?: string;
};

const leadToken: ProviderField = { key: 'webhook_token', label: 'Webhook Token (choose any long secret)', required: true, help: 'Paste the same value in the provider as the verify token / x-webhook-token header.' };
const LEAD_PROVIDERS = ['practo', 'google_business', 'meta_leads', 'website_leads'];
const PROVIDERS: ProviderDef[] = [
  { key: 'practo', label: 'Practo (leads)', icon: ExternalLink, desc: 'Receive Practo Reach / profile enquiries in Leads Manager',
    fields: [leadToken, { key: 'practo_clinic_id', label: 'Practo Clinic ID' }, { key: 'default_branch_id', label: 'Default Branch ID (optional)' }], secretNames: [] },
  { key: 'google_business', label: 'Google Business / Ads (leads)', icon: ExternalLink, desc: 'Google Business Profile and lead-form extension leads',
    fields: [leadToken, { key: 'location_id', label: 'Google Location ID' }, { key: 'default_branch_id', label: 'Default Branch ID (optional)' }], secretNames: [] },
  { key: 'meta_leads', label: 'Facebook & Instagram Lead Ads', icon: ExternalLink, desc: 'Meta lead-ad form submissions',
    fields: [leadToken, { key: 'page_id', label: 'Facebook Page ID' }, { key: 'default_branch_id', label: 'Default Branch ID (optional)' }], secretNames: [] },
  { key: 'website_leads', label: 'Website / Landing Page Forms', icon: ExternalLink, desc: 'Any website, WordPress or Zapier form can post leads',
    fields: [leadToken, { key: 'default_branch_id', label: 'Default Branch ID (optional)' }], secretNames: [] },
  {
    key: 'instagram', label: 'Instagram (add-on)', icon: ExternalLink,
    desc: "Post posters and reels to the clinic's own Instagram Business account",
    fields: [
      { key: 'ig_user_id', label: 'Instagram Business Account ID', required: true, placeholder: '1784...' },
      { key: 'access_token', label: 'Long-lived Access Token', required: true, help: 'From Meta Business → your app → Graph API (instagram_content_publish permission)' },
    ],
    secretNames: [],
    docsUrl: 'https://developers.facebook.com/docs/instagram-platform/content-publishing',
  },
  {
    key: 'whatsapp', label: 'WhatsApp Business', icon: MessageSquare,
    desc: 'Send appointment reminders and broadcasts',
    fields: [
      { key: 'phone_number_id', label: 'Phone Number ID', required: true, placeholder: '1234567890' },
      { key: 'business_account_id', label: 'Business Account ID', required: true },
      { key: 'display_phone_number', label: 'Display Phone Number', placeholder: '+91 98765 43210' },
    ],
    secretNames: ['WHATSAPP_ACCESS_TOKEN'],
    docsUrl: 'https://developers.facebook.com/docs/whatsapp/cloud-api',
  },
  {
    key: 'twilio', label: 'Twilio Voice & SMS', icon: Phone,
    desc: 'Outbound calls and SMS notifications',
    fields: [
      { key: 'account_sid', label: 'Account SID', required: true, placeholder: 'AC...' },
      { key: 'from_number', label: 'From Number', required: true, placeholder: '+1...' },
      { key: 'twiml_app_sid', label: 'TwiML App SID (Voice)', placeholder: 'AP...' },
    ],
    secretNames: ['TWILIO_AUTH_TOKEN', 'TWILIO_API_KEY', 'TWILIO_API_SECRET'],
    docsUrl: 'https://www.twilio.com/docs',
  },
  {
    key: 'razorpay', label: 'Razorpay', icon: CreditCard,
    desc: 'Online payment collection',
    fields: [
      { key: 'key_id', label: 'Key ID', required: true, placeholder: 'rzp_live_...' },
      { key: 'webhook_url', label: 'Webhook URL', type: 'url', placeholder: 'https://...' },
    ],
    secretNames: ['RAZORPAY_KEY_SECRET', 'RAZORPAY_WEBHOOK_SECRET'],
    docsUrl: 'https://razorpay.com/docs/api/',
  },
  {
    key: 'tally', label: 'Tally Accounting', icon: Calculator,
    desc: 'Sync invoices and ledger to Tally',
    fields: [
      { key: 'company_name', label: 'Tally Company Name', required: true },
      { key: 'server_url', label: 'Tally Server URL', type: 'url', required: true, placeholder: 'http://localhost' },
      { key: 'port', label: 'Port', type: 'number', placeholder: '9000' },
    ],
    secretNames: [],
  },
  {
    key: 'google_calendar', label: 'Google Calendar', icon: Calendar,
    desc: 'Two-way calendar sync for doctors',
    fields: [
      { key: 'calendar_id', label: 'Calendar ID', required: true, placeholder: 'primary or you@gmail.com' },
      { key: 'sync_direction', label: 'Sync Direction (one_way / two_way)', placeholder: 'two_way' },
    ],
    secretNames: ['GOOGLE_OAUTH_CLIENT_ID', 'GOOGLE_OAUTH_CLIENT_SECRET', 'GOOGLE_OAUTH_REFRESH_TOKEN'],
    docsUrl: 'https://developers.google.com/calendar',
  },
  {
    key: 'email', label: 'Email (SMTP)', icon: Mail,
    desc: 'Transactional and marketing email',
    fields: [
      { key: 'smtp_host', label: 'SMTP Host', required: true, placeholder: 'smtp.sendgrid.net' },
      { key: 'smtp_port', label: 'SMTP Port', type: 'number', required: true, placeholder: '587' },
      { key: 'smtp_user', label: 'SMTP Username', required: true },
      { key: 'from_email', label: 'From Email', type: 'email', required: true, placeholder: 'noreply@clinic.com' },
      { key: 'from_name', label: 'From Name', placeholder: 'Clinic Name' },
    ],
    secretNames: ['SMTP_PASSWORD'],
  },
];

const STATUS_STYLE: Record<string, string> = {
  connected: 'bg-scoring-excellent/20 text-scoring-excellent',
  disconnected: 'bg-muted text-muted-foreground',
  error: 'bg-scoring-critical/20 text-scoring-critical',
  pending: 'bg-scoring-average/20 text-scoring-average',
};

export default function ClinicIntegrations() {
  const { clinicId } = useClinicAdminAuth();
  const qc = useQueryClient();
  const [editing, setEditing] = useState<ProviderDef | null>(null);
  const [formValues, setFormValues] = useState<Record<string, any>>({});

  const { data: rows = [] } = useQuery({
    queryKey: ['clinic-integrations', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      const { data } = await supabase.from('clinic_integrations').select('*').eq('clinic_id', clinicId!);
      return data || [];
    },
  });

  const upsert = useMutation({
    mutationFn: async (payload: { provider: string; enabled?: boolean; config_json?: any; status?: string }) => {
      const existing = rows.find((r: any) => r.provider === payload.provider);
      if (existing) {
        const update: any = {};
        if (payload.enabled !== undefined) update.enabled = payload.enabled;
        if (payload.config_json !== undefined) update.config_json = payload.config_json;
        if (payload.status !== undefined) update.status = payload.status;
        const { error } = await supabase.from('clinic_integrations').update(update).eq('id', existing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('clinic_integrations').insert({
          clinic_id: clinicId,
          provider: payload.provider as any,
          enabled: payload.enabled ?? false,
          status: (payload.status as any) ?? 'pending',
          config_json: payload.config_json ?? {},
        });
        if (error) throw error;
      }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['clinic-integrations'] }),
    onError: (e: any) => toast.error(e.message),
  });

  const getRow = (key: string) => rows.find((r: any) => r.provider === key);

  const openConfig = (provider: ProviderDef) => {
    const row: any = getRow(provider.key);
    setFormValues(row?.config_json || {});
    setEditing(provider);
  };

  const saveConfig = async () => {
    if (!editing) return;
    const missing = editing.fields.filter(f => f.required && !String(formValues[f.key] ?? '').trim());
    if (missing.length) {
      toast.error(`Missing required fields: ${missing.map(m => m.label).join(', ')}`);
      return;
    }
    await upsert.mutateAsync({
      provider: editing.key,
      config_json: formValues,
      status: 'connected',
    });
    toast.success(`${editing.label} configuration saved`);
    setEditing(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Plug className="h-7 w-7 text-primary" />
        <div>
          <h1 className="sr-only">Third-Party Integrations</h1>
          <p className="text-sm text-muted-foreground">Connect external services. Secret keys are stored securely via Lovable Cloud.</p>
        </div>
      </div>

      <ApiKeyRequestCard clinicId={clinicId} />



      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {PROVIDERS.map((p) => {
          const row: any = getRow(p.key);
          const status = row?.status || 'disconnected';
          const Icon = p.icon;
          return (
            <Card key={p.key}>
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-muted"><Icon className="h-5 w-5 text-primary" /></div>
                    <div>
                      <CardTitle className="text-base">{p.label}</CardTitle>
                      <p className="text-xs text-muted-foreground mt-0.5">{p.desc}</p>
                    </div>
                  </div>
                  <Badge className={STATUS_STYLE[status]}>{status}</Badge>
                </div>
              </CardHeader>
              <CardContent className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Switch
                    checked={!!row?.enabled}
                    onCheckedChange={(v) => upsert.mutate({ provider: p.key, enabled: v })}
                  />
                  <span className="text-sm text-muted-foreground">{row?.enabled ? 'Enabled' : 'Disabled'}</span>
                </div>
                <Button variant="outline" size="sm" onClick={() => openConfig(p)}>
                  <Settings className="h-3 w-3 mr-1" /> Configure
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          {editing && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <editing.icon className="h-5 w-5 text-primary" />
                  Configure {editing.label}
                </DialogTitle>
                <DialogDescription>{editing.desc}</DialogDescription>
              </DialogHeader>

              <div className="space-y-4 py-2">
                {editing.fields.map((f) => (
                  <div key={f.key} className="space-y-1.5">
                    <Label htmlFor={f.key}>
                      {f.label}{f.required && <span className="text-scoring-critical ml-1">*</span>}
                    </Label>
                    <Input
                      id={f.key}
                      type={f.type || 'text'}
                      placeholder={f.placeholder}
                      value={formValues[f.key] ?? ''}
                      onChange={(e) => setFormValues({ ...formValues, [f.key]: e.target.value })}
                    />
                    {f.help && <p className="text-xs text-muted-foreground">{f.help}</p>}
                  </div>
                ))}

                {LEAD_PROVIDERS.includes(editing.key) && clinicId && (
                  <Alert>
                    <AlertDescription className="space-y-1">
                      <div className="font-medium text-sm">Webhook URL to paste in {editing.label}</div>
                      <code className="block text-xs break-all bg-muted p-2 rounded">{`https://sandbox.local/functions/v1/inbound-leads-webhook?provider=${editing.key}&clinic_id=${clinicId}`}</code>
                      <p className="text-xs text-muted-foreground">Send the token in an <b>x-webhook-token</b> header (or add &token=… to the URL). Leads need a name and phone.</p>
                    </AlertDescription>
                  </Alert>
                )}

                {editing.secretNames.length > 0 && (
                  <Alert>
                    <KeyRound className="h-4 w-4" />
                    <AlertDescription className="space-y-2">
                      <div className="font-medium text-sm">Secret keys (managed in Lovable Cloud)</div>
                      <ul className="text-xs space-y-0.5 list-disc pl-4">
                        {editing.secretNames.map((s) => (
                          <li key={s}><code className="text-[11px] bg-muted px-1 rounded">{s}</code></li>
                        ))}
                      </ul>
                      <p className="text-xs text-muted-foreground">
                        Add or rotate these in <strong>Project Settings → Secrets</strong>. They are injected as environment variables into edge functions.
                      </p>
                    </AlertDescription>
                  </Alert>
                )}

                {editing.docsUrl && (
                  <a
                    href={editing.docsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center text-xs text-primary hover:underline"
                  >
                    Provider documentation <ExternalLink className="h-3 w-3 ml-1" />
                  </a>
                )}
              </div>

              <DialogFooter>
                <Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>
                <Button
                  variant="outline"
                  onClick={() => upsert.mutate({ provider: editing.key, status: 'disconnected', config_json: {} })}
                >
                  Disconnect
                </Button>
                <Button onClick={saveConfig} disabled={upsert.isPending}>
                  {upsert.isPending ? 'Saving…' : 'Save Configuration'}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
