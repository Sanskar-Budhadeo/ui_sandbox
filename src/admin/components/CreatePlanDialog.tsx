import { useState } from 'react';
import { Loader2, Plus } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';

const FEATURES: [string, string][] = [
  ['whatsapp_bot', 'WhatsApp AI chatbot'],
  ['whatsapp_calls', 'WhatsApp voice calls'],
  ['dermatoscope', 'Dermatoscope'],
  ['digital_twin', 'Digital Twin'],
  ['academy', 'Academy'],
  ['clinical_trials', 'Clinical trials'],
  ['ai_video', 'AI video'],
];

export function planCodeFrom(label: string) {
  return label.trim().toUpperCase().replace(/[^A-Z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
}

export function CreatePlanDialog({ nextOrder, onCreated }: { nextOrder: number; onCreated: () => void }) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [f, setF] = useState({ label: '', code: '', description: '', price: '0', cycle: 'monthly', branches: '1', kiosks: '0', seats: '5', botCredits: '0', voiceMinutes: '0' });
  const [features, setFeatures] = useState<Record<string, boolean>>({});
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF((p) => ({ ...p, [k]: e.target.value }));
  const int = (v: string) => Math.max(0, Math.floor(Number(v) || 0));

  const save = async () => {
    const code = (f.code || planCodeFrom(f.label)).trim();
    if (!f.label.trim() || !code) return toast.error('Plan name is required');
    if (!(Number(f.price) >= 0)) return toast.error('Price must be zero or more');
    setSaving(true);
    const { error } = await supabase.from('platform_plans' as any).insert({
      plan_label: f.label.trim(), plan_code: code, description: f.description.trim() || null,
      price: Math.round(Number(f.price) * 100) / 100, currency: 'INR', billing_cycle: f.cycle,
      max_branches: int(f.branches), max_kiosks: int(f.kiosks), max_seats: int(f.seats),
      quotas: { whatsapp_bot_credits: int(f.botCredits), whatsapp_voice_minutes: int(f.voiceMinutes) },
      features, display_order: nextOrder, is_active: true,
    } as any);
    setSaving(false);
    if (error) return toast.error(error.code === '23505' ? 'A plan with this code already exists' : 'Could not create plan');
    toast.success(`${f.label} created`);
    setOpen(false);
    onCreated();
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm"><Plus className="mr-1 h-4 w-4" />Create plan</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader><DialogTitle>Create custom plan</DialogTitle></DialogHeader>
        <div className="grid gap-3">
          <div className="grid gap-1"><Label>Plan name</Label><Input value={f.label} onChange={set('label')} placeholder="Clinic Pro + WhatsApp" /></div>
          <div className="grid gap-1"><Label>Plan code</Label><Input value={f.code} onChange={set('code')} placeholder={planCodeFrom(f.label) || 'CLINIC-PRO'} /></div>
          <div className="grid gap-1"><Label>Description</Label><Textarea rows={2} value={f.description} onChange={set('description')} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1"><Label>Price (₹)</Label><Input type="number" min={0} value={f.price} onChange={set('price')} /></div>
            <div className="grid gap-1"><Label>Billing</Label>
              <Select value={f.cycle} onValueChange={(v) => setF((p) => ({ ...p, cycle: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="monthly">Monthly</SelectItem>
                  <SelectItem value="quarterly">Quarterly</SelectItem>
                  <SelectItem value="annual">Annual</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="grid gap-1"><Label>Branches</Label><Input type="number" min={0} value={f.branches} onChange={set('branches')} /></div>
            <div className="grid gap-1"><Label>Kiosks</Label><Input type="number" min={0} value={f.kiosks} onChange={set('kiosks')} /></div>
            <div className="grid gap-1"><Label>Seats</Label><Input type="number" min={0} value={f.seats} onChange={set('seats')} /></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1"><Label>Bot credits / month</Label><Input type="number" min={0} value={f.botCredits} onChange={set('botCredits')} /></div>
            <div className="grid gap-1"><Label>Voice minutes / month</Label><Input type="number" min={0} value={f.voiceMinutes} onChange={set('voiceMinutes')} /></div>
          </div>
          <div className="grid gap-2">
            <Label>Included features</Label>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {FEATURES.map(([k, l]) => (
                <label key={k} className="flex items-center gap-2 text-body-sm">
                  <Checkbox checked={!!features[k]} onCheckedChange={(v) => setFeatures((p) => ({ ...p, [k]: v === true }))} />{l}
                </label>
              ))}
            </div>
          </div>
          <p className="text-body-xs text-muted-foreground">This sets Medikno's plan. Green API tariffs are still changed in the Green API account.</p>
        </div>
        <DialogFooter>
          <Button onClick={save} disabled={saving} className="w-full sm:w-auto">{saving && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}Save plan</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
