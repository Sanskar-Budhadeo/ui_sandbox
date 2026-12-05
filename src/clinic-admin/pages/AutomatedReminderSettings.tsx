import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { 
  Bell, 
  Plus, 
  Clock,
  Calendar,
  MessageSquare,
  Mail,
  Smartphone,
  Trash2,
  Edit,
  CheckCircle,
  Settings
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useClinic } from '@/hooks/useClinic';
import { useToast } from '@/hooks/use-toast';
import { useClinicAdminHeaderActions } from '../hooks/useClinicAdminHeaderActions';
import { AiGenerateButton } from '@/components/ui/AiGenerateButton';

interface AutomatedReminder {
  id: string;
  reminder_name: string;
  trigger_event: string;
  trigger_hours: number;
  channel: string;
  template_id: string | null;
  is_active: boolean;
  created_at: string;
}

const TRIGGER_EVENTS = [
  { value: 'appointment_created', label: 'Appointment Created', description: 'When a new appointment is booked' },
  { value: 'appointment_upcoming', label: 'Appointment Upcoming', description: 'Before scheduled appointment' },
  { value: 'procedure_completed', label: 'Procedure Completed', description: 'After procedure is finished' },
  { value: 'survey_pending', label: 'Survey Pending', description: 'Request for feedback' },
  { value: 'follow_up_due', label: 'Follow-up Due', description: 'When follow-up visit is due' },
  { value: 'package_expiring', label: 'Package Expiring', description: 'Before package expires' },
  { value: 'birthday', label: 'Birthday', description: 'On patient birthday' },
];

