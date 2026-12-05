import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { useClinicAdminHeaderActions } from '../hooks/useClinicAdminHeaderActions';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';
import { format, differenceInDays } from 'date-fns';
import { Plus, CalendarDays, CheckCircle, XCircle, Clock, Loader2, Search, BarChart3 } from 'lucide-react';
import { STAFF_ROLE_LABELS, StaffRole } from '@/config/roleConfig';
import { useAuth } from '@/contexts/AuthContext';
import { useLookupValues } from '@/hooks/useLookupValues';

const STATUS_COLORS: Record<string, 'default' | 'secondary' | 'outline' | 'destructive'> = {
  pending: 'outline',
  approved: 'default',

// Hook must be called inside component - see LeaveManagementInner
  rejected: 'destructive',
  cancelled: 'secondary',
};

export default function LeaveManagement() {
  const { clinicId } = useClinicAdminAuth();
  const { user } = useAuth();
  const { setActions, clearActions } = useClinicAdminHeaderActions();
  const [activeTab, setActiveTab] = useState('requests');
  const [showRequestDialog, setShowRequestDialog] = useState(false);
  const [showBalanceDialog, setShowBalanceDialog] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const queryClient = useQueryClient();
  const { data: leaveTypes = [] } = useLookupValues('leave_type');

  useEffect(() => {
    setActions(
      <div className="flex gap-2">
        <Button variant="outline" onClick={() => setShowBalanceDialog(true)}>
          <BarChart3 className="h-4 w-4 mr-2" />
          Set Leave Balance
        </Button>
        <Button onClick={() => setShowRequestDialog(true)}>
          <Plus className="h-4 w-4 mr-2" />
          New Leave Request
        </Button>
      </div>
    );
    return () => clearActions();
  }, [setActions, clearActions]);

  // Fetch staff members for dropdowns
  const { data: staffMembers } = useQuery({
    queryKey: ['hr-staff-members', clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase
        .from('staff_members')
        .select('*')
        .eq('clinic_id', clinicId)
        .eq('is_active', true)
        .order('full_name');
      if (error) throw error;
      return data || [];
    },
    enabled: !!clinicId,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });

  // Fetch leave requests
  const { data: leaveRequests, isLoading: requestsLoading } = useQuery({
    queryKey: ['staff-leave-requests', clinicId, statusFilter],
    queryFn: async () => {
      if (!clinicId) return [];
      let query = supabase
        .from('staff_leave_requests')
        .select('*, staff_members(full_name, role, employee_code)')
        .eq('clinic_id', clinicId)
        .order('created_at', { ascending: false });
      if (statusFilter !== 'all') {
        query = query.eq('status', statusFilter);
      }
      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    },
    enabled: !!clinicId,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });

  // Fetch leave balances
  const { data: leaveBalances, isLoading: balancesLoading } = useQuery({
    queryKey: ['staff-leave-balances', clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase
        .from('staff_leave_balances')
        .select('*, staff_members(full_name, role)')
        .eq('clinic_id', clinicId)
        .eq('year', new Date().getFullYear())
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!clinicId,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });

  // Approve/Reject mutations
  const updateStatusMutation = useMutation({
    mutationFn: async ({ id, status, rejection_reason }: { id: string; status: string; rejection_reason?: string }) => {
      const updateData: Record<string, any> = {
        status,
        approved_by: user?.id,
        approved_at: new Date().toISOString(),
      };
      if (rejection_reason) updateData.rejection_reason = rejection_reason;

      const { error } = await supabase
        .from('staff_leave_requests')
        .update(updateData as any)
        .eq('id', id);
      if (error) throw error;

      // If approved, update the leave balance
      if (status === 'approved') {
        const request = leaveRequests?.find(r => r.id === id);
        if (request) {
          const { error: balanceError } = await supabase
            .from('staff_leave_balances')
            .update({ used: (leaveBalances?.find(b => b.staff_member_id === request.staff_member_id && b.leave_type === request.leave_type)?.used || 0) + Number(request.total_days) })
            .eq('staff_member_id', request.staff_member_id)
            .eq('leave_type', request.leave_type)
            .eq('year', new Date().getFullYear());
          if (balanceError) console.error('Balance update error:', balanceError);
        }
      }
    },
    onSuccess: (_, vars) => {
      toast.success(`Leave request ${vars.status}`);
      queryClient.invalidateQueries({ queryKey: ['staff-leave-requests'] });
      queryClient.invalidateQueries({ queryKey: ['staff-leave-balances'] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const filteredRequests = leaveRequests?.filter(r =>
    r.staff_members?.full_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    r.leave_type?.toLowerCase().includes(searchQuery.toLowerCase())
  ) || [];

  // Summary stats
  const pendingCount = leaveRequests?.filter(r => r.status === 'pending').length || 0;
  const approvedCount = leaveRequests?.filter(r => r.status === 'approved').length || 0;
  const totalLeaveDays = leaveRequests?.filter(r => r.status === 'approved').reduce((s, r) => s + Number(r.total_days), 0) || 0;

  return (
    <div className="space-y-6">
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full h-auto grid-cols-2 sm:grid-cols-3 lg:grid-cols-3">
          <TabsTrigger value="requests" className="flex items-center gap-2">
            <CalendarDays className="h-4 w-4" />
            Leave Requests
          </TabsTrigger>
          <TabsTrigger value="balances" className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4" />
            Leave Balances
          </TabsTrigger>
          <TabsTrigger value="summary" className="flex items-center gap-2">
            <Clock className="h-4 w-4" />
            Summary
          </TabsTrigger>
        </TabsList>

        {/* Leave Requests Tab */}
        <TabsContent value="requests" className="mt-4 space-y-4">
          <div className="flex items-center gap-4">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search requests..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[150px]">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="approved">Approved</SelectItem>
                <SelectItem value="rejected">Rejected</SelectItem>
              </SelectContent>
            </Select>
            <Badge variant="secondary">{filteredRequests.length} requests</Badge>
          </div>

          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Staff</TableHead>
                    <TableHead>Leave Type</TableHead>
                    <TableHead>From</TableHead>
                    <TableHead>To</TableHead>
                    <TableHead>Days</TableHead>
                    <TableHead>Reason</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {requestsLoading ? (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center py-8">
                        <Loader2 className="h-6 w-6 animate-spin mx-auto text-muted-foreground" />
                      </TableCell>
                    </TableRow>
                  ) : filteredRequests.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                        No leave requests found.
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredRequests.map((request) => (
                      <TableRow key={request.id}>
                        <TableCell>
                          <div>
                            <p className="font-medium">{request.staff_members?.full_name}</p>
                            <p className="text-xs text-muted-foreground">
                              {STAFF_ROLE_LABELS[request.staff_members?.role as StaffRole] || request.staff_members?.role}
                            </p>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="capitalize">
                            {request.leave_type?.replace('_', ' ')}
                          </Badge>
                        </TableCell>
                        <TableCell>{format(new Date(request.start_date), 'dd MMM yyyy')}</TableCell>
                        <TableCell>{format(new Date(request.end_date), 'dd MMM yyyy')}</TableCell>
                        <TableCell className="font-medium">{Number(request.total_days)}</TableCell>
                        <TableCell className="max-w-[200px] truncate">{request.reason || '—'}</TableCell>
                        <TableCell>
                          <Badge variant={STATUS_COLORS[request.status] || 'outline'} className="capitalize">
                            {request.status}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {request.status === 'pending' && (
                            <div className="flex gap-1">
                              <Button
                                size="sm"
                                variant="ghost"
                                className="text-green-600 hover:text-green-700 hover:bg-green-50"
                                onClick={() => updateStatusMutation.mutate({ id: request.id, status: 'approved' })}
                                disabled={updateStatusMutation.isPending}
                              >
                                <CheckCircle className="h-4 w-4" />
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="text-red-600 hover:text-red-700 hover:bg-red-50"
                                onClick={() => updateStatusMutation.mutate({ id: request.id, status: 'rejected', rejection_reason: 'Denied by admin' })}
                                disabled={updateStatusMutation.isPending}
                              >
                                <XCircle className="h-4 w-4" />
                              </Button>
                            </div>
                          )}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Leave Balances Tab */}
        <TabsContent value="balances" className="mt-4 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Leave Balances — {new Date().getFullYear()}</CardTitle>
              <CardDescription>Staff-wise leave allocation and usage</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Staff</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Leave Type</TableHead>
                    <TableHead>Total Allowed</TableHead>
                    <TableHead>Used</TableHead>
                    <TableHead>Remaining</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {balancesLoading ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center py-8">
                        <Loader2 className="h-6 w-6 animate-spin mx-auto text-muted-foreground" />
                      </TableCell>
                    </TableRow>
                  ) : leaveBalances?.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                        No leave balances configured. Click "Set Leave Balance" to start.
                      </TableCell>
                    </TableRow>
                  ) : (
                    leaveBalances?.map((balance) => (
                      <TableRow key={balance.id}>
                        <TableCell className="font-medium">{balance.staff_members?.full_name}</TableCell>
                        <TableCell>
                          <Badge variant="outline">
                            {STAFF_ROLE_LABELS[balance.staff_members?.role as StaffRole] || balance.staff_members?.role}
                          </Badge>
                        </TableCell>
                        <TableCell className="capitalize">{balance.leave_type?.replace('_', ' ')}</TableCell>
                        <TableCell>{Number(balance.total_allowed)}</TableCell>
                        <TableCell>{Number(balance.used)}</TableCell>
                        <TableCell>
                          <Badge variant={Number(balance.remaining) > 0 ? 'default' : 'destructive'}>
                            {Number(balance.remaining)}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Summary Tab */}
        <TabsContent value="summary" className="mt-4 space-y-4">
          <div className="grid gap-4 md:grid-cols-3">
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Pending Requests</CardDescription>
                <CardTitle className="text-2xl">{pendingCount}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xs text-muted-foreground">Awaiting approval</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Approved This Year</CardDescription>
                <CardTitle className="text-2xl">{approvedCount}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xs text-muted-foreground">{totalLeaveDays} total leave days</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Staff Covered</CardDescription>
                <CardTitle className="text-2xl">{staffMembers?.length || 0}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xs text-muted-foreground">Active staff members</p>
              </CardContent>
            </Card>
          </div>

          {/* Per-staff summary */}
          <Card>
            <CardHeader>
              <CardTitle>Staff-wise Leave Summary</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Staff</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Pending</TableHead>
                    <TableHead>Approved</TableHead>
                    <TableHead>Total Days Used</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {staffMembers?.map((staff) => {
                    const staffRequests = leaveRequests?.filter(r => r.staff_member_id === staff.id) || [];
                    const pending = staffRequests.filter(r => r.status === 'pending').length;
                    const approved = staffRequests.filter(r => r.status === 'approved').length;
                    const daysUsed = staffRequests.filter(r => r.status === 'approved').reduce((s, r) => s + Number(r.total_days), 0);
                    if (staffRequests.length === 0) return null;
                    return (
                      <TableRow key={staff.id}>
                        <TableCell className="font-medium">{staff.full_name}</TableCell>
                        <TableCell>
                          <Badge variant="outline">
                            {STAFF_ROLE_LABELS[staff.role as StaffRole] || staff.role}
                          </Badge>
                        </TableCell>
                        <TableCell>{pending}</TableCell>
                        <TableCell>{approved}</TableCell>
                        <TableCell className="font-semibold">{daysUsed}</TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* New Leave Request Dialog */}
      <NewLeaveRequestDialog
        open={showRequestDialog}
        onOpenChange={setShowRequestDialog}
        clinicId={clinicId}
        staffMembers={staffMembers || []}
        onSuccess={() => queryClient.invalidateQueries({ queryKey: ['staff-leave-requests'] })}
      />

      {/* Set Leave Balance Dialog */}
      <SetLeaveBalanceDialog
        open={showBalanceDialog}
        onOpenChange={setShowBalanceDialog}
        clinicId={clinicId}
        staffMembers={staffMembers || []}
        onSuccess={() => queryClient.invalidateQueries({ queryKey: ['staff-leave-balances'] })}
      />
    </div>
  );
}

// ============= New Leave Request Dialog =============
function NewLeaveRequestDialog({ open, onOpenChange, clinicId, staffMembers, onSuccess }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clinicId: string | null;
  staffMembers: any[];
  onSuccess: () => void;
}) {
  const { data: leaveTypes = [] } = useLookupValues('leave_type');
  const [formData, setFormData] = useState({
    staff_member_id: '',
    leave_type: 'casual',
    start_date: '',
    end_date: '',
    reason: '',
  });

  const totalDays = formData.start_date && formData.end_date
    ? Math.max(1, differenceInDays(new Date(formData.end_date), new Date(formData.start_date)) + 1)
    : 0;

  const createMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      if (!clinicId) throw new Error('No clinic ID');
      const { error } = await supabase.from('staff_leave_requests').insert({
        clinic_id: clinicId,
        staff_member_id: data.staff_member_id,
        leave_type: data.leave_type,
        start_date: data.start_date,
        end_date: data.end_date,
        total_days: totalDays,
        reason: data.reason || null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Leave request created');
      onOpenChange(false);
      onSuccess();
      setFormData({ staff_member_id: '', leave_type: 'casual', start_date: '', end_date: '', reason: '' });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>New Leave Request</DialogTitle>
        </DialogHeader>
        <form onSubmit={(e) => { e.preventDefault(); createMutation.mutate(formData); }} className="space-y-4">
          <div className="space-y-2">
            <Label>Staff Member</Label>
            <Select value={formData.staff_member_id} onValueChange={(v) => setFormData(p => ({ ...p, staff_member_id: v }))}>
              <SelectTrigger><SelectValue placeholder="Select staff" /></SelectTrigger>
              <SelectContent>
                {staffMembers.map(s => (
                  <SelectItem key={s.id} value={s.id}>{s.full_name} — {STAFF_ROLE_LABELS[s.role as StaffRole] || s.role}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Leave Type</Label>
            <Select value={formData.leave_type} onValueChange={(v) => setFormData(p => ({ ...p, leave_type: v }))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {leaveTypes.map(t => (
                  <SelectItem key={t.value_code} value={t.value_code}>{t.value_label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Start Date</Label>
              <Input type="date" value={formData.start_date} onChange={(e) => setFormData(p => ({ ...p, start_date: e.target.value }))} required />
            </div>
            <div className="space-y-2">
              <Label>End Date</Label>
              <Input type="date" value={formData.end_date} onChange={(e) => setFormData(p => ({ ...p, end_date: e.target.value }))} required />
            </div>
          </div>
          {totalDays > 0 && (
            <p className="text-sm text-muted-foreground">Total: <span className="font-semibold text-foreground">{totalDays} day(s)</span></p>
          )}
          <div className="space-y-2">
            <Label>Reason</Label>
            <Textarea value={formData.reason} onChange={(e) => setFormData(p => ({ ...p, reason: e.target.value }))} placeholder="Optional reason..." />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={!formData.staff_member_id || !formData.start_date || !formData.end_date || createMutation.isPending}>
              {createMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              Submit Request
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ============= Set Leave Balance Dialog =============
function SetLeaveBalanceDialog({ open, onOpenChange, clinicId, staffMembers, onSuccess }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clinicId: string | null;
  staffMembers: any[];
  onSuccess: () => void;
}) {
  const { data: leaveTypes = [] } = useLookupValues('leave_type');
  const [formData, setFormData] = useState({
    staff_member_id: '',
    leave_type: 'casual',
    total_allowed: '12',
  });

  const createMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      if (!clinicId) throw new Error('No clinic ID');
      const { error } = await supabase.from('staff_leave_balances').upsert({
        clinic_id: clinicId,
        staff_member_id: data.staff_member_id,
        leave_type: data.leave_type,
        total_allowed: parseFloat(data.total_allowed),
        year: new Date().getFullYear(),
      }, { onConflict: 'staff_member_id,leave_type,year' });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Leave balance updated');
      onOpenChange(false);
      onSuccess();
      setFormData({ staff_member_id: '', leave_type: 'casual', total_allowed: '12' });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Set Leave Balance</DialogTitle>
        </DialogHeader>
        <form onSubmit={(e) => { e.preventDefault(); createMutation.mutate(formData); }} className="space-y-4">
          <div className="space-y-2">
            <Label>Staff Member</Label>
            <Select value={formData.staff_member_id} onValueChange={(v) => setFormData(p => ({ ...p, staff_member_id: v }))}>
              <SelectTrigger><SelectValue placeholder="Select staff" /></SelectTrigger>
              <SelectContent>
                {staffMembers.map(s => (
                  <SelectItem key={s.id} value={s.id}>{s.full_name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Leave Type</Label>
            <Select value={formData.leave_type} onValueChange={(v) => setFormData(p => ({ ...p, leave_type: v }))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {leaveTypes.map(t => (
                  <SelectItem key={t.value_code} value={t.value_code}>{t.value_label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Total Days Allowed (per year)</Label>
            <Input type="number" min="0" value={formData.total_allowed} onChange={(e) => setFormData(p => ({ ...p, total_allowed: e.target.value }))} required />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={!formData.staff_member_id || createMutation.isPending}>
              {createMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              Save Balance
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
