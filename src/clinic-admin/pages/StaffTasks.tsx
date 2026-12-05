import { useState, useEffect } from 'react';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { useClinicAdminHeaderActions } from '../hooks/useClinicAdminHeaderActions';
import { useBranchFilter } from '../hooks/useBranchFilter';
import { supabase } from '@/integrations/supabase/client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useLookupValues } from '@/hooks/useLookupValues';
import { format, isAfter, startOfWeek, endOfWeek, parseISO } from 'date-fns';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { Plus, CheckCircle, Clock, AlertTriangle, ClipboardList, Filter } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/AuthContext';

const PRIORITY_CONFIG: Record<string, { label: string; color: string }> = {
  low: { label: 'Low', color: 'bg-muted text-muted-foreground' },
  medium: { label: 'Medium', color: 'bg-blue-100 text-blue-700' },
  high: { label: 'High', color: 'bg-amber-100 text-amber-700' },
  urgent: { label: 'Urgent', color: 'bg-red-100 text-red-700' },
};

const STATUS_CONFIG: Record<string, { label: string; color: string }> = {
  pending: { label: 'Pending', color: 'bg-amber-100 text-amber-700' },
  in_progress: { label: 'In Progress', color: 'bg-blue-100 text-blue-700' },
  completed: { label: 'Completed', color: 'bg-emerald-100 text-emerald-700' },
  cancelled: { label: 'Cancelled', color: 'bg-muted text-muted-foreground' },
};

// CATEGORIES now fetched from DB via useLookupValues('task_category')

