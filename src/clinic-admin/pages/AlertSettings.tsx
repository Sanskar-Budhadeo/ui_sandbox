import { useState, useEffect } from 'react';
import { useClinic } from '@/hooks/useClinic';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Slider } from '@/components/ui/slider';
import { Separator } from '@/components/ui/separator';
import { toast } from 'sonner';
import { Bell, Mail, MessageSquare, Phone, Save, TestTube, Loader2, AlertTriangle, Package, Calendar } from 'lucide-react';

interface AlertSettingsData {
  id?: string;
  clinic_id: string;
  low_stock_enabled: boolean;
  low_stock_threshold_multiplier: number;
  expiry_alert_enabled: boolean;
  expiry_alert_days: number[];
  notification_channels: string[];
  recipient_emails: string[];
  recipient_phones: string[];
  daily_digest_enabled: boolean;
  digest_time: string;
}

const DEFAULT_EXPIRY_DAYS = [30, 15, 7, 3];

export default function AlertSettings() {
  const { clinic } = useClinic();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [settings, setSettings] = useState<AlertSettingsData | null>(null);
  const [newEmail, setNewEmail] = useState('');
  const [newPhone, setNewPhone] = useState('');

  useEffect(() => {
    if (clinic?.id) {
      fetchSettings();
    }
  }, [clinic?.id]);

  const fetchSettings = async () => {
    if (!clinic?.id) return;

    try {
      const { data, error } = await supabase
        .from('clinic_alert_settings')
        .select('*')
        .eq('clinic_id', clinic.id)
        .single();

      if (error && error.code !== 'PGRST116') {
        throw error;
      }

      if (data) {
        setSettings(data as AlertSettingsData);
      } else {
        // Initialize with defaults
        setSettings({
          clinic_id: clinic.id,
          low_stock_enabled: true,
          low_stock_threshold_multiplier: 1.0,
          expiry_alert_enabled: true,
          expiry_alert_days: DEFAULT_EXPIRY_DAYS,
          notification_channels: ['email'],
          recipient_emails: [],
          recipient_phones: [],
          daily_digest_enabled: false,
          digest_time: '08:00:00'
        });
      }
    } catch (error) {
      console.error('Error fetching settings:', error);
      toast.error('Failed to load alert settings');
    } finally {
      setLoading(false);
    }
  };

  const saveSettings = async () => {
    if (!settings || !clinic?.id) return;

    setSaving(true);
    try {
      const { error } = await supabase
        .from('clinic_alert_settings')
        .upsert({
          ...settings,
          clinic_id: clinic.id
        }, { onConflict: 'clinic_id' });

      if (error) throw error;

      toast.success('Alert settings saved successfully');
    } catch (error) {
      console.error('Error saving settings:', error);
      toast.error('Failed to save alert settings');
    } finally {
      setSaving(false);
    }
  };

  const testAlerts = async () => {
    setTesting(true);
    try {
      const { data, error } = await supabase.functions.invoke('check-inventory-alerts', {
        body: { clinic_id: clinic?.id }
      });

      if (error) throw error;

      toast.success(`Alert check completed: ${data.alertsCreated} alerts created`);
    } catch (error) {
      console.error('Error testing alerts:', error);
      toast.error('Failed to run alert check');
    } finally {
      setTesting(false);
    }
  };

  const addEmail = () => {
    if (!newEmail || !settings) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail)) {
      toast.error('Please enter a valid email address');
      return;
    }
    if (settings.recipient_emails.includes(newEmail)) {
      toast.error('Email already added');
      return;
    }
    setSettings({
      ...settings,
      recipient_emails: [...settings.recipient_emails, newEmail]
    });
    setNewEmail('');
  };

  const removeEmail = (email: string) => {
    if (!settings) return;
    setSettings({
      ...settings,
      recipient_emails: settings.recipient_emails.filter(e => e !== email)
    });
  };

  const addPhone = () => {
    if (!newPhone || !settings) return;
    const cleaned = newPhone.replace(/[^0-9+]/g, '');
    if (cleaned.length < 10) {
      toast.error('Please enter a valid phone number');
      return;
    }
    if (settings.recipient_phones.includes(cleaned)) {
      toast.error('Phone number already added');
      return;
    }
    setSettings({
      ...settings,
      recipient_phones: [...settings.recipient_phones, cleaned]
    });
    setNewPhone('');
  };

  const removePhone = (phone: string) => {
    if (!settings) return;
    setSettings({
      ...settings,
      recipient_phones: settings.recipient_phones.filter(p => p !== phone)
    });
  };

  const toggleChannel = (channel: string) => {
    if (!settings) return;
    const channels = settings.notification_channels.includes(channel)
      ? settings.notification_channels.filter(c => c !== channel)
      : [...settings.notification_channels, channel];
    setSettings({ ...settings, notification_channels: channels });
  };

  const toggleExpiryDay = (day: number) => {
    if (!settings) return;
    const days = settings.expiry_alert_days.includes(day)
      ? settings.expiry_alert_days.filter(d => d !== day)
      : [...settings.expiry_alert_days, day].sort((a, b) => b - a);
    setSettings({ ...settings, expiry_alert_days: days });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!settings) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        No clinic found. Please ensure you're associated with a clinic.
      </div>
    );
  }

  return (
    <div className="space-y-6">

      <div className="grid gap-6 md:grid-cols-2">
        {/* Low Stock Alerts */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Package className="h-5 w-5 text-amber-500" />
              <CardTitle>Low Stock Alerts</CardTitle>
            </div>
            <CardDescription>
              Get notified when inventory items fall below threshold
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <Label htmlFor="low-stock-enabled">Enable low stock alerts</Label>
              <Switch
                id="low-stock-enabled"
                checked={settings.low_stock_enabled}
                onCheckedChange={(checked) => setSettings({ ...settings, low_stock_enabled: checked })}
              />
            </div>

            {settings.low_stock_enabled && (
              <div className="space-y-3">
                <Label>Threshold Multiplier: {settings.low_stock_threshold_multiplier}x</Label>
                <p className="text-xs text-muted-foreground">
                  Alert when stock falls below this multiple of the reorder level
                </p>
                <Slider
                  value={[settings.low_stock_threshold_multiplier]}
                  onValueChange={([value]) => setSettings({ ...settings, low_stock_threshold_multiplier: value })}
                  min={0.5}
                  max={3}
                  step={0.5}
                />
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>0.5x</span>
                  <span>1x</span>
                  <span>1.5x</span>
                  <span>2x</span>
                  <span>2.5x</span>
                  <span>3x</span>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Expiry Alerts */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Calendar className="h-5 w-5 text-red-500" />
              <CardTitle>Expiry Alerts</CardTitle>
            </div>
            <CardDescription>
              Get notified before items expire
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <Label htmlFor="expiry-enabled">Enable expiry alerts</Label>
              <Switch
                id="expiry-enabled"
                checked={settings.expiry_alert_enabled}
                onCheckedChange={(checked) => setSettings({ ...settings, expiry_alert_enabled: checked })}
              />
            </div>

            {settings.expiry_alert_enabled && (
              <div className="space-y-3">
                <Label>Alert before expiry (days)</Label>
                <div className="flex flex-wrap gap-2">
                  {[90, 60, 30, 15, 7, 3, 1].map((day) => (
                    <Badge
                      key={day}
                      variant={settings.expiry_alert_days.includes(day) ? 'default' : 'outline'}
                      className="cursor-pointer"
                      onClick={() => toggleExpiryDay(day)}
                    >
                      {day} days
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Notification Channels */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Bell className="h-5 w-5 text-primary" />
              <CardTitle>Notification Channels</CardTitle>
            </div>
            <CardDescription>
              Choose how you want to receive alerts
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <label
                htmlFor="channel-email"
                className="flex items-center gap-2.5 rounded-md border border-stone-200 bg-[#FCFCFB] px-3 py-2 cursor-pointer text-sm font-medium text-slate-800"
              >
                <Checkbox
                  id="channel-email"
                  checked={settings.notification_channels.includes('email')}
                  onCheckedChange={() => toggleChannel('email')}
                />
                <Mail className="h-4 w-4 text-slate-700 shrink-0" />
                <span>Email</span>
              </label>
              <label
                htmlFor="channel-sms"
                className="flex items-center gap-2.5 rounded-md border border-stone-200 bg-[#FCFCFB] px-3 py-2 cursor-pointer text-sm font-medium text-slate-800"
              >
                <Checkbox
                  id="channel-sms"
                  checked={settings.notification_channels.includes('sms')}
                  onCheckedChange={() => toggleChannel('sms')}
                />
                <Phone className="h-4 w-4 text-slate-700 shrink-0" />
                <span>SMS</span>
              </label>
              <label
                htmlFor="channel-whatsapp"
                className="flex items-center gap-2.5 rounded-md border border-stone-200 bg-[#FCFCFB] px-3 py-2 cursor-pointer text-sm font-medium text-slate-800"
              >
                <Checkbox
                  id="channel-whatsapp"
                  checked={settings.notification_channels.includes('whatsapp')}
                  onCheckedChange={() => toggleChannel('whatsapp')}
                />
                <MessageSquare className="h-4 w-4 text-slate-700 shrink-0" />
                <span>WhatsApp</span>
              </label>
            </div>

            <Separator />

            <div className="rounded-md border border-stone-200 bg-[#FCFCFB] p-3 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <Label htmlFor="digest-enabled" className="cursor-pointer">Daily Digest</Label>
                  <p className="text-xs text-muted-foreground">Receive a summary instead of individual alerts</p>
                </div>
                <Switch
                  id="digest-enabled"
                  checked={settings.daily_digest_enabled}
                  onCheckedChange={(checked) => setSettings({ ...settings, daily_digest_enabled: checked })}
                />
              </div>

              {settings.daily_digest_enabled && (
                <div className="flex items-center justify-between gap-3 border-t border-stone-200 pt-2.5">
                  <Label htmlFor="digest-time" className="text-xs font-medium text-slate-700">Digest Time</Label>
                  <Input
                    id="digest-time"
                    type="time"
                    className="w-36 bg-white border-stone-200"
                    value={settings.digest_time.slice(0, 5)}
                    onChange={(e) => setSettings({ ...settings, digest_time: e.target.value + ':00' })}
                  />
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Recipients */}
        <Card>
          <CardHeader>
            <CardTitle>Alert Recipients</CardTitle>
            <CardDescription>
              Who should receive the alerts
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Email Recipients */}
            <div className="space-y-2">
              <Label>Email Addresses</Label>
              <div className="flex gap-2">
                <Input
                  placeholder="email@example.com"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && addEmail()}
                />
                <Button variant="outline" onClick={addEmail}>Add</Button>
              </div>
              <div className="flex flex-wrap gap-2">
                {settings.recipient_emails.map((email) => (
                  <Badge key={email} variant="secondary" className="cursor-pointer" onClick={() => removeEmail(email)}>
                    {email} ×
                  </Badge>
                ))}
              </div>
            </div>

            <Separator />

            {/* Phone Recipients */}
            <div className="space-y-2">
              <Label>Phone Numbers (SMS/WhatsApp)</Label>
              <div className="flex gap-2">
                <Input
                  placeholder="+91 9876543210"
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && addPhone()}
                />
                <Button variant="outline" onClick={addPhone}>Add</Button>
              </div>
              <div className="flex flex-wrap gap-2">
                {settings.recipient_phones.map((phone) => (
                  <Badge key={phone} variant="secondary" className="cursor-pointer" onClick={() => removePhone(phone)}>
                    {phone} ×
                  </Badge>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Info Card */}
      <Card className="border-amber-200 bg-amber-50/50 dark:bg-amber-900/10">
        <CardContent className="pt-6">
          <div className="flex gap-3">
            <AlertTriangle className="h-5 w-5 text-amber-500 flex-shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-medium">How alerts work</p>
              <ul className="text-sm text-muted-foreground space-y-1">
                <li>• Alerts are checked automatically every day at 8 AM</li>
                <li>• You won't receive duplicate alerts for the same issue within 24 hours</li>
                <li>• Acknowledge alerts from the dashboard to mark them as handled</li>
                <li>• Use the "Test Alerts" button to manually check for alerts now</li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200 bg-[#FEFEFD] px-5 py-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
        <p className="text-xs text-stone-600">
          Save alert rules or trigger a manual inventory check now.
        </p>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={testAlerts} disabled={testing} className="border-stone-200 bg-white">
            {testing ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <TestTube className="h-4 w-4 mr-2" />}
            {testing ? 'Checking...' : 'Test Alerts'}
          </Button>
          <Button onClick={saveSettings} disabled={saving} className="bg-slate-900 hover:bg-slate-800 text-white">
            {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
            {saving ? 'Saving...' : 'Save Changes'}
          </Button>
        </div>
      </div>
    </div>
  );
}
