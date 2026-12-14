import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '@/clinic-admin/hooks/useClinicAdminAuth';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Globe, Save } from 'lucide-react';
import { toast } from 'sonner';
import { invalidateClinicState } from '@/lib/clinicStateInvalidation';

export function OnlineBookingAndLimitsCard() {
  const { clinicId } = useClinicAdminAuth();
  const qc = useQueryClient();
  const [branchId, setBranchId] = useState<string>('');
  const [enabled, setEnabled] = useState(false);
  const [queueLimit, setQueueLimit] = useState<string>('');
  const [bookingLimit, setBookingLimit] = useState<string>('');
  const [roomMode, setRoomMode] = useState<'auto' | 'fixed' | 'ask'>('auto');
  const [defaultRoomId, setDefaultRoomId] = useState<string>('');

  const { data: rooms = [] } = useQuery({
    queryKey: ['ob-rooms', branchId],
    enabled: !!branchId,
    queryFn: async () => {
      const { data } = await supabase
        .from('clinic_resources')
        .select('id, resource_name')
        .eq('branch_id', branchId)
        .eq('resource_type', 'room')
        .order('resource_name');
      return data || [];
    },
  });

  const { data: branches = [] } = useQuery({
    queryKey: ['ob-branches', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      const { data } = await supabase.from('clinic_branches').select('id, branch_name').eq('clinic_id', clinicId!);
      return data || [];
    },
  });

  useEffect(() => { if (!branchId && branches[0]) setBranchId((branches[0] as any).id); }, [branches, branchId]);

  const { data: settings } = useQuery({
    queryKey: ['ob-settings', branchId],
    enabled: !!branchId,
    queryFn: async () => {
      const { data } = await supabase
        .from('branch_booking_settings')
        .select('*')
        .eq('branch_id', branchId)
        .maybeSingle();
      return data;
    },
  });

  useEffect(() => {
    setEnabled(!!(settings as any)?.enabled);
    setQueueLimit((settings as any)?.queue_limit?.toString() ?? '');
    setBookingLimit((settings as any)?.booking_limit_per_day?.toString() ?? '');
    setRoomMode(((settings as any)?.room_assignment_mode as any) || 'auto');
    setDefaultRoomId((settings as any)?.default_room_id || '');
  }, [settings]);

  const save = useMutation({
    mutationFn: async () => {
      if (!branchId || !clinicId) throw new Error('Branch required');
      const payload: any = {
        branch_id: branchId,
        clinic_id: clinicId,
        enabled,
        queue_limit: queueLimit === '' ? null : Number(queueLimit),
        booking_limit_per_day: bookingLimit === '' ? null : Number(bookingLimit),
        room_assignment_mode: roomMode,
        default_room_id: roomMode === 'fixed' && defaultRoomId ? defaultRoomId : null,
      };
      if (roomMode === 'fixed' && !defaultRoomId) throw new Error('Pick the default room');
      if ((settings as any)?.id) {
        const { error } = await supabase.from('branch_booking_settings').update(payload).eq('id', (settings as any).id);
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
    <Card className="border-stone-200 shadow-[0_1px_2px_rgba(0,0,0,0.02)] overflow-hidden">
      <CardHeader>
        <div className="flex items-center gap-2">
          <Globe className="h-5 w-5 text-slate-700" />
          <CardTitle>Online Booking, Limits &amp; Rooms</CardTitle>
        </div>
        <CardDescription>
          Toggle public online booking and cap how many tokens / appointments a branch accepts per day.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-stretch">
          <div className="md:col-span-5 rounded-md border border-stone-200 bg-[#FCFCFB] p-3 flex flex-col justify-center">
            <Label className="text-xs font-medium text-slate-700 mb-1.5">Branch</Label>
            <Select value={branchId} onValueChange={setBranchId}>
              <SelectTrigger className="bg-white border-stone-200"><SelectValue placeholder="Select branch" /></SelectTrigger>
              <SelectContent>
                {branches.map((b: any) => <SelectItem key={b.id} value={b.id}>{b.branch_name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div className="md:col-span-7 flex items-center justify-between gap-3 rounded-md border border-stone-200 bg-[#FCFCFB] px-3.5 py-3">
            <div>
              <Label className="text-sm font-medium text-slate-800">Allow online booking</Label>
              <p className="text-xs text-muted-foreground">When off, the public booking page returns "unavailable".</p>
            </div>
            <Switch checked={enabled} onCheckedChange={setEnabled} className="shrink-0" />
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <Label>Queue Limit (tokens / day)</Label>
            <Input type="number" min={0} placeholder="No limit" value={queueLimit} onChange={(e) => setQueueLimit(e.target.value)} className="mt-1" />
            <p className="text-xs text-muted-foreground mt-1">Max walk-in queue tokens that can be issued per day.</p>
          </div>
          <div>
            <Label>Booking Limit (appointments / day)</Label>
            <Input type="number" min={0} placeholder="No limit" value={bookingLimit} onChange={(e) => setBookingLimit(e.target.value)} className="mt-1" />
            <p className="text-xs text-muted-foreground mt-1">Max scheduled appointments allowed per day for this branch.</p>
          </div>
        </div>

        <div className="border border-stone-200 bg-[#FCFCFB] rounded-md p-3.5 space-y-3">
          <div>
            <Label>Default room for bookings</Label>
            <p className="text-xs text-muted-foreground">Every booking needs a room. Used when the Room box is left empty.</p>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <Select value={roomMode} onValueChange={(v) => setRoomMode(v as any)}>
              <SelectTrigger className="bg-white border-stone-200"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="auto">Auto-assign first free room</SelectItem>
                <SelectItem value="fixed">Use a fixed room</SelectItem>
                <SelectItem value="ask">Ask every time</SelectItem>
              </SelectContent>
            </Select>
            {roomMode === 'fixed' && (
              <Select value={defaultRoomId} onValueChange={setDefaultRoomId}>
                <SelectTrigger className="bg-white border-stone-200"><SelectValue placeholder="Select room" /></SelectTrigger>
                <SelectContent>
                  {rooms.map((r: any) => <SelectItem key={r.id} value={r.id}>{r.resource_name}</SelectItem>)}
                </SelectContent>
              </Select>
            )}
          </div>
          {roomMode === 'fixed' && (
            <p className="text-xs text-muted-foreground">If this room is busy at the booked time, the first free room is used.</p>
          )}
        </div>
      </CardContent>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-200 bg-[#FEFEFD] px-6 py-3.5">
        <p className="text-xs text-stone-600">Save capacity caps and room assignment rules for this branch.</p>
        <Button onClick={() => save.mutate()} disabled={save.isPending || !branchId} className="bg-slate-900 hover:bg-slate-800 text-white">
          <Save className="h-4 w-4 mr-2" />Save Changes
        </Button>
      </div>
    </Card>
  );
}