const AutomatedReminderSettings = () => {
  const { clinic } = useClinic();
  const { toast } = useToast();
  const clinicId = clinic?.id || '';

  const [reminders, setReminders] = useState<AutomatedReminder[]>([]);
  const [loading, setLoading] = useState(true);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [newReminder, setNewReminder] = useState({
    reminder_name: '',
    trigger_event: 'appointment_upcoming',
    trigger_hours: 24,
    channel: 'sms',
    is_active: true,
  });

  useEffect(() => {
    if (clinicId) {
      fetchReminders();
    }
  }, [clinicId]);

  const fetchReminders = async () => {
    try {
      const { data, error } = await supabase
        .from('automated_reminders')
        .select('*')
        .eq('clinic_id', clinicId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setReminders(data || []);
    } catch (error) {
      console.error('Error fetching reminders:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async () => {
    if (!newReminder.reminder_name) return;

    try {
      const { error } = await supabase
        .from('automated_reminders')
        .insert({
          clinic_id: clinicId,
          ...newReminder,
        });

      if (error) throw error;

      toast({ title: 'Reminder created', description: 'Automated reminder has been configured.' });
      setNewReminder({
        reminder_name: '',
        trigger_event: 'appointment_upcoming',
        trigger_hours: 24,
        channel: 'sms',
        is_active: true,
      });
      setIsCreateOpen(false);
      fetchReminders();
    } catch (error) {
      toast({ title: 'Error', description: 'Failed to create reminder.', variant: 'destructive' });
    }
  };

  const handleToggle = async (id: string, isActive: boolean) => {
    try {
      const { error } = await supabase
        .from('automated_reminders')
        .update({ is_active: isActive })
        .eq('id', id);

      if (error) throw error;
      fetchReminders();
    } catch (error) {
      toast({ title: 'Error', description: 'Failed to update reminder.', variant: 'destructive' });
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this reminder?')) return;

    try {
      const { error } = await supabase
        .from('automated_reminders')
        .delete()
        .eq('id', id);

      if (error) throw error;
      toast({ title: 'Reminder deleted' });
      fetchReminders();
    } catch (error) {
      toast({ title: 'Error', description: 'Failed to delete reminder.', variant: 'destructive' });
    }
  };

  const getChannelIcon = (channel: string) => {
    switch (channel) {
      case 'email':
        return <Mail className="h-4 w-4" />;
      case 'sms':
        return <MessageSquare className="h-4 w-4" />;
      case 'whatsapp':
        return <Smartphone className="h-4 w-4" />;
      default:
        return <Bell className="h-4 w-4" />;
    }
  };

  const getTriggerLabel = (value: string) => {
    return TRIGGER_EVENTS.find((e) => e.value === value)?.label || value;
  };

  const formatTriggerTiming = (event: string, hours: number) => {
    const isAfter = ['procedure_completed', 'appointment_created'].includes(event);
    if (hours === 0) return 'Immediately';
    if (hours < 0) return `${Math.abs(hours)} hrs before`;
    return `${hours} hrs ${isAfter ? 'after' : 'before'}`;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <p className="text-muted-foreground">
          Configure automatic notifications triggered by events
        </p>
        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              New Reminder
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create Automated Reminder</DialogTitle>
              <DialogDescription>
                Set up a new automated notification trigger
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <AiGenerateButton
                masterType="automated_reminder"
                placeholder="e.g., 24-hour pre-appointment reminder"
                onGenerated={(data) => setNewReminder(prev => ({
                  ...prev,
                  reminder_name: data.reminder_name || prev.reminder_name,
                  trigger_event: data.trigger_event || prev.trigger_event,
                  trigger_hours: data.trigger_hours ?? prev.trigger_hours,
                  channel: data.channel || prev.channel,
                  is_active: data.is_active ?? prev.is_active,
                }))}
              />
              <div className="space-y-2">
                <Label htmlFor="reminder_name">Reminder Name</Label>
                <Input
                  id="reminder_name"
                  placeholder="e.g., 24hr Appointment Reminder"
                  value={newReminder.reminder_name}
                  onChange={(e) =>
                    setNewReminder((prev) => ({ ...prev, reminder_name: e.target.value }))
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="trigger_event">Trigger Event</Label>
                <Select
                  value={newReminder.trigger_event}
                  onValueChange={(v) =>
                    setNewReminder((prev) => ({ ...prev, trigger_event: v }))
                  }
                >
                  <SelectTrigger id="trigger_event">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {TRIGGER_EVENTS.map((event) => (
                      <SelectItem key={event.value} value={event.value}>
                        <div>
                          <p>{event.label}</p>
                          <p className="text-xs text-muted-foreground">{event.description}</p>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="trigger_hours">Timing (hours)</Label>
                <Input
                  id="trigger_hours"
                  type="number"
                  placeholder="24"
                  value={newReminder.trigger_hours}
                  onChange={(e) =>
                    setNewReminder((prev) => ({ ...prev, trigger_hours: parseInt(e.target.value) || 0 }))
                  }
                />
                <p className="text-xs text-muted-foreground">
                  Use negative values for "before" (e.g., -24 = 24 hours before)
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="channel">Channel</Label>
                <Select
                  value={newReminder.channel}
                  onValueChange={(v) =>
                    setNewReminder((prev) => ({ ...prev, channel: v }))
                  }
                >
                  <SelectTrigger id="channel">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="sms">SMS</SelectItem>
                    <SelectItem value="whatsapp">WhatsApp</SelectItem>
                    <SelectItem value="email">Email</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsCreateOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleCreate}>Create Reminder</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total Reminders</p>
                <p className="text-2xl font-bold">{reminders.length}</p>
              </div>
              <Bell className="h-8 w-8 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Active</p>
                <p className="text-2xl font-bold">
                  {reminders.filter((r) => r.is_active).length}
                </p>
              </div>
              <CheckCircle className="h-8 w-8 text-green-500" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Paused</p>
                <p className="text-2xl font-bold">
                  {reminders.filter((r) => !r.is_active).length}
                </p>
              </div>
              <Settings className="h-8 w-8 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Reminders Table */}
      <Card>
        <CardHeader>
          <CardTitle>Configured Reminders</CardTitle>
        </CardHeader>
        <CardContent>
          {reminders.length === 0 ? (
            <div className="text-center py-12">
              <Bell className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-medium">No reminders configured</h3>
              <p className="text-muted-foreground mb-4">
                Set up automated reminders to engage with patients
              </p>
              <Button onClick={() => setIsCreateOpen(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Create Reminder
              </Button>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Reminder</TableHead>
                  <TableHead>Trigger</TableHead>
                  <TableHead>Timing</TableHead>
                  <TableHead>Channel</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {reminders.map((reminder) => (
                  <TableRow key={reminder.id}>
                    <TableCell className="font-medium">{reminder.reminder_name}</TableCell>
                    <TableCell>{getTriggerLabel(reminder.trigger_event)}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                        {formatTriggerTiming(reminder.trigger_event, reminder.trigger_hours)}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        {getChannelIcon(reminder.channel)}
                        <span className="capitalize">{reminder.channel}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Switch
                        checked={reminder.is_active}
                        onCheckedChange={(checked) => handleToggle(reminder.id, checked)}
                      />
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleDelete(reminder.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default AutomatedReminderSettings;