const StaffTasks = () => {
  const { clinicId, loading } = useClinicAdminAuth();
  const { user } = useAuth();
  const { setActions, clearActions } = useClinicAdminHeaderActions();
  const { selectedBranchId } = useBranchFilter();
  const queryClient = useQueryClient();
  const { data: taskCategories = [] } = useLookupValues('task_category');
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [filterAssignee, setFilterAssignee] = useState<string>('all');
  const [filterPriority, setFilterPriority] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');

  useEffect(() => {
    setActions(
      <Button size="sm" onClick={() => setShowCreateDialog(true)}>
        <Plus className="h-4 w-4 mr-2" /> Assign Task
      </Button>
    );
    return () => clearActions();
  }, []);

  // Fetch staff members with profile fallback and branch_staff support (KAN-125)
  const { data: staffMembers = [] } = useQuery({
    queryKey: ['staff-members-tasks', clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const [staffListRes, branchesRes] = await Promise.all([
        supabase
          .from('staff_members')
          .select('id, user_id, full_name, role, email')
          .eq('clinic_id', clinicId)
          .eq('is_active', true)
          .order('full_name'),
        supabase
          .from('clinic_branches')
          .select('id, doctor_id')
          .eq('clinic_id', clinicId),
      ]);

      const staff = staffListRes.data || [];
      const branchIds = (branchesRes.data || []).map((b: any) => b.id).filter(Boolean);

      const branchStaffRes = branchIds.length > 0
        ? await supabase
            .from('branch_staff')
            .select('id, user_id, full_name, email, staff_role, is_active')
            .or(`clinic_id.eq.${clinicId},branch_id.in.(${branchIds.join(',')})`)
        : await supabase
            .from('branch_staff')
            .select('id, user_id, full_name, email, staff_role, is_active')
            .eq('clinic_id', clinicId);

      const branchStaff = ((branchStaffRes.data || []) as any[]).filter(b => b.is_active !== false);

      const seenUserIds = new Set<string>();
      const results: Array<{ id: string; full_name: string; role: string }> = [];

      staff.forEach(s => {
        if (s.user_id) seenUserIds.add(s.user_id);
        results.push({
          id: s.id,
          full_name: s.full_name || s.email || 'Staff Member',
          role: s.role || 'staff',
        });
      });

      branchStaff.forEach(b => {
        if (b.user_id && seenUserIds.has(b.user_id)) return;
        if (b.user_id) seenUserIds.add(b.user_id);
        results.push({
          id: b.id, // Will be mapped to staff_members on assignment
          full_name: b.full_name || b.email || 'Staff Member',
          role: b.staff_role || 'staff',
        });
      });

      // If still empty, fallback to active doctor_profiles
      if (results.length === 0) {
        const { data: docs } = await supabase
          .from('doctor_profiles')
          .select('id, user_id, profiles(id, full_name, email, role)')
          .eq('clinic_id', clinicId);
        (docs || []).forEach((d: any) => {
          const prof = d.profiles;
          results.push({
            id: d.id,
            full_name: prof?.full_name || prof?.email || 'Attending Doctor',
            role: prof?.role || 'doctor',
          });
        });
      }

      return results;
    },
    enabled: !!clinicId,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });

  // Fetch all tasks
  const { data: allTasks = [] } = useQuery({
    queryKey: ['staff-tasks', clinicId, selectedBranchId],
    queryFn: async () => {
      if (!clinicId) return [];
      let query = supabase
        .from('staff_tasks')
        .select('*')
        .eq('clinic_id', clinicId)
        .order('created_at', { ascending: false });
      if (selectedBranchId) query = query.eq('branch_id', selectedBranchId);
      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    },
    enabled: !!clinicId,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });

  // Create task mutation with safe foreign key resolution (KAN-125)
  const createTask = useMutation({
    mutationFn: async (payload: { title: string; description?: string; assigned_to: string; priority: string; due_date?: string; category?: string }) => {
      if (!clinicId || !user?.id) throw new Error('Missing context');

      let targetAssignedTo = payload.assigned_to;
      // Verify if assigned_to is an existing staff_members.id
      const { data: sm } = await supabase
        .from('staff_members')
        .select('id')
        .eq('id', targetAssignedTo)
        .maybeSingle();

      if (!sm) {
        // Find staff_members by user_id
        const { data: smByUid } = await supabase
          .from('staff_members')
          .select('id')
          .eq('clinic_id', clinicId)
          .eq('user_id', targetAssignedTo)
          .maybeSingle();

        if (smByUid) {
          targetAssignedTo = smByUid.id;
        } else {
          // Look up in branch_staff or profiles and create linked staff_members record
          const { data: bs } = await supabase
            .from('branch_staff')
            .select('*')
            .or(`id.eq.${targetAssignedTo},user_id.eq.${targetAssignedTo}`)
            .maybeSingle();

          const { data: newSm, error: smErr } = await supabase
            .from('staff_members')
            .insert({
              clinic_id: clinicId,
              user_id: bs?.user_id || targetAssignedTo,
              full_name: bs?.full_name || 'Staff Member',
              email: bs?.email || null,
              role: bs?.staff_role || 'staff',
            })
            .select('id')
            .single();

          if (!smErr && newSm?.id) {
            targetAssignedTo = newSm.id;
          }
        }
      }

      const { data: created, error } = await supabase.from('staff_tasks').insert({
        clinic_id: clinicId,
        assigned_by: user.id,
        ...payload,
        assigned_to: targetAssignedTo,
      }).select('id').single();
      if (error) throw error;
      // WhatsApp alert to assignee; never blocks or undoes the task.
      if (created?.id) supabase.functions.invoke('notify-task-assigned', { body: { task_id: created.id } }).catch(() => {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['staff-tasks'] });
      toast.success('Task assigned');
      setShowCreateDialog(false);
    },
    onError: (e: any) => toast.error(e.message),
  });

  // Update task status
  const updateTaskStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const updates: any = { status };
      if (status === 'completed') updates.completed_at = new Date().toISOString();
      const { error } = await supabase.from('staff_tasks').update(updates).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['staff-tasks'] });
      toast.success('Task updated');
    },
    onError: (e: any) => toast.error(e.message),
  });

  const getStaffName = (id: string) => staffMembers.find(s => s.id === id)?.full_name || 'Unknown';

  const activeTasks = allTasks.filter((t: any) => t.status !== 'completed' && t.status !== 'cancelled');
  const completedTasks = allTasks.filter((t: any) => t.status === 'completed');
  const now = new Date();
  const overdueTasks = activeTasks.filter((t: any) => t.due_date && isAfter(now, parseISO(t.due_date)));
  const weekStart = startOfWeek(now);
  const weekEnd = endOfWeek(now);
  const completedThisWeek = completedTasks.filter((t: any) => t.completed_at && new Date(t.completed_at) >= weekStart && new Date(t.completed_at) <= weekEnd);

  // Apply filters to active tasks
  const filteredActive = activeTasks.filter((t: any) => {
    if (filterAssignee !== 'all' && t.assigned_to !== filterAssignee) return false;
    if (filterPriority !== 'all' && t.priority !== filterPriority) return false;
    if (filterStatus !== 'all' && t.status !== filterStatus) return false;
    return true;
  });

  // Staff-wise completion stats
  const staffStats = staffMembers.map(s => {
    const tasks = allTasks.filter((t: any) => t.assigned_to === s.id);
    return {
      ...s,
      total: tasks.length,
      completed: tasks.filter((t: any) => t.status === 'completed').length,
      active: tasks.filter((t: any) => t.status !== 'completed' && t.status !== 'cancelled').length,
      overdue: tasks.filter((t: any) => t.status !== 'completed' && t.status !== 'cancelled' && t.due_date && isAfter(now, parseISO(t.due_date))).length,
    };
  });

  if (loading) return <div className="flex items-center justify-center py-12"><p className="text-muted-foreground">Loading...</p></div>;

  return (
    <div className="space-y-6">
      <Tabs defaultValue="active" className="w-full">
        <TabsList>
          <TabsTrigger value="active">Active Tasks</TabsTrigger>
          <TabsTrigger value="completed">Completed</TabsTrigger>
          <TabsTrigger value="overview">Overview</TabsTrigger>
        </TabsList>

        {/* Active Tasks */}
        <TabsContent value="active" className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <Select value={filterAssignee} onValueChange={setFilterAssignee}>
              <SelectTrigger className="w-[180px]"><SelectValue placeholder="Assignee" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Staff</SelectItem>
                {staffMembers.map(s => <SelectItem key={s.id} value={s.id}>{s.full_name}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={filterPriority} onValueChange={setFilterPriority}>
              <SelectTrigger className="w-[140px]"><SelectValue placeholder="Priority" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Priorities</SelectItem>
                {Object.entries(PRIORITY_CONFIG).map(([k, v]) => <SelectItem key={k} value={k}>{v.label}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger className="w-[160px]"><SelectValue placeholder="Status" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="in_progress">In Progress</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Task</TableHead>
                    <TableHead>Assigned To</TableHead>
                    <TableHead>Priority</TableHead>
                    <TableHead>Due Date</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredActive.map((task: any) => {
                    const isOverdue = task.due_date && isAfter(now, parseISO(task.due_date));
                    return (
                      <TableRow key={task.id}>
                        <TableCell>
                          <div>
                            <p className="font-medium">{task.title}</p>
                            {task.description && <p className="text-xs text-muted-foreground line-clamp-1">{task.description}</p>}
                          </div>
                        </TableCell>
                        <TableCell className="text-sm">{getStaffName(task.assigned_to)}</TableCell>
                        <TableCell>
                          <Badge className={cn('text-xs', PRIORITY_CONFIG[task.priority]?.color)}>{PRIORITY_CONFIG[task.priority]?.label}</Badge>
                        </TableCell>
                        <TableCell>
                          {task.due_date ? (
                            <span className={cn('text-sm', isOverdue && 'text-red-600 font-medium')}>
                              {format(parseISO(task.due_date), 'dd MMM')}
                              {isOverdue && <AlertTriangle className="h-3 w-3 inline ml-1" />}
                            </span>
                          ) : '—'}
                        </TableCell>
                        <TableCell>{task.category ? <Badge variant="outline" className="text-xs capitalize">{task.category}</Badge> : '—'}</TableCell>
                        <TableCell><Badge className={cn('text-xs', STATUS_CONFIG[task.status]?.color)}>{STATUS_CONFIG[task.status]?.label}</Badge></TableCell>
                        <TableCell>
                          <div className="flex gap-1">
                            {task.status === 'pending' && (
                              <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => updateTaskStatus.mutate({ id: task.id, status: 'in_progress' })}>Start</Button>
                            )}
                            {(task.status === 'pending' || task.status === 'in_progress') && (
                              <Button size="sm" variant="ghost" className="h-7 text-xs text-emerald-600" onClick={() => updateTaskStatus.mutate({ id: task.id, status: 'completed' })}>
                                <CheckCircle className="h-3 w-3 mr-1" /> Complete
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                  {filteredActive.length === 0 && (
                    <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">No active tasks</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Completed Tasks */}
        <TabsContent value="completed" className="space-y-4">
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Task</TableHead>
                    <TableHead>Assigned To</TableHead>
                    <TableHead>Priority</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Completed At</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {completedTasks.slice(0, 50).map((task: any) => (
                    <TableRow key={task.id}>
                      <TableCell className="font-medium">{task.title}</TableCell>
                      <TableCell className="text-sm">{getStaffName(task.assigned_to)}</TableCell>
                      <TableCell><Badge className={cn('text-xs', PRIORITY_CONFIG[task.priority]?.color)}>{PRIORITY_CONFIG[task.priority]?.label}</Badge></TableCell>
                      <TableCell>{task.category ? <Badge variant="outline" className="text-xs capitalize">{task.category}</Badge> : '—'}</TableCell>
                      <TableCell className="text-sm">{task.completed_at ? format(new Date(task.completed_at), 'dd MMM yyyy HH:mm') : '—'}</TableCell>
                    </TableRow>
                  ))}
                  {completedTasks.length === 0 && (
                    <TableRow><TableCell colSpan={5} className="text-center py-8 text-muted-foreground">No completed tasks</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Overview */}
        <TabsContent value="overview" className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">Active Tasks</CardTitle></CardHeader>
              <CardContent><p className="text-2xl font-bold">{activeTasks.length}</p></CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                Overdue <AlertTriangle className="h-4 w-4 text-red-500" />
              </CardTitle></CardHeader>
              <CardContent><p className="text-2xl font-bold text-red-600">{overdueTasks.length}</p></CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">Completed This Week</CardTitle></CardHeader>
              <CardContent><p className="text-2xl font-bold text-emerald-600">{completedThisWeek.length}</p></CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader><CardTitle className="text-base">Staff-wise Summary</CardTitle></CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Staff Member</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead className="text-center">Active</TableHead>
                    <TableHead className="text-center">Overdue</TableHead>
                    <TableHead className="text-center">Completed</TableHead>
                    <TableHead className="text-center">Total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {staffStats.filter(s => s.total > 0).map(s => (
                    <TableRow key={s.id}>
                      <TableCell className="font-medium">{s.full_name}</TableCell>
                      <TableCell><Badge variant="outline" className="text-xs">{s.role}</Badge></TableCell>
                      <TableCell className="text-center">{s.active}</TableCell>
                      <TableCell className="text-center">{s.overdue > 0 ? <span className="text-red-600 font-medium">{s.overdue}</span> : '0'}</TableCell>
                      <TableCell className="text-center text-emerald-600">{s.completed}</TableCell>
                      <TableCell className="text-center">{s.total}</TableCell>
                    </TableRow>
                  ))}
                  {staffStats.filter(s => s.total > 0).length === 0 && (
                    <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">No tasks assigned yet</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Create Task Dialog */}
      <CreateTaskDialog
        open={showCreateDialog}
        onOpenChange={setShowCreateDialog}
        staffMembers={staffMembers}
        onSubmit={(data) => createTask.mutate(data)}
        isPending={createTask.isPending}
      />
    </div>
  );
};

const CreateTaskDialog = ({ open, onOpenChange, staffMembers, onSubmit, isPending }: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  staffMembers: any[];
  onSubmit: (data: any) => void;
  isPending: boolean;
}) => {
  const { data: taskCategories = [] } = useLookupValues('task_category');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [assignedTo, setAssignedTo] = useState('');
  const [priority, setPriority] = useState('medium');
  const [dueDate, setDueDate] = useState('');
  const [category, setCategory] = useState('');

  const handleSubmit = () => {
    if (!title.trim() || !assignedTo) { toast.error('Title and assignee are required'); return; }
    onSubmit({
      title: title.trim(),
      description: description.trim() || undefined,
      assigned_to: assignedTo,
      priority,
      due_date: dueDate || undefined,
      category: category || undefined,
    });
    setTitle(''); setDescription(''); setAssignedTo(''); setPriority('medium'); setDueDate(''); setCategory('');
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader><DialogTitle>Assign New Task</DialogTitle></DialogHeader>
        <div className="space-y-4">
          <div><Label>Title *</Label><Input value={title} onChange={e => setTitle(e.target.value)} placeholder="Task title..." /></div>
          <div><Label>Description</Label><Textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="Task details..." rows={3} /></div>
          <div><Label>Assign To *</Label>
            <Select value={assignedTo} onValueChange={setAssignedTo}>
              <SelectTrigger><SelectValue placeholder="Select staff member" /></SelectTrigger>
              <SelectContent>{staffMembers.map(s => <SelectItem key={s.id} value={s.id}>{s.full_name} ({s.role})</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div><Label>Priority</Label>
              <Select value={priority} onValueChange={setPriority}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{Object.entries(PRIORITY_CONFIG).map(([k, v]) => <SelectItem key={k} value={k}>{v.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div><Label>Due Date</Label><Input type="date" value={dueDate} onChange={e => setDueDate(e.target.value)} /></div>
          </div>
          <div><Label>Category</Label>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger><SelectValue placeholder="Optional" /></SelectTrigger>
              <SelectContent>{taskCategories.map(c => <SelectItem key={c.value_code} value={c.value_code} className="capitalize">{c.value_label}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <Button onClick={handleSubmit} disabled={isPending} className="w-full">{isPending ? 'Assigning...' : 'Assign Task'}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default StaffTasks;
