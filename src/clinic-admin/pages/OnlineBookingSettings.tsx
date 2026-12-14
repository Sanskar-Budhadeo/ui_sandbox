import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { Globe, Save } from 'lucide-react';
import { invalidateClinicState } from '@/lib/clinicStateInvalidation';

export default function OnlineBookingSettings() {
  const { clinicId } = useClinicAdminAuth();
  const qc = useQueryClient();
  const [branchId, setBranchId] = useState<string>('');
  const [form, setForm] = useState<any>({
    enabled: false, public_slug: '', min_lead_time_min: 60, max_advance_days: 30,
    deposit_pct: 0, cancel_window_hr: 24, confirmation_message: '', booking_limit_per_day: null,
  });

  const { data: branches = [] } = useQuery({
    queryKey: ['branches-bk', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      const { data } = await supabase.from('clinic_branches').select('id,branch_name').eq('clinic_id', clinicId!);
      return data || [];
    },
  });
  useEffect(() => { if (!branchId && branches[0]) setBranchId(branches[0].id); }, [branches, branchId]);

  const { data: settings } = useQuery({
    queryKey: ['booking-settings', branchId],
    enabled: !!branchId,
    queryFn: async () => {
      const { data } = await supabase.from('branch_booking_settings').select('*').eq('branch_id', branchId).maybeSingle();
      return data;
    },
  });

  useEffect(() => { if (settings) setForm(settings); }, [settings]);

  const save = useMutation({
    mutationFn: async () => {
      const payload = {
        branch_id: branchId, clinic_id: clinicId,
        enabled: form.enabled,
        public_slug: form.public_slug || null,
        min_lead_time_min: Number(form.min_lead_time_min) || 60,
        max_advance_days: Number(form.max_advance_days) || 30,
        deposit_pct: Number(form.deposit_pct) || 0,
        cancel_window_hr: Number(form.cancel_window_hr) || 24,
        confirmation_message: form.confirmation_message || null,
        booking_limit_per_day: form.booking_limit_per_day === '' || form.booking_limit_per_day == null ? null : Number(form.booking_limit_per_day),
      };
      if (settings?.id) {
        const { error } = await supabase.from('branch_booking_settings').update(payload).eq('id', settings.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('branch_booking_settings').insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      toast.success('Saved');
      void invalidateClinicState(qc, clinicId, { includeBooking: true });
    },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-stone-200 bg-[#FEFEFD] px-4 py-3">
        <div className="flex items-center gap-2.5">
          <Globe className="h-5 w-5 text-slate-700 shrink-0" />
          <div>
            <h1 className="sr-only">Online Booking Settings</h1>
            <p className="text-xs text-stone-600">Public booking slug, lead-time, deposit and cancellation rules</p>
          </div>
        </div>
        <div className="flex items-center gap-2 min-w-[220px]">
          <Label className="text-xs text-stone-700 shrink-0">Branch</Label>
          <Select value={branchId} onValueChange={setBranchId}>
            <SelectTrigger className="h-9 bg-white border-stone-200"><SelectValue /></SelectTrigger>
            <SelectContent>{branches.map((b: any) => <SelectItem key={b.id} value={b.id}>{b.branch_name}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      </div>

      <Card className="border-stone-200 shadow-[0_1px_2px_rgba(0,0,0,0.02)] overflow-hidden">
        <CardHeader className="pb-4">
          <CardTitle className="text-base">Configuration</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between gap-3 rounded-lg border border-stone-200 bg-[#FCFCFB] px-3.5 py-3">
            <div>
              <Label className="text-sm font-medium text-slate-800">Enable online booking for this branch</Label>
              <p className="text-xs text-muted-foreground">When off, public booking page returns "unavailable"</p>
            </div>
            <Switch checked={!!form.enabled} onCheckedChange={(v) => setForm({ ...form, enabled: v })} className="shrink-0" />
          </div>
          <div>
            <Label>Public Slug</Label>
            <Input value={form.public_slug || ''} onChange={(e) => setForm({ ...form, public_slug: e.target.value })} placeholder="my-clinic-mumbai" className="mt-1.5" />
            <p className="text-xs text-muted-foreground mt-1">Used in the public URL (lowercase, no spaces)</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div><Label>Min Lead Time (minutes)</Label><Input type="number" className="mt-1" value={form.min_lead_time_min} onChange={(e) => setForm({ ...form, min_lead_time_min: e.target.value })} /></div>
            <div><Label>Max Advance (days)</Label><Input type="number" className="mt-1" value={form.max_advance_days} onChange={(e) => setForm({ ...form, max_advance_days: e.target.value })} /></div>
            <div><Label>Deposit %</Label><Input type="number" step="0.1" className="mt-1" value={form.deposit_pct} onChange={(e) => setForm({ ...form, deposit_pct: e.target.value })} /></div>
            <div><Label>Cancellation Window (hours)</Label><Input type="number" className="mt-1" value={form.cancel_window_hr} onChange={(e) => setForm({ ...form, cancel_window_hr: e.target.value })} /></div>
            <div><Label htmlFor="daily-booking-limit">Bookings per day limit</Label><Input id="daily-booking-limit" type="number" min={0} className="mt-1" value={form.booking_limit_per_day ?? ''} onChange={(e) => setForm({ ...form, booking_limit_per_day: e.target.value })} /></div>
          </div>
          <div>
            <Label>Confirmation Message</Label>
            <Textarea value={form.confirmation_message || ''} onChange={(e) => setForm({ ...form, confirmation_message: e.target.value })} placeholder="Shown to patient after booking" className="mt-1.5" />
          </div>
        </CardContent>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-200 bg-[#FEFEFD] px-6 py-3.5">
          <p className="text-xs text-stone-600">Applies public booking rules to the selected branch.</p>
          <Button onClick={() => save.mutate()} disabled={save.isPending} className="bg-slate-900 hover:bg-slate-800 text-white">
            <Save className="h-4 w-4 mr-2" />Save Changes
          </Button>
        </div>
      </Card>
    </div>
  );
}
