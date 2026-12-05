import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { FunctionsHttpError } from '@supabase/supabase-js';
import {
  Bot,
  Sparkles,
  Save,
  Loader2,
  Calendar,
  IndianRupee,
  Link as LinkIcon,
  Bell,
  ShieldCheck,
  CheckCircle2,
  UserCheck,
  Clock,
  MessageSquare,
  HelpCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { invokeWhatsApp } from '@/lib/invokeWhatsApp';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';

export interface ReceptionistConfig {
  assistant_name: string;
  reply_length: 'short' | 'normal' | 'detailed';
  show_emojis: boolean;
  show_welcome_menu: boolean;
  slot_mode: 'open_slots' | 'ask_preferred_time';
  allowed_doctor_ids: string[];
  ask_clinical_concerns: boolean;
  allow_bot_cancellation: boolean;
  allow_bot_rescheduling: boolean;
  allow_new_registration: boolean;
  pricing_policy: 'none' | 'consultation_only' | 'starting_prices';
  consultation_fee: number;
  approved_starting_prices: Record<string, number>;
  pricing_disclaimer: string;
  links: {
    google_maps: boolean;
    google_reviews: boolean;
    instagram: boolean;
    website: boolean;
    instagram_url: string;
    website_url: string;
    google_reviews_url: string;
  };
  reminder_tiers_hours: number[];
  quiet_hours: { start: string; end: string };
  noshow_followup_enabled: boolean;
  noshow_followup_time: string;
  staff_takeover_keyword: string;
  after_hours_message: string;
  phone_greeting_message: string;
  phone_away_message: string;
  extra_rules: string;
}

export const DEFAULT_CONFIG: ReceptionistConfig = {
  assistant_name: 'Rana',
  reply_length: 'short',
  show_emojis: true,
  show_welcome_menu: false,
  slot_mode: 'ask_preferred_time',
  allowed_doctor_ids: [],
  ask_clinical_concerns: true,
  allow_bot_cancellation: true,
  allow_bot_rescheduling: true,
  allow_new_registration: true,
  pricing_policy: 'consultation_only',
  consultation_fee: 900,
  approved_starting_prices: {},
  pricing_disclaimer: 'Final treatment plan and pricing are determined during consultation after in-person assessment.',
  links: {
    google_maps: true,
    google_reviews: true,
    instagram: true,
    website: true,
    instagram_url: 'https://instagram.com/demoaesthetics',
    website_url: 'https://example.com',
    google_reviews_url: '',
  },
  reminder_tiers_hours: [24, 6],
  quiet_hours: { start: '22:00', end: '08:00' },
  noshow_followup_enabled: true,
  noshow_followup_time: '19:30',
  staff_takeover_keyword: 'STAFF',
  after_hours_message: 'Our clinic is currently closed. Our hours are 10:00 AM to 8:00 PM. Leave your message and we will respond first thing in the morning!',
  extra_rules: '',
  phone_greeting_message: '',
  phone_away_message: '',
};

async function callBot(clinicId: string, body: Record<string, unknown>) {
  const { data, error } = await invokeWhatsApp('clinic-whatsapp-bot', { body: { ...body, clinic_id: clinicId } });
  if (error) {
    let m = error.message;
    if (error instanceof FunctionsHttpError) {
      try {
        m = JSON.parse(await error.context.text()).error || m;
      } catch {
        // keep message
      }
    }
    throw new Error(m);
  }
  if (data?.error) throw new Error(data.error);
  return data;
}

export function ReceptionistSettingsPanel({ clinicId }: { clinicId: string }) {
  const [config, setConfig] = useState<ReceptionistConfig>(DEFAULT_CONFIG);
  const [doctors, setDoctors] = useState<Array<{ id: string; roster_id: string; name: string; email?: string }>>([]);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    callBot(clinicId, { action: 'get_receptionist' })
      .then((data) => {
        if (!active) return;
        if (data.doctors) setDoctors(data.doctors);
        if (data.receptionist && Object.keys(data.receptionist).length > 0) {
          setConfig({
            ...DEFAULT_CONFIG,
            ...data.receptionist,
            links: { ...DEFAULT_CONFIG.links, ...(data.receptionist.links ?? {}) },
            quiet_hours: { ...DEFAULT_CONFIG.quiet_hours, ...(data.receptionist.quiet_hours ?? {}) },
          });
        }
      })
      .catch((e) => toast.error(e.message))
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [clinicId]);

  const applyPreset = (presetKey: 'skin_firm' | 'standard' | 'self_service') => {
    if (presetKey === 'skin_firm') {
      const leadDoc = doctors[0];
      setConfig({
        ...config,
        assistant_name: 'Aria',
        reply_length: 'short',
        show_emojis: true,
        show_welcome_menu: false,
        slot_mode: 'ask_preferred_time',
        allowed_doctor_ids: leadDoc ? [leadDoc.id] : config.allowed_doctor_ids,
        ask_clinical_concerns: true,
        pricing_policy: 'consultation_only',
        consultation_fee: 900,
        pricing_disclaimer: 'Final treatment plan and pricing are assessed by our specialist during consultation after examination.',
        links: {
          google_maps: true,
          google_reviews: true,
          instagram: true,
          website: true,
          instagram_url: 'https://instagram.com/demoaesthetics',
          website_url: 'https://example.com',
          google_reviews_url: '',
        },
        reminder_tiers_hours: [24, 6],
        quiet_hours: { start: '22:00', end: '08:00' },
        noshow_followup_enabled: true,
        noshow_followup_time: '19:30',
        staff_takeover_keyword: 'STAFF',
        after_hours_message: 'Our clinic is currently closed. Our hours are 10:00 AM to 8:00 PM. Leave your message and our team will get back to you in the morning!',
        extra_rules: 'Warm, caring and professional aesthetic clinic tone. Always ask the patient\'s clinical skin/hair concern before confirming consultation bookings.',
      });
      toast.success('Applied "Boutique Clinic (Aria)" preset. Review settings and click Save.');
    } else if (presetKey === 'standard') {
      setConfig({
        ...config,
        assistant_name: 'Assistant',
        reply_length: 'normal',
        show_emojis: true,
        show_welcome_menu: true,
        slot_mode: 'open_slots',
        allowed_doctor_ids: [],
        pricing_policy: 'consultation_only',
        consultation_fee: 800,
        pricing_disclaimer: 'Treatment plan and charges are confirmed during in-person doctor consultation.',
        reminder_tiers_hours: [24],
        noshow_followup_enabled: true,
        noshow_followup_time: '19:30',
      });
      toast.success('Applied "Standard Aesthetics Clinic" preset.');
    } else {
      setConfig({
        ...config,
        assistant_name: 'Care Assistant',
        reply_length: 'normal',
        show_emojis: true,
        show_welcome_menu: true,
        slot_mode: 'open_slots',
        allowed_doctor_ids: [],
        pricing_policy: 'starting_prices',
        consultation_fee: 900,
        pricing_disclaimer: 'Indicative starting rates. Actual fee is tailored by treating doctor.',
        reminder_tiers_hours: [24, 6],
        noshow_followup_enabled: true,
      });
      toast.success('Applied "Full Self-Service" preset.');
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await callBot(clinicId, {
        action: 'save_receptionist',
        receptionist: config,
      });
      toast.success('Virtual receptionist settings saved successfully');
    } catch (e: any) {
      toast.error(e.message || 'Could not save receptionist settings');
    } finally {
      setSaving(false);
    }
  };

  const toggleDoctor = (docId: string) => {
    setConfig((prev) => {
      const exists = prev.allowed_doctor_ids.includes(docId);
      const next = exists
        ? prev.allowed_doctor_ids.filter((id) => id !== docId)
        : [...prev.allowed_doctor_ids, docId];
      return { ...prev, allowed_doctor_ids: next };
    });
  };

  const toggleReminderTier = (hours: number) => {
    setConfig((prev) => {
      const exists = prev.reminder_tiers_hours.includes(hours);
      const next = exists
        ? prev.reminder_tiers_hours.filter((h) => h !== hours)
        : [...prev.reminder_tiers_hours, hours].sort((a, b) => b - a);
      return { ...prev, reminder_tiers_hours: next };
    });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-12 text-muted-foreground">
        <Loader2 className="h-6 w-6 animate-spin mr-2" />
        Loading Virtual Receptionist settings…
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 1-Click Presets Banner */}
      <Card className="border-primary/20 bg-gradient-to-r from-primary/5 via-background to-primary/5">
        <CardContent className="pt-6">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-primary" />
                <h3 className="font-semibold text-foreground">One-Click Clinic Presets</h3>
              </div>
              <p className="text-sm text-muted-foreground mt-1">
                Apply pre-configured settings tailored for specific clinic operational personas. Changes apply to the form for your review.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                className="border-primary/40 hover:bg-primary/10"
                onClick={() => applyPreset('skin_firm')}
              >
                ✨ Boutique Clinic (Aria)
              </Button>
              <Button variant="outline" size="sm" onClick={() => applyPreset('standard')}>
                🏢 Standard Aesthetics
              </Button>
              <Button variant="outline" size="sm" onClick={() => applyPreset('self_service')}>
                ⚡ Full Self-Service
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Card 1: Identity & Tone */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Bot className="h-4 w-4 text-primary" />
              1. Identity, Style & Conversation Tone
            </CardTitle>
            <CardDescription>
              Configure how the virtual receptionist introduces herself and formats responses.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="asst-name">Receptionist / Assistant Name</Label>
              <Input
                id="asst-name"
                value={config.assistant_name}
                maxLength={60}
                placeholder="e.g. Rana"
                onChange={(e) => setConfig({ ...config, assistant_name: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="phone-greeting">WhatsApp Business phone greeting (exact text)</Label>
              <Textarea id="phone-greeting" rows={3} maxLength={6000} value={config.phone_greeting_message} onChange={e => setConfig({ ...config, phone_greeting_message: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="phone-away">WhatsApp Business phone away message (exact text)</Label>
              <Textarea id="phone-away" rows={3} maxLength={6000} value={config.phone_away_message} onChange={e => setConfig({ ...config, phone_away_message: e.target.value })} />
            </div>

            <div className="space-y-2">
              <Label>Reply Length & Format</Label>
              <RadioGroup
                value={config.reply_length}
                onValueChange={(val: any) => setConfig({ ...config, reply_length: val })}
                className="grid grid-cols-3 gap-2"
              >
                <div className="flex items-center space-x-2 border rounded-lg p-2.5 cursor-pointer hover:bg-muted/50">
                  <RadioGroupItem value="short" id="len-short" />
                  <Label htmlFor="len-short" className="cursor-pointer text-xs">
                    Short (1–3 lines)
                  </Label>
                </div>
                <div className="flex items-center space-x-2 border rounded-lg p-2.5 cursor-pointer hover:bg-muted/50">
                  <RadioGroupItem value="normal" id="len-normal" />
                  <Label htmlFor="len-normal" className="cursor-pointer text-xs">
                    Normal
                  </Label>
                </div>
                <div className="flex items-center space-x-2 border rounded-lg p-2.5 cursor-pointer hover:bg-muted/50">
                  <RadioGroupItem value="detailed" id="len-detailed" />
                  <Label htmlFor="len-detailed" className="cursor-pointer text-xs">
                    Detailed
                  </Label>
                </div>
              </RadioGroup>
            </div>

            <div className="flex items-center justify-between pt-2">
              <div className="space-y-0.5">
                <Label>Include Warm Emojis</Label>
                <p className="text-xs text-muted-foreground">e.g. 👋, ✨, 📍 for a friendly greeting</p>
              </div>
              <Switch
                checked={config.show_emojis}
                onCheckedChange={(v) => setConfig({ ...config, show_emojis: v })}
              />
            </div>

            <div className="flex items-center justify-between pt-2">
              <div className="space-y-0.5">
                <Label>Numbered Welcome Menu</Label>
                <p className="text-xs text-muted-foreground">Show options like "1. Book, 2. Inquiry". Turn OFF for conversational style.</p>
              </div>
              <Switch
                checked={config.show_welcome_menu}
                onCheckedChange={(v) => setConfig({ ...config, show_welcome_menu: v })}
              />
            </div>
          </CardContent>
        </Card>

        {/* Card 2: Doctor & Slot Controls */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <UserCheck className="h-4 w-4 text-primary" />
              2. Doctor Allowlist & Private Slot Mode
            </CardTitle>
            <CardDescription>
              Restrict WhatsApp bookings to specific doctors and keep calendar availability private.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Doctor Booking Scope</Label>
              <p className="text-xs text-muted-foreground">
                Select doctors available for WhatsApp booking. Excluded doctors will NOT be visible or booked. Leave empty to allow all doctors.
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                {doctors.map((d) => {
                  const isSelected = config.allowed_doctor_ids.includes(d.id);
                  return (
                    <Badge
                      key={d.id}
                      variant={isSelected ? 'default' : 'outline'}
                      className="cursor-pointer py-1 px-3 text-xs"
                      onClick={() => toggleDoctor(d.id)}
                    >
                      {isSelected ? '✓ ' : '+ '}
                      {d.name}
                    </Badge>
                  );
                })}
                {doctors.length === 0 && (
                  <span className="text-xs text-muted-foreground">No doctor profiles configured</span>
                )}
              </div>
            </div>

            <div className="space-y-2 pt-2">
              <Label>Calendar Slot Privacy Mode</Label>
              <RadioGroup
                value={config.slot_mode}
                onValueChange={(val: any) => setConfig({ ...config, slot_mode: val })}
                className="grid grid-cols-2 gap-2"
              >
                <div className="flex flex-col space-y-1 border rounded-lg p-3 cursor-pointer hover:bg-muted/50">
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="ask_preferred_time" id="mode-private" />
                    <Label htmlFor="mode-private" className="cursor-pointer font-medium text-xs">
                      Ask preferred time
                    </Label>
                  </div>
                  <span className="text-[11px] text-muted-foreground pl-6">
                    Doctor calendar remains private. Bot asks patient for preferred time and checks only that slot.
                  </span>
                </div>
                <div className="flex flex-col space-y-1 border rounded-lg p-3 cursor-pointer hover:bg-muted/50">
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="open_slots" id="mode-open" />
                    <Label htmlFor="mode-open" className="cursor-pointer font-medium text-xs">
                      Show open slots
                    </Label>
                  </div>
                  <span className="text-[11px] text-muted-foreground pl-6">
                    Displays available slots across morning, afternoon, and evening.
                  </span>
                </div>
              </RadioGroup>
            </div>

            <div className="flex items-center justify-between pt-2">
              <div className="space-y-0.5">
                <Label>Ask Clinical Concerns First</Label>
                <p className="text-xs text-muted-foreground">Inquire about skin/hair concerns before finalizing booking</p>
              </div>
              <Switch
                checked={config.ask_clinical_concerns}
                onCheckedChange={(v) => setConfig({ ...config, ask_clinical_concerns: v })}
              />
            </div>
          </CardContent>
        </Card>

        {/* Card 3: Pricing Policy Engine */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <IndianRupee className="h-4 w-4 text-primary" />
              3. Server-Enforced Pricing Policy
            </CardTitle>
            <CardDescription>
              Controls what pricing information the bot is permitted to disclose on WhatsApp.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <RadioGroup
              value={config.pricing_policy}
              onValueChange={(val: any) => setConfig({ ...config, pricing_policy: val })}
              className="space-y-2"
            >
              <div className="flex items-start space-x-2 border rounded-lg p-3 cursor-pointer hover:bg-muted/50">
                <RadioGroupItem value="none" id="price-none" className="mt-1" />
                <div className="cursor-pointer">
                  <Label htmlFor="price-none" className="font-medium cursor-pointer">
                    1. Hide all prices (Default)
                  </Label>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Bot refuses all price inquiries and states prices are shared in-person at clinic.
                  </p>
                </div>
              </div>

              <div className="flex items-start space-x-2 border rounded-lg p-3 cursor-pointer hover:bg-muted/50">
                <RadioGroupItem value="consultation_only" id="price-consult" className="mt-1" />
                <div className="cursor-pointer">
                  <Label htmlFor="price-consult" className="font-medium cursor-pointer">
                    2. Doctor consultation fee only (Recommended)
                  </Label>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Permits stating the exact consultation fee (e.g. ₹900). All procedures and packages are strictly kept for in-person assessment.
                  </p>
                </div>
              </div>

              <div className="flex items-start space-x-2 border rounded-lg p-3 cursor-pointer hover:bg-muted/50">
                <RadioGroupItem value="starting_prices" id="price-starting" className="mt-1" />
                <div className="cursor-pointer">
                  <Label htmlFor="price-starting" className="font-medium cursor-pointer">
                    3. Indicative starting prices
                  </Label>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Allows quoting catalog starting rates with mandatory pricing disclaimer.
                  </p>
                </div>
              </div>
            </RadioGroup>

            {config.pricing_policy !== 'none' && (
              <div className="grid grid-cols-2 gap-4 pt-2">
                <div className="space-y-1.5">
                  <Label htmlFor="consult-fee">Consultation Fee (₹)</Label>
                  <Input
                    id="consult-fee"
                    type="number"
                    min="0"
                    step="50"
                    value={config.consultation_fee}
                    onChange={(e) => setConfig({ ...config, consultation_fee: Number(e.target.value) || 0 })}
                  />
                </div>
                <div className="space-y-1.5 col-span-2">
                  <Label htmlFor="disclaimer">Mandatory Pricing Disclaimer</Label>
                  <Input
                    id="disclaimer"
                    value={config.pricing_disclaimer}
                    maxLength={300}
                    onChange={(e) => setConfig({ ...config, pricing_disclaimer: e.target.value })}
                  />
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Card 4: Verified Links */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <LinkIcon className="h-4 w-4 text-primary" />
              4. Verified Clinic Links in Confirmations
            </CardTitle>
            <CardDescription>
              Automatically appends clinic credentials to booking and confirmation messages.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Google Maps Location</Label>
                <p className="text-xs text-muted-foreground">Pulls active clinic branch map link</p>
              </div>
              <Switch
                checked={config.links.google_maps}
                onCheckedChange={(v) =>
                  setConfig({ ...config, links: { ...config.links, google_maps: v } })
                }
              />
            </div>

            <div className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between">
                <Label htmlFor="insta-url">Instagram Profile</Label>
                <Switch
                  checked={config.links.instagram}
                  onCheckedChange={(v) =>
                    setConfig({ ...config, links: { ...config.links, instagram: v } })
                  }
                />
              </div>
              {config.links.instagram && (
                <Input
                  id="insta-url"
                  placeholder="https://instagram.com/demoaesthetics"
                  value={config.links.instagram_url}
                  onChange={(e) =>
                    setConfig({ ...config, links: { ...config.links, instagram_url: e.target.value } })
                  }
                />
              )}
            </div>

            <div className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between">
                <Label htmlFor="web-url">Clinic Website</Label>
                <Switch
                  checked={config.links.website}
                  onCheckedChange={(v) =>
                    setConfig({ ...config, links: { ...config.links, website: v } })
                  }
                />
              </div>
              {config.links.website && (
                <Input
                  id="web-url"
                  placeholder="https://example.com"
                  value={config.links.website_url}
                  onChange={(e) =>
                    setConfig({ ...config, links: { ...config.links, website_url: e.target.value } })
                  }
                />
              )}
            </div>

            <div className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between">
                <Label htmlFor="rev-url">Google Review Link</Label>
                <Switch
                  checked={config.links.google_reviews}
                  onCheckedChange={(v) =>
                    setConfig({ ...config, links: { ...config.links, google_reviews: v } })
                  }
                />
              </div>
              {config.links.google_reviews && (
                <Input
                  id="rev-url"
                  placeholder="https://g.page/r/.../review"
                  value={config.links.google_reviews_url}
                  onChange={(e) =>
                    setConfig({ ...config, links: { ...config.links, google_reviews_url: e.target.value } })
                  }
                />
              )}
            </div>
          </CardContent>
        </Card>

        {/* Card 5: Multi-Tier Reminders & No-Show */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Bell className="h-4 w-4 text-primary" />
              5. Multi-Tier Reminders & No-Show Recovery
            </CardTitle>
            <CardDescription>
              Configure pre-appointment reminder intervals, quiet hours, and evening rebooking messages.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Reminder Tiers (Hours Prior)</Label>
              <div className="flex gap-2">
                {[24, 6, 2].map((h) => {
                  const isChecked = config.reminder_tiers_hours.includes(h);
                  return (
                    <Badge
                      key={h}
                      variant={isChecked ? 'default' : 'outline'}
                      className="cursor-pointer py-1 px-3 text-xs"
                      onClick={() => toggleReminderTier(h)}
                    >
                      {isChecked ? '✓ ' : '+ '}
                      {h} Hours Before
                    </Badge>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 pt-1">
              <div className="space-y-1.5">
                <Label htmlFor="q-start">Quiet Hours Start</Label>
                <Input
                  id="q-start"
                  type="time"
                  value={config.quiet_hours.start}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      quiet_hours: { ...config.quiet_hours, start: e.target.value },
                    })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="q-end">Quiet Hours End</Label>
                <Input
                  id="q-end"
                  type="time"
                  value={config.quiet_hours.end}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      quiet_hours: { ...config.quiet_hours, end: e.target.value },
                    })
                  }
                />
              </div>
            </div>

            <div className="border-t pt-3 space-y-2">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Evening No-Show Check-in</Label>
                  <p className="text-xs text-muted-foreground">
                    Automatically messages no-show patients with a 1-click rebooking link
                  </p>
                </div>
                <Switch
                  checked={config.noshow_followup_enabled}
                  onCheckedChange={(v) => setConfig({ ...config, noshow_followup_enabled: v })}
                />
              </div>
              {config.noshow_followup_enabled && (
                <div className="flex items-center gap-2 pt-1">
                  <Label htmlFor="ns-time" className="text-xs whitespace-nowrap">
                    Dispatch Time (IST):
                  </Label>
                  <Input
                    id="ns-time"
                    type="time"
                    className="w-32"
                    value={config.noshow_followup_time}
                    onChange={(e) => setConfig({ ...config, noshow_followup_time: e.target.value })}
                  />
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Card 6: Safety, Handoff & Extra Rules */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-primary" />
              6. Safety, Handoff & Custom Rules
            </CardTitle>
            <CardDescription>
              Emergency keywords, staff takeover overrides, and clinic-specific behavioral instructions.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="takeover-kw">Staff Takeover Keyword</Label>
              <Input
                id="takeover-kw"
                maxLength={20}
                placeholder="STAFF"
                value={config.staff_takeover_keyword}
                onChange={(e) => setConfig({ ...config, staff_takeover_keyword: e.target.value.toUpperCase() })}
              />
              <p className="text-[11px] text-muted-foreground">
                Typing this keyword instantly pauses the bot and flags conversation for staff takeover.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="after-hrs">After-Hours Reply Message</Label>
              <Textarea
                id="after-hrs"
                rows={2}
                maxLength={500}
                value={config.after_hours_message}
                onChange={(e) => setConfig({ ...config, after_hours_message: e.target.value })}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="extra-rules">Extra Clinic Rules (Injected into bot prompt)</Label>
              <Textarea
                id="extra-rules"
                rows={3}
                maxLength={1500}
                placeholder="e.g. Always inquire if patient has active allergies before booking chemical peels. Free valet parking available at rear entrance."
                value={config.extra_rules}
                onChange={(e) => setConfig({ ...config, extra_rules: e.target.value })}
              />
              <span className="text-[10px] text-muted-foreground float-right">
                {config.extra_rules.length}/1500 chars
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Save Button */}
      <div className="flex justify-end gap-3 pt-2">
        <Button size="lg" onClick={handleSave} disabled={saving} className="px-8">
          {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
          Save Virtual Receptionist Settings
        </Button>
      </div>
    </div>
  );
}
