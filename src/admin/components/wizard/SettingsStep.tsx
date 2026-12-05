import React, { useState } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import {
  IndianRupee, Clock, Percent, Package, Wallet, Calendar as CalendarIcon,
  MessageSquare, FileText, Award, Plus, Trash2, Save, Loader2, Check,
} from 'lucide-react';
import { toast } from 'sonner';
import { StepProps } from './types';
import { TaxModeCard } from '@/components/clinic/TaxModeCard';
import { persistClinicSettings } from './persistSettings';

export const SettingsStep: React.FC<StepProps> = ({ data, onChange, clinicId, onSaved }) => {
  const [tab, setTab] = useState('operations');
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async (tabName?: string) => {
    setIsSaving(true);
    try {
      if (clinicId) {
        const res = await persistClinicSettings(clinicId, data);
        if (!res.ok) {
          toast.warning('Settings partially saved', {
            description: `Some items could not be saved: ${res.errors.join(', ')}`,
          });
        } else {
          toast.success(tabName ? `${tabName} settings saved successfully!` : 'Settings saved successfully!');
        }
        onSaved?.();
      } else {
        toast.success(tabName ? `${tabName} settings saved to draft!` : 'Settings saved to draft!');
      }
    } catch (err: any) {
      console.error('Error saving settings:', err);
      toast.error('Failed to save settings: ' + (err.message || String(err)));
    } finally {
      setIsSaving(false);
    }
  };

  // Defensive defaults: edit-mode loads may leave nested collections undefined
  if (!data.communications) {
    data.communications = {
      whatsapp_enabled: true, sms_enabled: false, email_enabled: true,
      reminders: { appointment_24h: true, appointment_2h: false, followup: true, birthday: false },
      starter_templates: [],
    } as any;
  }
  if (!data.communications.reminders) {
    data.communications.reminders = { appointment_24h: true, appointment_2h: false, followup: true, birthday: false } as any;
  }
  if (!Array.isArray(data.communications.starter_templates)) data.communications.starter_templates = [];
  if (!Array.isArray(data.business_hours) || data.business_hours.length === 0) {
    (data as any).business_hours = Array.from({ length: 7 }, (_, i) => ({
      weekday: i,
      is_open: i !== 0,
      open_time: '09:00',
      close_time: '19:00',
    }));
  }
  if (!Array.isArray(data.tax_rates)) (data as any).tax_rates = [];
  if (!Array.isArray(data.appointment_types)) (data as any).appointment_types = [];
  if (!Array.isArray(data.appointment_statuses)) (data as any).appointment_statuses = [];
  if (!data.settings) (data as any).settings = {};
  if (!data.invoice) (data as any).invoice = { header: '', footer: '', terms: '', prefix: 'INV', enabled_payment_methods: [] };
  if (!Array.isArray(data.invoice.enabled_payment_methods)) data.invoice.enabled_payment_methods = [];
  if (!data.loyalty) (data as any).loyalty = { enabled: false, preset: 'none' };

  const updateSettings = (key: keyof typeof data.settings, value: any) => {
    onChange({ settings: { ...data.settings, [key]: value } });
  };

  return (
    <div className="space-y-4">
      {clinicId && <TaxModeCard clinicId={clinicId} reloadOnSave={false} />}
      <Tabs value={tab} onValueChange={setTab}>
        <div className="bg-background pb-3 pt-2 border-b">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
            <div className="text-left">
              <h3 className="text-lg font-semibold">Clinic Settings</h3>
              <p className="text-sm text-muted-foreground">
                Configure the essentials so this clinic can operate on day one. Skip any tab you want to configure later.
              </p>
            </div>
            <Button
              type="button"
              onClick={() => handleSave()}
              disabled={isSaving}
              className="gap-1.5 shrink-0 self-start sm:self-center"
            >
              {isSaving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              Save All Settings
            </Button>
          </div>

          <TabsList className="w-full grid h-auto grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
            <TabsTrigger value="operations"><Clock className="h-3.5 w-3.5 mr-1" />Operations</TabsTrigger>
            <TabsTrigger value="billing"><IndianRupee className="h-3.5 w-3.5 mr-1" />Billing</TabsTrigger>
            <TabsTrigger value="comms"><MessageSquare className="h-3.5 w-3.5 mr-1" />Comms</TabsTrigger>
            <TabsTrigger value="clinical"><FileText className="h-3.5 w-3.5 mr-1" />Clinical</TabsTrigger>
            <TabsTrigger value="loyalty"><Award className="h-3.5 w-3.5 mr-1" />Loyalty</TabsTrigger>
          </TabsList>
        </div>

        {/* ---------- Operations ---------- */}
        <TabsContent value="operations" className="space-y-4 mt-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <IndianRupee className="h-4 w-4" /> Pricing & Duration Defaults
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label className="text-sm">Consultation Price (₹)</Label>
                  <Input type="number" min={0}
                    value={data.settings.default_consultation_price ?? ''}
                    onChange={(e) => updateSettings('default_consultation_price', e.target.value === '' ? '' : Number(e.target.value))} />
                </div>
                <div className="space-y-2">
                  <Label className="text-sm" htmlFor="setup_follow_up_price">Follow-up Price (₹)</Label>
                  <Input id="setup_follow_up_price" type="number" min={0} value={data.settings.default_follow_up_price ?? ''} onChange={e => updateSettings('default_follow_up_price', e.target.value === '' ? null : Number(e.target.value))} />
                </div>
                <div className="space-y-2">
                  <Label className="text-sm">Consultation Duration (min)</Label>
                  <Input type="number" min={5} step={5}
                    value={data.settings.default_consultation_duration ?? ''}
                    onChange={(e) => updateSettings('default_consultation_duration', e.target.value === '' ? '' : Number(e.target.value))} />
                </div>
                <div className="space-y-2">
                  <Label className="text-sm">Procedure Duration (min)</Label>
                  <Input type="number" min={5} step={5}
                    value={data.settings.default_procedure_duration ?? ''}
                    onChange={(e) => updateSettings('default_procedure_duration', e.target.value === '' ? '' : Number(e.target.value))} />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <CalendarIcon className="h-4 w-4" /> Business Hours (applied to all branches)
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {data.business_hours.map((h, i) => {
                const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][h.weekday];
                return (
                  <div key={i} className="flex items-center gap-3">
                    <div className="w-14 text-sm font-medium">{day}</div>
                    <Switch className="shrink-0 mt-0.5" checked={h.is_open}
                      onCheckedChange={(v) => {
                        const next = [...data.business_hours];
                        next[i] = { ...h, is_open: v };
                        onChange({ business_hours: next });
                      }} />
                    <Input type="time" className="w-28" disabled={!h.is_open} value={h.open_time}
                      onChange={(e) => {
                        const next = [...data.business_hours];
                        next[i] = { ...h, open_time: e.target.value };
                        onChange({ business_hours: next });
                      }} />
                    <span className="text-xs text-muted-foreground">to</span>
                    <Input type="time" className="w-28" disabled={!h.is_open} value={h.close_time}
                      onChange={(e) => {
                        const next = [...data.business_hours];
                        next[i] = { ...h, close_time: e.target.value };
                        onChange({ business_hours: next });
                      }} />
                  </div>
                );
              })}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Wallet className="h-4 w-4" /> Patient Wallet
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <Label className="text-sm">Enable Patient Wallet</Label>
                  <p className="text-xs text-muted-foreground break-words">Allow patients to maintain prepaid balance</p>
                </div>
                <Switch className="shrink-0 mt-0.5" checked={data.settings.wallet_enabled}
                  onCheckedChange={(v) => updateSettings('wallet_enabled', v)} />
              </div>
              {data.settings.wallet_enabled && (
                <div className="space-y-2">
                  <Label className="text-sm">Minimum Wallet Balance (₹)</Label>
                  <Input type="number" min={0}
                    value={data.settings.wallet_min_balance ?? ''}
                    onChange={(e) => updateSettings('wallet_min_balance', e.target.value === '' ? '' : Number(e.target.value))} />
                </div>
              )}
            </CardContent>
          </Card>

          <div className="flex items-center justify-between p-4 rounded-lg bg-muted/40 border">
            <p className="text-xs text-muted-foreground">
              Save changes to pricing, consultation/procedure durations, business hours, and patient wallet.
            </p>
            <Button
              type="button"
              onClick={() => handleSave('Operations')}
              disabled={isSaving}
              className="gap-1.5 shrink-0"
            >
              {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Save Operations Settings
            </Button>
          </div>
        </TabsContent>

        {/* ---------- Billing ---------- */}
        <TabsContent value="billing" className="space-y-4 mt-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Percent className="h-4 w-4" /> Tax Rates
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {data.tax_rates.map((t, i) => (
                <div key={i} className="grid grid-cols-12 gap-2 items-center">
                  <Input className="col-span-5" placeholder="Name (e.g. GST 18%)" value={t.name}
                    onChange={(e) => {
                      const next = [...data.tax_rates]; next[i] = { ...t, name: e.target.value };
                      onChange({ tax_rates: next });
                    }} />
                  <Input className="col-span-3" type="number" placeholder="%" value={t.percent ?? ''}
                    onChange={(e) => {
                      const next = [...data.tax_rates]; next[i] = { ...t, percent: e.target.value === '' ? 0 : Number(e.target.value) };
                      onChange({ tax_rates: next });
                    }} />
                  <Input className="col-span-3" placeholder="HSN (opt)" value={t.hsn_code || ''}
                    onChange={(e) => {
                      const next = [...data.tax_rates]; next[i] = { ...t, hsn_code: e.target.value };
                      onChange({ tax_rates: next });
                    }} />
                  <Button variant="ghost" size="icon" className="col-span-1"
                    onClick={() => onChange({ tax_rates: data.tax_rates.filter((_, j) => j !== i) })}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
              <Button variant="outline" size="sm"
                onClick={() => onChange({ tax_rates: [...data.tax_rates, { name: '', percent: 0 }] })}>
                <Plus className="h-4 w-4 mr-1" /> Add Tax Rate
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <FileText className="h-4 w-4" /> Invoice Settings
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-sm">Invoice Prefix</Label>
                  <Input value={data.invoice.prefix}
                    onChange={(e) => onChange({ invoice: { ...data.invoice, prefix: e.target.value } })} />
                </div>
                <div className="space-y-1">
                  <Label className="text-sm">Payment Methods</Label>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {['cash', 'card', 'upi', 'netbanking', 'wallet'].map((m) => {
                      const on = data.invoice.enabled_payment_methods.includes(m);
                      return (
                        <Badge key={m} variant={on ? 'default' : 'outline'} className="cursor-pointer capitalize"
                          onClick={() => {
                            const set = new Set(data.invoice.enabled_payment_methods);
                            on ? set.delete(m) : set.add(m);
                            onChange({ invoice: { ...data.invoice, enabled_payment_methods: [...set] } });
                          }}>{m}</Badge>
                      );
                    })}
                  </div>
                </div>
              </div>
              <div className="space-y-1">
                <Label className="text-sm">Header</Label>
                <Textarea rows={2} value={data.invoice.header}
                  onChange={(e) => onChange({ invoice: { ...data.invoice, header: e.target.value } })} />
              </div>
              <div className="space-y-1">
                <Label className="text-sm">Footer</Label>
                <Textarea rows={2} value={data.invoice.footer}
                  onChange={(e) => onChange({ invoice: { ...data.invoice, footer: e.target.value } })} />
              </div>
              <div className="space-y-1">
                <Label className="text-sm">Terms & Conditions</Label>
                <Textarea rows={3} value={data.invoice.terms}
                  onChange={(e) => onChange({ invoice: { ...data.invoice, terms: e.target.value } })} />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Package className="h-4 w-4" /> Inventory Defaults
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-sm">Default GST Rate (%)</Label>
                  <Input type="number" min={0} max={28} value={data.settings.default_inventory_gst ?? ''}
                    onChange={(e) => updateSettings('default_inventory_gst', e.target.value === '' ? '' : Number(e.target.value))} />
                </div>
                <div className="space-y-2">
                  <Label className="text-sm">Minimum Stock Level</Label>
                  <Input type="number" min={0} value={data.settings.default_min_stock_level ?? ''}
                    onChange={(e) => updateSettings('default_min_stock_level', e.target.value === '' ? '' : Number(e.target.value))} />
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="flex items-center justify-between p-4 rounded-lg bg-muted/40 border">
            <p className="text-xs text-muted-foreground">
              Save tax rates, invoice templates, and inventory GST settings.
            </p>
            <Button
              type="button"
              onClick={() => handleSave('Billing')}
              disabled={isSaving}
              className="gap-1.5 shrink-0"
            >
              {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Save Billing Settings
            </Button>
          </div>
        </TabsContent>

        {/* ---------- Communications ---------- */}
        <TabsContent value="comms" className="space-y-4 mt-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Channels</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {(['whatsapp', 'sms', 'email'] as const).map((ch) => {
                const key = `${ch}_enabled` as const;
                return (
                  <div key={ch} className="flex items-start justify-between gap-3">
                    <Label className="text-sm capitalize min-w-0 flex-1">{ch}</Label>
                    <Switch className="shrink-0 mt-0.5" checked={data.communications[key]}
                      onCheckedChange={(v) => onChange({
                        communications: { ...data.communications, [key]: v },
                      })} />
                  </div>
                );
              })}
              <p className="text-xs text-muted-foreground">
                Enable now; add gateway API keys later in Settings → Integrations.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Automated Reminders</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {([
                ['appointment_24h', '24 hours before appointment'],
                ['appointment_2h', '2 hours before appointment'],
                ['followup', 'Follow-up prompts'],
                ['birthday', 'Birthday wishes'],
              ] as const).map(([k, label]) => (
                <div key={k} className="flex items-start justify-between gap-3">
                  <Label className="text-sm min-w-0 flex-1 break-words">{label}</Label>
                  <Switch className="shrink-0 mt-0.5" checked={data.communications.reminders[k]}
                    onCheckedChange={(v) => onChange({
                      communications: {
                        ...data.communications,
                        reminders: { ...data.communications.reminders, [k]: v },
                      },
                    })} />
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Starter Message Templates</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {data.communications.starter_templates.map((t, i) => (
                <div key={i} className="p-3 border rounded-lg space-y-2.5 bg-muted/20">
                  <div className="flex items-center gap-2">
                    <Select value={t.channel}
                      onValueChange={(v: any) => {
                        const next = [...data.communications.starter_templates];
                        next[i] = { ...t, channel: v };
                        onChange({ communications: { ...data.communications, starter_templates: next } });
                      }}>
                      <SelectTrigger className="w-32 shrink-0">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="whatsapp">WhatsApp</SelectItem>
                        <SelectItem value="sms">SMS</SelectItem>
                        <SelectItem value="email">Email</SelectItem>
                      </SelectContent>
                    </Select>
                    <Input className="flex-1" placeholder="Template name" value={t.name}
                      onChange={(e) => {
                        const next = [...data.communications.starter_templates];
                        next[i] = { ...t, name: e.target.value };
                        onChange({ communications: { ...data.communications, starter_templates: next } });
                      }} />
                    <Button variant="ghost" size="sm" className="text-destructive hover:bg-destructive/10 shrink-0"
                      onClick={() => onChange({
                        communications: {
                          ...data.communications,
                          starter_templates: data.communications.starter_templates.filter((_, j) => j !== i),
                        },
                      })}>
                      <Trash2 className="h-4 w-4 mr-1" /> Delete
                    </Button>
                  </div>
                  <Textarea className="w-full text-sm font-sans" rows={2} placeholder="Message body (supports {{patient_name}}, {{appointment_time}}, {{clinic_name}}...)" value={t.body}
                    onChange={(e) => {
                      const next = [...data.communications.starter_templates];
                      next[i] = { ...t, body: e.target.value };
                      onChange({ communications: { ...data.communications, starter_templates: next } });
                    }} />
                </div>
              ))}
              <Button variant="outline" size="sm"
                onClick={() => onChange({
                  communications: {
                    ...data.communications,
                    starter_templates: [...data.communications.starter_templates, {
                      channel: 'whatsapp', name: '', body: '',
                    }],
                  },
                })}>
                <Plus className="h-4 w-4 mr-1" /> Add Template
              </Button>
            </CardContent>
          </Card>

          <div className="flex items-center justify-between p-4 rounded-lg bg-muted/40 border">
            <p className="text-xs text-muted-foreground">
              Save messaging channels, automated appointment reminders, and starter templates.
            </p>
            <Button
              type="button"
              onClick={() => handleSave('Communications')}
              disabled={isSaving}
              className="gap-1.5 shrink-0"
            >
              {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Save Communications Settings
            </Button>
          </div>
        </TabsContent>

        {/* ---------- Clinical ---------- */}
        <TabsContent value="clinical" className="space-y-4 mt-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Appointment Types</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {data.appointment_types.map((t, i) => (
                <div key={i} className="grid grid-cols-12 gap-2 items-center">
                  <Input className="col-span-6" placeholder="Type name" value={t.name}
                    onChange={(e) => {
                      const next = [...data.appointment_types]; next[i] = { ...t, name: e.target.value };
                      onChange({ appointment_types: next });
                    }} />
                  <Input className="col-span-2" type="color" value={t.color}
                    onChange={(e) => {
                      const next = [...data.appointment_types]; next[i] = { ...t, color: e.target.value };
                      onChange({ appointment_types: next });
                    }} />
                  <Input className="col-span-3" type="number" min={5} step={5} placeholder="min"
                    value={t.duration_minutes}
                    onChange={(e) => {
                      const next = [...data.appointment_types]; next[i] = { ...t, duration_minutes: Number(e.target.value) };
                      onChange({ appointment_types: next });
                    }} />
                  <Button variant="ghost" size="icon" className="col-span-1"
                    onClick={() => onChange({ appointment_types: data.appointment_types.filter((_, j) => j !== i) })}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
              <Button variant="outline" size="sm"
                onClick={() => onChange({ appointment_types: [...data.appointment_types, { name: '', color: '#3b82f6', duration_minutes: 15 }] })}>
                <Plus className="h-4 w-4 mr-1" /> Add Type
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Appointment Statuses</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {data.appointment_statuses.map((s, i) => (
                <div key={i} className="grid grid-cols-12 gap-2 items-center">
                  <Input className="col-span-8" placeholder="Status" value={s.name}
                    onChange={(e) => {
                      const next = [...data.appointment_statuses]; next[i] = { ...s, name: e.target.value };
                      onChange({ appointment_statuses: next });
                    }} />
                  <Input className="col-span-3" type="color" value={s.color}
                    onChange={(e) => {
                      const next = [...data.appointment_statuses]; next[i] = { ...s, color: e.target.value };
                      onChange({ appointment_statuses: next });
                    }} />
                  <Button variant="ghost" size="icon" className="col-span-1"
                    onClick={() => onChange({ appointment_statuses: data.appointment_statuses.filter((_, j) => j !== i) })}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
              <Button variant="outline" size="sm"
                onClick={() => onChange({
                  appointment_statuses: [...data.appointment_statuses, {
                    name: '', color: '#3b82f6', order_index: data.appointment_statuses.length + 1,
                  }],
                })}>
                <Plus className="h-4 w-4 mr-1" /> Add Status
              </Button>
            </CardContent>
          </Card>

          <div className="flex items-center justify-between p-4 rounded-lg bg-muted/40 border">
            <p className="text-xs text-muted-foreground">
              Save custom appointment types and calendar workflow statuses.
            </p>
            <Button
              type="button"
              onClick={() => handleSave('Clinical')}
              disabled={isSaving}
              className="gap-1.5 shrink-0"
            >
              {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Save Clinical Settings
            </Button>
          </div>
        </TabsContent>

        {/* ---------- Loyalty ---------- */}
        <TabsContent value="loyalty" className="space-y-4 mt-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Award className="h-4 w-4" /> Loyalty Program
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <Label className="text-sm">Enable Loyalty Program</Label>
                  <p className="text-xs text-muted-foreground break-words">Reward patients with points on visits and purchases</p>
                </div>
                <Switch className="shrink-0 mt-0.5" checked={data.loyalty.enabled}
                  onCheckedChange={(v) => onChange({ loyalty: { ...data.loyalty, enabled: v } })} />
              </div>
              {data.loyalty.enabled && (
                <div className="space-y-2">
                  <Label className="text-sm">Preset</Label>
                  <Select value={data.loyalty.preset}
                    onValueChange={(v: any) => onChange({ loyalty: { ...data.loyalty, preset: v } })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="basic">Basic — 1 point per ₹100 spent</SelectItem>
                      <SelectItem value="tiered">Tiered — Bronze / Silver / Gold</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    Full loyalty configuration (rewards catalog, expiry) is available post-onboarding.
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          <div className="flex items-center justify-between p-4 rounded-lg bg-muted/40 border">
            <p className="text-xs text-muted-foreground">
              Save loyalty program enablement and preset tiers.
            </p>
            <Button
              type="button"
              onClick={() => handleSave('Loyalty')}
              disabled={isSaving}
              className="gap-1.5 shrink-0"
            >
              {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Save Loyalty Settings
            </Button>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
};
