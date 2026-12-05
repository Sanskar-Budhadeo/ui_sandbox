import React, { useState } from 'react';
import { format } from 'date-fns';
import { Plus, BellRing, Calendar, Clock, User, AlertCircle } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { toast } from 'sonner';
import { createReminder, REMINDER_TASK_LABELS, ReminderTaskType } from '@/lib/staffReminders';
import { TeamMember } from '@/lib/teamChat';

interface CreateReminderDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clinicId: string;
  members: TeamMember[];
  currentUserId: string;
  onCreated?: () => void;
  defaultAssignedTo?: string;
  defaultTitle?: string;
  patientId?: string;
  appointmentId?: string;
}

export function CreateReminderDialog({
  open,
  onOpenChange,
  clinicId,
  members,
  currentUserId,
  onCreated,
  defaultAssignedTo,
  defaultTitle = '',
  patientId,
  appointmentId,
}: CreateReminderDialogProps) {
  const [title, setTitle] = useState(defaultTitle);
  const [taskType, setTaskType] = useState<ReminderTaskType>('custom');
  const [assignedTo, setAssignedTo] = useState<string>(defaultAssignedTo || currentUserId);
  const [remindAt, setRemindAt] = useState<string>(() => {
    // Default to 1 hour from now, rounded to 15 mins
    const d = new Date(Date.now() + 60 * 60_000);
    return format(d, "yyyy-MM-dd'T'HH:mm");
  });
  const [notes, setNotes] = useState('');
  const [notifyWhatsapp, setNotifyWhatsapp] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      toast.error('Please enter a task title');
      return;
    }
    if (!remindAt) {
      toast.error('Please select a reminder date and time');
      return;
    }

    try {
      setSubmitting(true);
      await createReminder({
        clinicId,
        title: title.trim(),
        taskType,
        remindAt: new Date(remindAt),
        assignedTo: assignedTo === 'me' ? currentUserId : assignedTo,
        notes: notes.trim() || null,
        patientId: patientId || null,
        appointmentId: appointmentId || null,
        notifyWhatsapp,
      });

      toast.success('Reminder scheduled successfully');
      setTitle('');
      setNotes('');
      onOpenChange(false);
      onCreated?.();
    } catch (err: any) {
      console.error('[CreateReminderDialog] Error creating reminder:', err);
      toast.error(err.message || 'Failed to schedule reminder');
    } finally {
      setSubmitting(false);
    }
  };

  const setQuickTime = (minutesFromNow: number) => {
    const d = new Date(Date.now() + minutesFromNow * 60_000);
    setRemindAt(format(d, "yyyy-MM-dd'T'HH:mm"));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-semibold">
            <BellRing className="h-4 w-4 text-emerald-600" />
            Schedule Team Task & Reminder
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          {/* Title */}
          <div className="space-y-1.5">
            <Label htmlFor="rem-title" className="text-xs font-medium">
              Task / Action Item <span className="text-destructive">*</span>
            </Label>
            <Input
              id="rem-title"
              placeholder="e.g. Call patient to confirm procedure prep"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              autoFocus
              maxLength={300}
            />
          </div>

          {/* Task Type & Assignee */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Category</Label>
              <Select value={taskType} onValueChange={(v) => setTaskType(v as ReminderTaskType)}>
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(REMINDER_TASK_LABELS).map(([k, label]) => (
                    <SelectItem key={k} value={k} className="text-xs">
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Assign To</Label>
              <Select value={assignedTo} onValueChange={setAssignedTo}>
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={currentUserId} className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    Me (Self)
                  </SelectItem>
                  {members
                    .filter((m) => m.userId !== currentUserId)
                    .map((m) => (
                      <SelectItem key={m.userId} value={m.userId} className="text-xs">
                        {m.fullName} ({m.role})
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Due Date & Time */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="rem-time" className="text-xs font-medium">
                Remind At <span className="text-destructive">*</span>
              </Label>
              <div className="flex gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-5 px-1.5 text-[10px] text-muted-foreground hover:text-foreground"
                  onClick={() => setQuickTime(30)}
                >
                  +30m
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-5 px-1.5 text-[10px] text-muted-foreground hover:text-foreground"
                  onClick={() => setQuickTime(60)}
                >
                  +1h
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-5 px-1.5 text-[10px] text-muted-foreground hover:text-foreground"
                  onClick={() => setQuickTime(240)}
                >
                  +4h
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-5 px-1.5 text-[10px] text-muted-foreground hover:text-foreground"
                  onClick={() => setQuickTime(1440)}
                >
                  Tomorrow
                </Button>
              </div>
            </div>
            <Input
              id="rem-time"
              type="datetime-local"
              value={remindAt}
              onChange={(e) => setRemindAt(e.target.value)}
              className="h-9 text-xs"
            />
          </div>

          {/* Notes */}
          <div className="space-y-1.5">
            <Label htmlFor="rem-notes" className="text-xs font-medium">
              Notes & Clinical Instructions (Optional)
            </Label>
            <Textarea
              id="rem-notes"
              placeholder="Add patient code, specific instructions, or prep details..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              className="text-xs resize-none"
            />
          </div>

          <div className="flex items-center justify-between rounded-md border border-border p-2">
            <Label htmlFor="rem-wa" className="text-xs">Also send on WhatsApp (to the assignee's phone)</Label>
            <Switch id="rem-wa" checked={notifyWhatsapp} onCheckedChange={setNotifyWhatsapp} />
          </div>

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={submitting || !title.trim()}
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              {submitting ? 'Scheduling...' : 'Set Reminder'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
