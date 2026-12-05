import { useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { format, isAfter, parseISO } from 'date-fns';
import { supabase } from '@/integrations/supabase/client';
import { useStaffAuth } from '../hooks/useStaffAuth';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { toast } from 'sonner';
import { ListChecks, Plus, AlertTriangle, CheckCircle2, Clock } from 'lucide-react';

interface TaskRow {
  id: string;
  title: string;
  description: string | null;
  assigned_to: string;
  assigned_by: string;
  priority: string;
  status: string;
  category: string | null;
  due_date: string | null;
  created_at: string;
}

const PRIORITIES = ['low', 'medium', 'high', 'urgent'];

const priorityTone: Record<string, string> = {
  low: 'bg-muted text-muted-foreground',
  medium: 'bg-secondary text-foreground',
  high: 'bg-scoring-average/15 text-scoring-average',
  urgent: 'bg-destructive/10 text-destructive',
};

const statusLabel: Record<string, string> = {
  pending: 'Not started',
  in_progress: 'Working on it',
  completed: 'Done',
  cancelled: 'Cancelled',
};

/**
 * Team task board for the staff portal — the same `staff_tasks` list the clinic
 * admin assigns from, but written for the person doing the work.
 */
const StaffTaskBoardPage = () => {
  const { user, staffProfile } = useStaffAuth();
  const queryClient = useQueryClient();
  const clinicId = staffProfile?.clinic_id ?? null;

  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [assignee, setAssignee] = useState('');
  const [priority, setPriority] = useState('medium');
  const [dueDate, setDueDate] = useState('');

  const { data: members = [] } = useQuery({
    queryKey: ['staff-taskboard-members', clinicId],
    queryFn: async () => {
      if (!clinicId) return [] as Array<{ id: string; full_name: string; role: string; user_id: string | null }>;
      // Everyone active in the clinic (doctors' staff, therapists, reception…), readable by staff too.
      const { data, error } = await (supabase as any).rpc('get_task_board_members', { _clinic_id: clinicId });
      if (error) throw error;
      return (data || []) as Array<{ id: string; full_name: string; role: string; user_id: string | null }>;
    },
    enabled: !!clinicId,
  });

  const myMemberId = useMemo(
    () => members.find((m) => m.user_id && m.user_id === user?.id)?.id ?? null,
    [members, user?.id]
  );

  const { data: tasks = [], isLoading } = useQuery({
    queryKey: ['staff-taskboard', clinicId],
    queryFn: async () => {
      if (!clinicId) return [] as TaskRow[];
      const { data, error } = await supabase
        .from('staff_tasks')
        .select(
          'id, title, description, assigned_to, assigned_by, priority, status, category, due_date, created_at'
        )
        .eq('clinic_id', clinicId)
        .order('created_at', { ascending: false })
        .limit(200);
      if (error) throw error;
      return (data || []) as TaskRow[];
    },
    enabled: !!clinicId,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });

  const createTask = useMutation({
    mutationFn: async () => {
      if (!clinicId || !user?.id) throw new Error('You are not linked to a clinic yet.');
      if (!assignee) throw new Error('Pick who this task is for.');
      const { data: created, error } = await supabase.from('staff_tasks').insert({
        clinic_id: clinicId,
        branch_id: staffProfile?.branch_id ?? null,
        assigned_by: user.id,
        assigned_to: assignee,
        title: title.trim(),
        description: description.trim() || null,
        priority,
        due_date: dueDate || null,
      }).select('id').single();
      if (error) throw error;
      // WhatsApp alert to assignee; never blocks or undoes the task.
      if (created?.id) supabase.functions.invoke('notify-task-assigned', { body: { task_id: created.id } }).catch(() => {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['staff-taskboard'] });
      toast.success('Task added');
      setOpen(false);
      setTitle('');
      setDescription('');
      setAssignee('');
      setPriority('medium');
      setDueDate('');
    },
    onError: (e: any) => toast.error(e.message),
  });

  const setStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const { error } = await supabase
        .from('staff_tasks')
        .update({
          status,
          completed_at: status === 'completed' ? new Date().toISOString() : null,
        })
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['staff-taskboard'] });
      toast.success('Task updated');
    },
    onError: (e: any) => toast.error(e.message),
  });

  const nameOf = (id: string) => members.find((m) => m.id === id)?.full_name || 'Unassigned';

  const openTasks = tasks.filter((t) => t.status !== 'completed' && t.status !== 'cancelled');
  const mine = openTasks.filter((t) => myMemberId && t.assigned_to === myMemberId);
  const done = tasks.filter((t) => t.status === 'completed');
  const now = new Date();

  const renderList = (list: TaskRow[], emptyText: string) => {
    if (isLoading) {
      return (
        <div className="space-y-2">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      );
    }
    if (list.length === 0) {
      return <p className="text-sm text-muted-foreground">{emptyText}</p>;
    }
    return (
      <ul className="space-y-2">
        {list.map((task) => {
          const overdue =
            task.due_date && task.status !== 'completed' && isAfter(now, parseISO(task.due_date));
          return (
            <li key={task.id} className="rounded-lg border border-border p-3 space-y-2">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-1">
                  <p className="text-sm font-medium">{task.title}</p>
                  {task.description && (
                    <p className="text-xs text-muted-foreground whitespace-pre-wrap">
                      {task.description}
                    </p>
                  )}
                  <p className="text-xs text-muted-foreground">
                    For {nameOf(task.assigned_to)}
                    {task.due_date ? ` · due ${format(parseISO(task.due_date), 'dd MMM')}` : ''}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge className={priorityTone[task.priority] ?? priorityTone.medium}>
                    {task.priority}
                  </Badge>
                  {overdue && (
                    <Badge variant="destructive" className="gap-1 text-[11px]">
                      <AlertTriangle className="h-3 w-3" /> Overdue
                    </Badge>
                  )}
                  <Badge variant="outline" className="text-[11px]">
                    {statusLabel[task.status] ?? task.status}
                  </Badge>
                </div>
              </div>
              {task.status !== 'completed' && (
                <div className="flex flex-wrap gap-2">
                  {task.status !== 'in_progress' && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setStatus.mutate({ id: task.id, status: 'in_progress' })}
                    >
                      <Clock className="h-3.5 w-3.5 mr-1" /> Start
                    </Button>
                  )}
                  <Button
                    size="sm"
                    onClick={() => setStatus.mutate({ id: task.id, status: 'completed' })}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 mr-1" /> Mark done
                  </Button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    );
  };

  return (
    <div className="space-y-6 w-full">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="sr-only">
            <ListChecks className="h-5 w-5 text-primary" />
            Task board
          </h1>
          <p className="text-sm text-muted-foreground">
            Everything assigned across the team, and what is waiting on you.
          </p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button size="sm">
              <Plus className="h-4 w-4 mr-1" /> Add task
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add a task</DialogTitle>
            </DialogHeader>
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="task-title">What needs doing</Label>
                <Input
                  id="task-title"
                  className="h-10"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="task-desc">Details (optional)</Label>
                <Textarea
                  id="task-desc"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Who is it for</Label>
                <Select value={assignee} onValueChange={setAssignee}>
                  <SelectTrigger className="h-10">
                    <SelectValue placeholder="Pick a team member" />
                  </SelectTrigger>
                  <SelectContent>
                    {members.map((m) => (
                      <SelectItem key={m.id} value={m.id}>
                        {m.full_name} · {m.role}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Priority</Label>
                  <Select value={priority} onValueChange={setPriority}>
                    <SelectTrigger className="h-10">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PRIORITIES.map((p) => (
                        <SelectItem key={p} value={p}>
                          {p}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="task-due">Due date</Label>
                  <Input
                    id="task-due"
                    type="date"
                    className="h-10"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                  />
                </div>
              </div>
              <Button
                className="w-full"
                disabled={!title.trim() || createTask.isPending}
                onClick={() => createTask.mutate()}
              >
                {createTask.isPending ? 'Saving…' : 'Add task'}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Tasks</CardTitle>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="mine">
            <TabsList>
              <TabsTrigger value="mine">On me ({mine.length})</TabsTrigger>
              <TabsTrigger value="team">Team ({openTasks.length})</TabsTrigger>
              <TabsTrigger value="done">Done ({done.length})</TabsTrigger>
            </TabsList>
            <TabsContent value="mine" className="pt-4">
              {renderList(
                mine,
                myMemberId
                  ? 'Nothing assigned to you right now.'
                  : 'Your staff record is not linked yet, so we cannot tell which tasks are yours.'
              )}
            </TabsContent>
            <TabsContent value="team" className="pt-4">
              {renderList(openTasks, 'No open tasks for the team.')}
            </TabsContent>
            <TabsContent value="done" className="pt-4">
              {renderList(done, 'No completed tasks yet.')}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
};

export default StaffTaskBoardPage;
