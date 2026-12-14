import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  MessageSquare, Settings, Send, Check, AlertCircle, 
  Phone, Key, Building2, TestTube, PhoneCall, Info
} from 'lucide-react';
import { toast } from 'sonner';

interface SMSConfig {
  id?: string;
  provider: string;
  is_active: boolean;
  twilio_account_sid: string;
  twilio_auth_token: string;
  twilio_phone_number: string;
  msg91_auth_key: string;
  msg91_sender_id: string;
  msg91_template_id: string;
  default_sender_id: string;
  // Voice fields
  twilio_api_key_sid?: string;
  twilio_api_key_secret?: string;
  twilio_twiml_app_sid?: string;
  voice_enabled?: boolean;
}

export default function SMSConfiguration() {
  const queryClient = useQueryClient();
  const [testPhone, setTestPhone] = useState('');
  const [testMessage, setTestMessage] = useState('This is a test message from your clinic.');
  const [activeSection, setActiveSection] = useState<'sms' | 'voice'>('sms');

  // Secrets are write-only: reads come from a status view that only exposes
  // whether each credential is configured, never the credential itself.
  const { data: config, isLoading } = useQuery({
    queryKey: ['sms-configuration'],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const { data: profile } = await supabase
        .from('doctor_profiles')
        .select('clinic_id')
        .eq('user_id', user.id)
        .single();

      if (!profile?.clinic_id) return null;

      const { data, error } = await supabase
        .from('sms_configurations_status' as any)
        .select('*')
        .eq('clinic_id', profile.clinic_id)
        .maybeSingle();

      if (error && error.code !== 'PGRST116') throw error;
      return (data as any) as (SMSConfig & {
        has_twilio_account_sid?: boolean;
        has_twilio_auth_token?: boolean;
        has_twilio_api_key_sid?: boolean;
        has_twilio_api_key_secret?: boolean;
        has_msg91_auth_key?: boolean;
      }) | null;
    }
  });

  const [formData, setFormData] = useState<Partial<SMSConfig>>({
    provider: 'twilio',
    is_active: false,
    twilio_account_sid: '',
    twilio_auth_token: '',
    twilio_phone_number: '',
    msg91_auth_key: '',
    msg91_sender_id: '',
    msg91_template_id: '',
    default_sender_id: '',
    twilio_api_key_sid: '',
    twilio_api_key_secret: '',
    twilio_twiml_app_sid: '',
    voice_enabled: false,
  });

  React.useEffect(() => {
    if (config) {
      setFormData({
        provider: config.provider || 'twilio',
        is_active: config.is_active || false,
        // Credential fields stay blank — enter a value only to replace it
        twilio_account_sid: '',
        twilio_auth_token: '',
        twilio_phone_number: config.twilio_phone_number || '',
        msg91_auth_key: '',
        msg91_sender_id: config.msg91_sender_id || '',
        msg91_template_id: config.msg91_template_id || '',
        default_sender_id: config.default_sender_id || '',
        twilio_api_key_sid: '',
        twilio_api_key_secret: '',
        twilio_twiml_app_sid: config.twilio_twiml_app_sid || '',
        voice_enabled: config.voice_enabled || false,
      });
    }
  }, [config]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const { data: profile } = await supabase
        .from('doctor_profiles')
        .select('clinic_id')
        .eq('user_id', user.id)
        .single();

      if (!profile?.clinic_id) throw new Error('No clinic found');

      // Only send credential fields when the user actually typed a new value
      const SECRET_FIELDS: (keyof SMSConfig)[] = [
        'twilio_account_sid', 'twilio_auth_token', 'twilio_api_key_sid',
        'twilio_api_key_secret', 'msg91_auth_key',
      ];
      const payload: Record<string, any> = { clinic_id: profile.clinic_id };
      Object.entries(formData).forEach(([key, value]) => {
        if (SECRET_FIELDS.includes(key as keyof SMSConfig) && !String(value ?? '').trim()) return;
        payload[key] = value;
      });

      if (config?.id) {
        const { error } = await supabase
          .from('sms_configurations')
          .update(payload as any)
          .eq('id', config.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('sms_configurations')
          .insert(payload as any);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      toast.success('Configuration saved');
      queryClient.invalidateQueries({ queryKey: ['sms-configuration'] });
    },
    onError: (error) => {
      toast.error('Failed to save configuration');
      console.error(error);
    }
  });

  const testSMSMutation = useMutation({
    mutationFn: async () => {
      if (!testPhone) throw new Error('Please enter a phone number');
      
      const { data, error } = await supabase.functions.invoke('send-sms', {
        body: { to: testPhone, message: testMessage }
      });

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      toast.success('Test SMS sent successfully!');
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to send test SMS');
    }
  });

  const webhookUrl = `https://sandbox.local/functions/v1/twilio-voice-webhook`;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="sr-only">Communications Configuration</h1>
          <p className="text-sm text-muted-foreground">Configure SMS gateway and voice calling</p>
        </div>
      </div>

      {/* Section Tabs */}
      <div className="flex gap-2">
        <Button 
          variant={activeSection === 'sms' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setActiveSection('sms')}
        >
          <MessageSquare className="w-4 h-4 mr-2" />
          SMS Settings
        </Button>
        <Button 
          variant={activeSection === 'voice' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setActiveSection('voice')}
        >
          <PhoneCall className="w-4 h-4 mr-2" />
          Voice Calling
        </Button>
      </div>

      {activeSection === 'sms' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <Card className="border-stone-200 shadow-[0_1px_2px_rgba(0,0,0,0.02)] overflow-hidden">
              <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-stone-100 border border-stone-200/80">
                    <MessageSquare className="h-5 w-5 text-slate-700" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-slate-900">SMS Provider Settings</h3>
                    <p className="text-sm text-stone-600">Choose and configure your SMS gateway</p>
                  </div>
                </div>
                <div className="flex items-center gap-2.5 rounded-lg border border-stone-200 bg-[#FCFCFB] px-3 py-1.5">
                  <Label htmlFor="sms-active" className="text-sm cursor-pointer">Enable SMS</Label>
                  <Switch
                    id="sms-active"
                    checked={formData.is_active}
                    onCheckedChange={(checked) => setFormData({ ...formData, is_active: checked })}
                  />
                </div>
              </div>

              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>SMS Provider</Label>
                  <Select 
                    value={formData.provider} 
                    onValueChange={(v) => setFormData({ ...formData, provider: v })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="twilio">Twilio</SelectItem>
                      <SelectItem value="msg91">MSG91</SelectItem>
                      <SelectItem value="textlocal">TextLocal</SelectItem>
                      <SelectItem value="gupshup">Gupshup</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <Tabs value={formData.provider} className="mt-6">
                  <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger value="twilio">Twilio</TabsTrigger>
                    <TabsTrigger value="msg91">MSG91</TabsTrigger>
                  </TabsList>

                  <TabsContent value="twilio" className="space-y-4 mt-4">
                    <div className="space-y-2">
                      <Label className="flex items-center gap-2">
                        <Key className="h-4 w-4" />
                        Account SID
                      </Label>
                      <Input
                        type="password"
                        value={formData.twilio_account_sid}
                        onChange={(e) => setFormData({ ...formData, twilio_account_sid: e.target.value })}
                        placeholder="ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="flex items-center gap-2">
                        <Key className="h-4 w-4" />
                        Auth Token
                      </Label>
                      <Input
                        type="password"
                        value={formData.twilio_auth_token}
                        onChange={(e) => setFormData({ ...formData, twilio_auth_token: e.target.value })}
                        placeholder="Your Twilio Auth Token"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="flex items-center gap-2">
                        <Phone className="h-4 w-4" />
                        Phone Number
                      </Label>
                      <Input
                        value={formData.twilio_phone_number}
                        onChange={(e) => setFormData({ ...formData, twilio_phone_number: e.target.value })}
                        placeholder="+1234567890"
                      />
                    </div>
                  </TabsContent>

                  <TabsContent value="msg91" className="space-y-4 mt-4">
                    <div className="space-y-2">
                      <Label className="flex items-center gap-2">
                        <Key className="h-4 w-4" />
                        Auth Key
                      </Label>
                      <Input
                        type="password"
                        value={formData.msg91_auth_key}
                        onChange={(e) => setFormData({ ...formData, msg91_auth_key: e.target.value })}
                        placeholder="Your MSG91 Auth Key"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="flex items-center gap-2">
                        <Building2 className="h-4 w-4" />
                        Sender ID
                      </Label>
                      <Input
                        value={formData.msg91_sender_id}
                        onChange={(e) => setFormData({ ...formData, msg91_sender_id: e.target.value })}
                        placeholder="6-character sender ID"
                        maxLength={6}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Template ID (for DLT)</Label>
                      <Input
                        value={formData.msg91_template_id}
                        onChange={(e) => setFormData({ ...formData, msg91_template_id: e.target.value })}
                        placeholder="DLT Template ID"
                      />
                    </div>
                  </TabsContent>
                </Tabs>
              </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-200 bg-[#FEFEFD] px-6 py-3.5">
                <p className="text-xs text-stone-600">Save your SMS gateway credentials and active state.</p>
                <Button
                  onClick={() => saveMutation.mutate()}
                  disabled={saveMutation.isPending}
                  className="bg-slate-900 hover:bg-slate-800 text-white"
                >
                  <Check className="h-4 w-4 mr-2" />
                  {saveMutation.isPending ? 'Saving...' : 'Save Changes'}
                </Button>
              </div>
            </Card>
          </div>

          <div className="space-y-6">
            <Card className="p-6">
              <div className="flex items-center gap-3 mb-6">
                <div className="p-2 rounded-lg bg-green-500/10">
                  <TestTube className="h-5 w-5 text-green-600" />
                </div>
                <div>
                  <h3 className="font-semibold">Test SMS</h3>
                  <p className="text-sm text-muted-foreground">Send a test message</p>
                </div>
              </div>

              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Phone Number</Label>
                  <Input
                    value={testPhone}
                    onChange={(e) => setTestPhone(e.target.value)}
                    placeholder="+91XXXXXXXXXX"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Message</Label>
                  <Input
                    value={testMessage}
                    onChange={(e) => setTestMessage(e.target.value)}
                    placeholder="Test message..."
                  />
                </div>
                <Button 
                  className="w-full" 
                  variant="outline"
                  onClick={() => testSMSMutation.mutate()}
                  disabled={!testPhone || testSMSMutation.isPending}
                >
                  <Send className="h-4 w-4 mr-2" />
                  Send Test SMS
                </Button>
              </div>
            </Card>

            <Card className="p-6">
              <div className="flex items-center gap-3 mb-4">
                <AlertCircle className="h-5 w-5 text-amber-500" />
                <h3 className="font-semibold">Important Notes</h3>
              </div>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li>• Credentials are encrypted and stored securely</li>
                <li>• For Indian numbers, MSG91 is recommended for DLT compliance</li>
                <li>• Twilio works best for international SMS</li>
                <li>• Test thoroughly before enabling for patients</li>
              </ul>
            </Card>
          </div>
        </div>
      )}

      {activeSection === 'voice' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <Card className="p-6">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-primary/10">
                    <PhoneCall className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-semibold">Voice Calling (Twilio)</h3>
                    <p className="text-sm text-muted-foreground">Call patients directly from the browser</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Label htmlFor="voice-active" className="text-sm">Enable Voice</Label>
                  <Switch
                    id="voice-active"
                    checked={formData.voice_enabled}
                    onCheckedChange={(checked) => setFormData({ ...formData, voice_enabled: checked })}
                  />
                </div>
              </div>

              <div className="space-y-4">
                <div className="p-3 bg-muted/50 rounded-lg text-sm text-muted-foreground flex items-start gap-2">
                  <Info className="h-4 w-4 mt-0.5 flex-shrink-0" />
                  <p>Voice calling requires a Twilio API Key and TwiML App. These are separate from your Account SID/Auth Token used for SMS.</p>
                </div>

                <div className="space-y-2">
                  <Label className="flex items-center gap-2">
                    <Key className="h-4 w-4" />
                    API Key SID
                  </Label>
                  <Input
                    type="password"
                    value={formData.twilio_api_key_sid}
                    onChange={(e) => setFormData({ ...formData, twilio_api_key_sid: e.target.value })}
                    placeholder="SKxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                  />
                  <p className="text-xs text-muted-foreground">
                    Create at Twilio Console → Account → API Keys
                  </p>
                </div>

                <div className="space-y-2">
                  <Label className="flex items-center gap-2">
                    <Key className="h-4 w-4" />
                    API Key Secret
                  </Label>
                  <Input
                    type="password"
                    value={formData.twilio_api_key_secret}
                    onChange={(e) => setFormData({ ...formData, twilio_api_key_secret: e.target.value })}
                    placeholder="Your API Key Secret"
                  />
                </div>

                <div className="space-y-2">
                  <Label className="flex items-center gap-2">
                    <Phone className="h-4 w-4" />
                    TwiML App SID
                  </Label>
                  <Input
                    type="password"
                    value={formData.twilio_twiml_app_sid}
                    onChange={(e) => setFormData({ ...formData, twilio_twiml_app_sid: e.target.value })}
                    placeholder="APxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                  />
                  <p className="text-xs text-muted-foreground">
                    Create at Twilio Console → Voice → TwiML Apps
                  </p>
                </div>

                <Button 
                  className="w-full mt-6" 
                  onClick={() => saveMutation.mutate()}
                  disabled={saveMutation.isPending}
                >
                  <Check className="h-4 w-4 mr-2" />
                  Save Voice Configuration
                </Button>
              </div>
            </Card>
          </div>

          <div className="space-y-6">
            <Card className="p-6">
              <div className="flex items-center gap-3 mb-4">
                <Info className="h-5 w-5 text-primary" />
                <h3 className="font-semibold">Setup Guide</h3>
              </div>
              <ol className="space-y-3 text-sm text-muted-foreground list-decimal pl-4">
                <li>Go to <strong>Twilio Console → Account → API Keys</strong> and create a new Standard API Key. Copy the SID and Secret.</li>
                <li>Go to <strong>Twilio Console → Voice → TwiML Apps</strong> and create a new TwiML App.</li>
                <li>Set the <strong>Voice Request URL</strong> to:
                  <code className="block mt-1 p-2 bg-muted rounded text-xs break-all">
                    {webhookUrl}
                  </code>
                </li>
                <li>Copy the TwiML App SID and paste it above.</li>
                <li>Enable voice calling and save.</li>
              </ol>
            </Card>

            <Card className="p-6">
              <div className="flex items-center gap-3 mb-4">
                <AlertCircle className="h-5 w-5 text-amber-500" />
                <h3 className="font-semibold">Requirements</h3>
              </div>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li>• Twilio Account SID must be configured in SMS settings first</li>
                <li>• Your Twilio number must have Voice capability</li>
                <li>• Browser microphone access is required</li>
                <li>• Calls are billed by Twilio per minute</li>
              </ul>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
