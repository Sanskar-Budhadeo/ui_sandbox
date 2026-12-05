import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { supabase } from '@/integrations/supabase/client';
import { useStaffAuth } from '../hooks/useStaffAuth';
import { getRoleLabel } from '../utils/permissions';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { toast } from 'sonner';
import { CheckCircle2, ClipboardSignature, Sunrise, Sunset, Moon } from 'lucide-react';

interface HandoverRow {
  id: string;
  shift_date: string;
  shift: string;
  from_name: string | null;
  from_role: string | null;
  notes: string;
  pending_items: string | null;
  escalations: string | null;
  acknowledged_at: string | null;
  created_at: string;
}

const SHIFTS = [
  { value: 'morning', label: 'Morning shift', icon: Sunrise },
  { value: 'evening', label: 'Evening shift', icon: Sunset },
  { value: 'night', label: 'Night shift', icon: Moon },
];

const shiftMeta = (shift: string) => SHIFTS.find((s) => s.value === shift) ?? SHIFTS[0];

/**
 * Shift handover notes — what the person going home wants the next shift to know.
 * Written in plain language: notes, what is still pending, what needs escalating.
 */
const ShiftHandover = () => {
  const { user, staffProfile } = useStaffAuth();
  const queryClient = useQueryClient();
  const clinicId = staffProfile?.clinic_id ?? null;

  const [shiftDate, setShiftDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [shift, setShift] = useState('morning');
  const [notes, setNotes] = useState('');
  const [pending, setPending] = useState('');
  const [escalations, setEscalations] = useState('');

  const { data: handovers = [], isLoading } = useQuery({
    queryKey: ['staff-shift-handovers', clinicId],
    queryFn: async () => {
      if (!clinicId) return [] as HandoverRow[];
      const { data, error } = await supabase
        .from('shift_handovers')
        .select(
          'id, shift_date, shift, from_name, from_role, notes, pending_items, escalations, acknowledged_at, created_at'
        )
        .eq('clinic_id', clinicId)
        .order('created_at', { ascending: false })
        .limit(30);
      if (error) throw error;
      return (data || []) as HandoverRow[];
    },
    enabled: !!clinicId,
    refetchOnWindowFocus: true,
  });

  const saveHandover = useMutation({
    mutationFn: async () => {
      if (!clinicId || !user?.id) throw new Error('You are not linked to a clinic yet.');
      const { error } = await supabase.from('shift_handovers').insert({
        clinic_id: clinicId,
        branch_id: staffProfile?.branch_id ?? null,
        shift_date: shiftDate,
        shift,
        from_user_id: user.id,
        from_name: staffProfile?.full_name ?? null,
        from_role: staffProfile?.staff_role ?? null,
        notes: notes.trim(),
        pending_items: pending.trim() || null,
        escalations: escalations.trim() || null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['staff-shift-handovers'] });
      toast.success('Handover saved for the next shift');
      setNotes('');
      setPending('');
      setEscalations('');
    },
    onError: (e: any) => toast.error(e.message),
  });

  const acknowledge = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('shift_handovers')
        .update({ acknowledged_at: new Date().toISOString(), acknowledged_by: user?.id ?? null })
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['staff-shift-handovers'] });
      toast.success('Handover acknowledged');
    },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <div className="space-y-6 w-full">
      <div>
        <h1 className="sr-only">
          <ClipboardSignature className="h-5 w-5 text-primary" />
          Shift handover
        </h1>
        <p className="text-sm text-muted-foreground">
          Leave a note for the next shift, and tick off the notes left for you.
        </p>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Hand over your shift</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="handover-date">Date</Label>
              <Input
                id="handover-date"
                type="date"
                className="h-10"
                value={shiftDate}
                onChange={(e) => setShiftDate(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Shift</Label>
              <Select value={shift} onValueChange={setShift}>
                <SelectTrigger className="h-10">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SHIFTS.map((s) => (
                    <SelectItem key={s.value} value={s.value}>
                      {s.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="handover-notes">What the next shift should know</Label>
            <Textarea
              id="handover-notes"
              rows={4}
              placeholder="Patients to watch, machines acting up, anything unusual…"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="handover-pending">Still pending</Label>
              <Textarea
                id="handover-pending"
                rows={3}
                placeholder="Reports to collect, payments to settle…"
                value={pending}
                onChange={(e) => setPending(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="handover-escalations">Needs escalation</Label>
              <Textarea
                id="handover-escalations"
                rows={3}
                placeholder="Complaints or issues the manager must see"
                value={escalations}
                onChange={(e) => setEscalations(e.target.value)}
              />
            </div>
          </div>

          <Button
            className="w-full sm:w-auto"
            disabled={!notes.trim() || saveHandover.isPending}
            onClick={() => saveHandover.mutate()}
          >
            {saveHandover.isPending ? 'Saving…' : 'Save handover'}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Recent handovers</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {isLoading ? (
            <>
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-20 w-full" />
            </>
          ) : handovers.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No handovers logged yet. The first one you save will show up here.
            </p>
          ) : (
            handovers.map((h) => {
              const meta = shiftMeta(h.shift);
              const Icon = meta.icon;
              return (
                <div key={h.id} className="rounded-lg border border-border p-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-medium">
                      <Icon className="h-4 w-4 text-primary" />
                      {meta.label} · {format(new Date(h.shift_date), 'dd MMM yyyy')}
                    </div>
                    {h.acknowledged_at ? (
                      <Badge variant="outline" className="text-[11px] gap-1">
                        <CheckCircle2 className="h-3 w-3 text-scoring-excellent" />
                        Acknowledged
                      </Badge>
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={acknowledge.isPending}
                        onClick={() => acknowledge.mutate(h.id)}
                      >
                        Acknowledge
                      </Button>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    From {h.from_name || 'Staff member'}
                    {h.from_role ? ` · ${getRoleLabel(h.from_role as any)}` : ''}
                  </p>
                  <p className="text-sm whitespace-pre-wrap">{h.notes}</p>
                  {h.pending_items && (
                    <p className="text-sm">
                      <span className="font-medium">Still pending: </span>
                      {h.pending_items}
                    </p>
                  )}
                  {h.escalations && (
                    <p className="text-sm text-destructive">
                      <span className="font-medium">Needs escalation: </span>
                      {h.escalations}
                    </p>
                  )}
                </div>
              );
            })
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default ShiftHandover;
