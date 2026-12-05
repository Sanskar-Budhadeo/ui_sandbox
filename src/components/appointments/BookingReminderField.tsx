import { useEffect, useState } from 'react';
import { BellRing } from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { BookingReminderDraft, REMINDER_TASK_LABELS, ReminderTaskType, fetchTeamMembers } from '@/lib/staffReminders';

interface Props { clinicId?: string | null; value: BookingReminderDraft; onChange: (v: BookingReminderDraft) => void; }

/** Optional "remind me / a teammate" block shown in booking forms. */
export function BookingReminderField({ clinicId, value, onChange }: Props) {
  const [members, setMembers] = useState<Array<{ user_id: string; full_name: string }>>([]);
  useEffect(() => {
    if (!clinicId || !value.enabled) return;
    fetchTeamMembers(clinicId).then(setMembers).catch(() => setMembers([]));
  }, [clinicId, value.enabled]);
  const set = (p: Partial<BookingReminderDraft>) => onChange({ ...value, ...p });

  return (
    <div className="rounded-lg border border-border bg-muted/30 p-3 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <Label className="flex items-center gap-2 text-sm"><BellRing className="h-4 w-4 text-primary" />Set staff reminder</Label>
        <Switch checked={value.enabled} onCheckedChange={(enabled) => set({ enabled })} />
      </div>
      {value.enabled && (
        <div className="grid gap-2 sm:grid-cols-2">
          <Select value={value.taskType} onValueChange={(v) => set({ taskType: v as ReminderTaskType })}>
            <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
            <SelectContent>{Object.entries(REMINDER_TASK_LABELS).map(([k, l]) => <SelectItem key={k} value={k}>{l}</SelectItem>)}</SelectContent>
          </Select>
          <Select value={value.timing} onValueChange={(v) => set({ timing: v as BookingReminderDraft['timing'] })}>
            <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="1d_before">1 day before visit</SelectItem>
              <SelectItem value="2h_before">2 hours before visit</SelectItem>
              <SelectItem value="30m_before">30 minutes before visit</SelectItem>
              <SelectItem value="custom">Pick date & time</SelectItem>
            </SelectContent>
          </Select>
          {value.timing === 'custom' && (
            <Input type="datetime-local" className="h-9" value={value.customAt} onChange={(e) => set({ customAt: e.target.value })} />
          )}
          <Select value={value.assignedTo || 'me'} onValueChange={(v) => set({ assignedTo: v === 'me' ? '' : v })}>
            <SelectTrigger className="h-9"><SelectValue placeholder="Remind" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="me">Remind me</SelectItem>
              {members.map((m) => <SelectItem key={m.user_id} value={m.user_id}>{m.full_name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Input className="h-9 sm:col-span-2" placeholder="Note (optional)" value={value.note} onChange={(e) => set({ note: e.target.value })} />
        </div>
      )}
    </div>
  );
}
