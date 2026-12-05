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
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { Plus, Users, DollarSign, FileText, Search, Loader2, Edit, Wallet, History, Percent, ArrowRightLeft } from 'lucide-react';
import { ALL_STAFF_ROLES, STAFF_ROLE_LABELS, StaffRole } from '@/config/roleConfig';
import { PayAdvanceDialog } from '../components/hr/PayAdvanceDialog';
import { SalaryHistoryDialog } from '../components/hr/SalaryHistoryDialog';
import { ServiceCommissionsDialog } from '../components/hr/ServiceCommissionsDialog';
import { StaffTransfersTab } from '../components/hr/StaffTransfersTab';

export default function HRPayroll() {
  const { clinicId } = useClinicAdminAuth();
  const { setActions, clearActions } = useClinicAdminHeaderActions();
  const [activeTab, setActiveTab] = useState('directory');
  const [showAddStaffDialog, setShowAddStaffDialog] = useState(false);
  const [showPayrollDialog, setShowPayrollDialog] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [editingStaffMember, setEditingStaffMember] = useState<any>(null);
  const [advanceStaff, setAdvanceStaff] = useState<any>(null);
  const [historyStaff, setHistoryStaff] = useState<any>(null);
  const [commissionStaff, setCommissionStaff] = useState<any>(null);
  const queryClient = useQueryClient();

  useEffect(() => {
    if (activeTab === 'directory') {
      setActions(
        <Button onClick={() => setShowAddStaffDialog(true)}>
          <Plus className="h-4 w-4 mr-2" />
          Add Staff Record
        </Button>
      );
    } else if (activeTab === 'payroll') {
      setActions(
        <Button onClick={() => setShowPayrollDialog(true)}>
          <Plus className="h-4 w-4 mr-2" />
          Create Payroll
        </Button>
      );
    } else {
      clearActions();
    }
    return () => clearActions();
  }, [activeTab, setActions, clearActions]);

  // Fetch staff members
  const { data: staffMembers, isLoading: staffLoading } = useQuery({
    queryKey: ['hr-staff-members', clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase
        .from('staff_members')
        .select('*')
        .eq('clinic_id', clinicId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!clinicId,
    refetchInterval: 120_000,
    refetchOnWindowFocus: true,
  });

  // Fetch payroll records
  const { data: payrollRecords, isLoading: payrollLoading } = useQuery({
    queryKey: ['hr-payroll-records', clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase
        .from('payroll_records')
        .select('*, staff_members(full_name, role, employee_code)')
        .eq('clinic_id', clinicId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!clinicId,
    refetchInterval: 120_000,
    refetchOnWindowFocus: true,
  });

  const filteredStaff = staffMembers?.filter(s =>
    s.full_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    s.email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    s.role?.toLowerCase().includes(searchQuery.toLowerCase())
  ) || [];

  // Payroll summary stats
  const totalPayroll = payrollRecords?.reduce((sum, r) => sum + (r.net_amount || 0), 0) || 0;
  const pendingPayroll = payrollRecords?.filter(r => r.status === 'pending') || [];
  const paidPayroll = payrollRecords?.filter(r => r.status === 'paid') || [];

  return (
    <div className="space-y-6">
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full h-auto grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
          <TabsTrigger value="directory" className="flex items-center gap-2">
            <Users className="h-4 w-4" />
            Staff Directory
          </TabsTrigger>
          <TabsTrigger value="payroll" className="flex items-center gap-2">
            <DollarSign className="h-4 w-4" />
            Payroll Processing
          </TabsTrigger>
          <TabsTrigger value="summary" className="flex items-center gap-2">
            <FileText className="h-4 w-4" />
            Payroll Summary
          </TabsTrigger>
          <TabsTrigger value="transfers" className="flex items-center gap-2">
            <ArrowRightLeft className="h-4 w-4" />
            Transfers
          </TabsTrigger>
        </TabsList>

        {/* Staff Directory Tab */}
        <TabsContent value="directory" className="mt-4 space-y-4">
          <div className="flex items-center gap-4">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search staff..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
            <Badge variant="secondary">{filteredStaff.length} records</Badge>
          </div>

          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Department</TableHead>
                    <TableHead>Employment</TableHead>
                    <TableHead>Base Salary</TableHead>
                    <TableHead>Joined</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {staffLoading ? (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center py-8">
                        <Loader2 className="h-6 w-6 animate-spin mx-auto text-muted-foreground" />
                      </TableCell>
                    </TableRow>
                  ) : filteredStaff.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                        No staff records found. Add your first staff member.
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredStaff.map((staff) => (
                      <TableRow key={staff.id}>
                        <TableCell>
                          <div>
                            <p className="font-medium">{staff.full_name}</p>
                            <p className="text-xs text-muted-foreground">{staff.email}</p>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">
                            {STAFF_ROLE_LABELS[staff.role as StaffRole] || staff.role}
                          </Badge>
                        </TableCell>
                        <TableCell>{staff.department || '—'}</TableCell>
                        <TableCell>
                          <Badge variant="secondary" className="capitalize">
                            {staff.employment_type?.replace('_', ' ') || '—'}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {staff.base_salary ? `₹${Number(staff.base_salary).toLocaleString()}` : '—'}
                          {staff.salary_type && (
                            <span className="text-xs text-muted-foreground ml-1">/{staff.salary_type}</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {staff.date_of_joining ? format(new Date(staff.date_of_joining), 'dd MMM yyyy') : '—'}
                        </TableCell>
                        <TableCell>
                          <Badge variant={staff.is_active ? 'default' : 'secondary'}>
                            {staff.is_active ? 'Active' : 'Inactive'}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button variant="ghost" size="sm" title="Pay Advance" onClick={() => setAdvanceStaff(staff)}>
                              <Wallet className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" size="sm" title="Service Commissions" onClick={() => setCommissionStaff(staff)}>
                              <Percent className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" size="sm" title="Salary History" onClick={() => setHistoryStaff(staff)}>
                              <History className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" size="sm" title="Edit" onClick={() => setEditingStaffMember(staff)}>
                              <Edit className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Payroll Processing Tab */}
        <TabsContent value="payroll" className="mt-4 space-y-4">
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Staff</TableHead>
                    <TableHead>Pay Period</TableHead>
                    <TableHead>Base</TableHead>
                    <TableHead>Overtime</TableHead>
                    <TableHead>Bonuses</TableHead>
                    <TableHead>Deductions</TableHead>
                    <TableHead>Net Amount</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {payrollLoading ? (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center py-8">
                        <Loader2 className="h-6 w-6 animate-spin mx-auto text-muted-foreground" />
                      </TableCell>
                    </TableRow>
                  ) : payrollRecords?.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                        No payroll records found. Create your first payroll run.
                      </TableCell>
                    </TableRow>
                  ) : (
                    payrollRecords?.map((record) => (
                      <TableRow key={record.id}>
                        <TableCell>
                          <div>
                            <p className="font-medium">{record.staff_members?.full_name || '—'}</p>
                            <p className="text-xs text-muted-foreground">{record.staff_members?.employee_code}</p>
                          </div>
                        </TableCell>
                        <TableCell>
                          {format(new Date(record.pay_period_start), 'dd MMM')} – {format(new Date(record.pay_period_end), 'dd MMM yyyy')}
                        </TableCell>
                        <TableCell>₹{Number(record.base_amount || 0).toLocaleString()}</TableCell>
                        <TableCell>₹{Number(record.overtime_amount || 0).toLocaleString()}</TableCell>
                        <TableCell>₹{Number(record.bonuses || 0).toLocaleString()}</TableCell>
                        <TableCell>₹{Number(record.deductions || 0).toLocaleString()}</TableCell>
                        <TableCell className="font-semibold">₹{Number(record.net_amount || 0).toLocaleString()}</TableCell>
                        <TableCell>
                          <Badge variant={
                            record.status === 'paid' ? 'default' :
                            record.status === 'approved' ? 'secondary' : 'outline'
                          } className="capitalize">
                            {record.status}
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

        {/* Payroll Summary Tab */}
        <TabsContent value="summary" className="mt-4 space-y-4">
          <div className="grid gap-4 md:grid-cols-3">
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Total Payroll</CardDescription>
                <CardTitle className="text-2xl">₹{totalPayroll.toLocaleString()}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xs text-muted-foreground">{payrollRecords?.length || 0} records total</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Pending Payments</CardDescription>
                <CardTitle className="text-2xl">{pendingPayroll.length}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xs text-muted-foreground">
                  ₹{pendingPayroll.reduce((s, r) => s + (r.net_amount || 0), 0).toLocaleString()} outstanding
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Paid This Period</CardDescription>
                <CardTitle className="text-2xl">{paidPayroll.length}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xs text-muted-foreground">
                  ₹{paidPayroll.reduce((s, r) => s + (r.net_amount || 0), 0).toLocaleString()} disbursed
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Staff-wise breakdown */}
          <Card>
            <CardHeader>
              <CardTitle>Staff-wise Salary Overview</CardTitle>
              <CardDescription>Base salary structure across all staff</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Staff</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Salary Type</TableHead>
                    <TableHead>Base Salary</TableHead>
                    <TableHead>Employment</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {staffMembers?.filter(s => s.is_active).map((staff) => (
                    <TableRow key={staff.id}>
                      <TableCell className="font-medium">{staff.full_name}</TableCell>
                      <TableCell>
                        <Badge variant="outline">
                          {STAFF_ROLE_LABELS[staff.role as StaffRole] || staff.role}
                        </Badge>
                      </TableCell>
                      <TableCell className="capitalize">{staff.salary_type || '—'}</TableCell>
                      <TableCell>
                        {staff.base_salary ? `₹${Number(staff.base_salary).toLocaleString()}` : '—'}
                      </TableCell>
                      <TableCell className="capitalize">{staff.employment_type?.replace('_', ' ') || '—'}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="transfers" className="mt-4">
          <StaffTransfersTab clinicId={clinicId} />
        </TabsContent>
      </Tabs>

      {/* Add Staff HR Record Dialog */}
      <AddStaffHRDialog 
        open={showAddStaffDialog}
        onOpenChange={setShowAddStaffDialog}
        clinicId={clinicId}
        onSuccess={() => queryClient.invalidateQueries({ queryKey: ['hr-staff-members'] })}
      />

      {/* Edit Staff HR Record Dialog */}
      <EditStaffHRDialog
        staff={editingStaffMember}
        onOpenChange={(open) => !open && setEditingStaffMember(null)}
        clinicId={clinicId}
        onSuccess={() => {
          queryClient.invalidateQueries({ queryKey: ['hr-staff-members'] });
          setEditingStaffMember(null);
        }}
      />

      {/* Create Payroll Dialog */}
      <CreatePayrollDialog
        open={showPayrollDialog}
        onOpenChange={setShowPayrollDialog}
        clinicId={clinicId}
        staffMembers={staffMembers || []}
        onSuccess={() => queryClient.invalidateQueries({ queryKey: ['hr-payroll-records'] })}
      />

      <PayAdvanceDialog
        staff={advanceStaff}
        clinicId={clinicId}
        onOpenChange={(o) => !o && setAdvanceStaff(null)}
      />
      <SalaryHistoryDialog
        staff={historyStaff}
        onOpenChange={(o) => !o && setHistoryStaff(null)}
      />
      <ServiceCommissionsDialog
        staff={commissionStaff}
        clinicId={clinicId}
        onOpenChange={(o) => !o && setCommissionStaff(null)}
      />
    </div>
  );
}

// ============= Add Staff HR Record Dialog =============
function AddStaffHRDialog({ open, onOpenChange, clinicId, onSuccess }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clinicId: string | null;
  onSuccess: () => void;
}) {
  const [formData, setFormData] = useState({
    full_name: '',
    email: '',
    phone: '',
    role: 'receptionist' as StaffRole,
    department: '',
    employment_type: 'full_time',
    salary_type: 'monthly',
    base_salary: '',
    date_of_joining: '',
    employee_code: '',
    bank_details: '',
  });

  const createMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      if (!clinicId) throw new Error('No clinic ID');
      const { error } = await supabase.from('staff_members').insert({
        clinic_id: clinicId,
        full_name: data.full_name,
        email: data.email,
        phone: data.phone || null,
        role: data.role,
        department: data.department || null,
        employment_type: data.employment_type,
        salary_type: data.salary_type,
        base_salary: data.base_salary ? parseFloat(data.base_salary) : null,
        date_of_joining: data.date_of_joining || null,
        employee_code: data.employee_code || null,
        bank_details: data.bank_details ? { account: data.bank_details } : null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Staff HR record created');
      onOpenChange(false);
      onSuccess();
      setFormData({
        full_name: '', email: '', phone: '', role: 'front_desk',
        department: '', employment_type: 'full_time', salary_type: 'monthly',
        base_salary: '', date_of_joining: '', employee_code: '', bank_details: '',
      });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Add Staff HR Record</DialogTitle>
        </DialogHeader>
        <form onSubmit={(e) => { e.preventDefault(); createMutation.mutate(formData); }} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Full Name *</Label>
              <Input value={formData.full_name} onChange={(e) => setFormData({ ...formData, full_name: e.target.value })} required />
            </div>
            <div className="space-y-2">
              <Label>Employee Code</Label>
              <Input value={formData.employee_code} onChange={(e) => setFormData({ ...formData, employee_code: e.target.value })} placeholder="EMP-001" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Email *</Label>
              <Input type="email" value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })} required />
            </div>
            <div className="space-y-2">
              <Label>Phone</Label>
              <Input value={formData.phone} onChange={(e) => setFormData({ ...formData, phone: e.target.value })} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Role *</Label>
              <Select value={formData.role} onValueChange={(v: StaffRole) => setFormData({ ...formData, role: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {ALL_STAFF_ROLES.map((role) => (
                    <SelectItem key={role} value={role}>{STAFF_ROLE_LABELS[role]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Department</Label>
              <Input value={formData.department} onChange={(e) => setFormData({ ...formData, department: e.target.value })} placeholder="e.g., Clinical, Admin" />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>Employment Type</Label>
              <Select value={formData.employment_type} onValueChange={(v) => setFormData({ ...formData, employment_type: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="full_time">Full Time</SelectItem>
                  <SelectItem value="part_time">Part Time</SelectItem>
                  <SelectItem value="contract">Contract</SelectItem>
                  <SelectItem value="intern">Intern</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Salary Type</Label>
              <Select value={formData.salary_type} onValueChange={(v) => setFormData({ ...formData, salary_type: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="hourly">Hourly</SelectItem>
                  <SelectItem value="daily">Daily</SelectItem>
                  <SelectItem value="monthly">Monthly</SelectItem>
                  <SelectItem value="annual">Annual</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Base Salary (₹)</Label>
              <Input type="number" value={formData.base_salary} onChange={(e) => setFormData({ ...formData, base_salary: e.target.value })} placeholder="0" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Date of Joining</Label>
              <Input type="date" value={formData.date_of_joining} onChange={(e) => setFormData({ ...formData, date_of_joining: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label>Bank Account Details</Label>
              <Input value={formData.bank_details} onChange={(e) => setFormData({ ...formData, bank_details: e.target.value })} placeholder="Account number / IFSC" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-4">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={createMutation.isPending}>
              {createMutation.isPending ? 'Creating...' : 'Add Staff Record'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ============= Create Payroll Dialog =============
function CreatePayrollDialog({ open, onOpenChange, clinicId, staffMembers, onSuccess }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clinicId: string | null;
  staffMembers: any[];
  onSuccess: () => void;
}) {
  const [formData, setFormData] = useState({
    staff_member_id: '',
    pay_period_start: '',
    pay_period_end: '',
    base_amount: '',
    overtime_hours: '0',
    overtime_amount: '0',
    bonuses: '0',
    deductions: '0',
    tax_amount: '0',
    bonus_details: '',
    deduction_details: '',
    notes: '',
    payment_method: 'bank_transfer',
  });

  // Auto-fill base amount when staff selected
  const selectedStaff = staffMembers.find(s => s.id === formData.staff_member_id);
  const handleStaffChange = (staffId: string) => {
    const staff = staffMembers.find(s => s.id === staffId);
    setFormData(prev => ({
      ...prev,
      staff_member_id: staffId,
      base_amount: staff?.base_salary?.toString() || prev.base_amount,
    }));
  };

  const grossAmount = (parseFloat(formData.base_amount) || 0) + (parseFloat(formData.overtime_amount) || 0) + (parseFloat(formData.bonuses) || 0);
  const netAmount = grossAmount - (parseFloat(formData.deductions) || 0) - (parseFloat(formData.tax_amount) || 0);

  const createMutation = useMutation({
    mutationFn: async () => {
      if (!clinicId) throw new Error('No clinic ID');
      const { error } = await supabase.from('payroll_records').insert({
        clinic_id: clinicId,
        staff_id: formData.staff_member_id,
        pay_period_start: formData.pay_period_start,
        pay_period_end: formData.pay_period_end,
        base_amount: parseFloat(formData.base_amount) || 0,
        overtime_hours: parseFloat(formData.overtime_hours) || 0,
        overtime_amount: parseFloat(formData.overtime_amount) || 0,
        bonuses: parseFloat(formData.bonuses) || 0,
        deductions: parseFloat(formData.deductions) || 0,
        tax_amount: parseFloat(formData.tax_amount) || 0,
        gross_amount: grossAmount,
        net_amount: netAmount,
        bonus_details: formData.bonus_details ? { note: formData.bonus_details } : null,
        deduction_details: formData.deduction_details ? { note: formData.deduction_details } : null,
        notes: formData.notes || null,
        payment_method: formData.payment_method,
        status: 'pending',
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Payroll record created');
      onOpenChange(false);
      onSuccess();
    },
    onError: (error: Error) => toast.error(error.message),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Create Payroll Record</DialogTitle>
        </DialogHeader>
        <form onSubmit={(e) => { e.preventDefault(); createMutation.mutate(); }} className="space-y-4">
          <div className="space-y-2">
            <Label>Staff Member *</Label>
            <Select value={formData.staff_member_id} onValueChange={handleStaffChange}>
              <SelectTrigger><SelectValue placeholder="Select staff member" /></SelectTrigger>
              <SelectContent>
                {staffMembers.filter(s => s.is_active).map(s => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.full_name} ({s.employee_code || s.role})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Pay Period Start *</Label>
              <Input type="date" value={formData.pay_period_start} onChange={(e) => setFormData({ ...formData, pay_period_start: e.target.value })} required />
            </div>
            <div className="space-y-2">
              <Label>Pay Period End *</Label>
              <Input type="date" value={formData.pay_period_end} onChange={(e) => setFormData({ ...formData, pay_period_end: e.target.value })} required />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Base Amount (₹) *</Label>
              <Input type="number" value={formData.base_amount} onChange={(e) => setFormData({ ...formData, base_amount: e.target.value })} required />
            </div>
            <div className="space-y-2">
              <Label>Overtime Hours</Label>
              <Input type="number" value={formData.overtime_hours} onChange={(e) => setFormData({ ...formData, overtime_hours: e.target.value })} />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>Overtime Amount (₹)</Label>
              <Input type="number" value={formData.overtime_amount} onChange={(e) => setFormData({ ...formData, overtime_amount: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label>Bonuses (₹)</Label>
              <Input type="number" value={formData.bonuses} onChange={(e) => setFormData({ ...formData, bonuses: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label>Deductions (₹)</Label>
              <Input type="number" value={formData.deductions} onChange={(e) => setFormData({ ...formData, deductions: e.target.value })} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Tax Amount (₹)</Label>
              <Input type="number" value={formData.tax_amount} onChange={(e) => setFormData({ ...formData, tax_amount: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label>Payment Method</Label>
              <Select value={formData.payment_method} onValueChange={(v) => setFormData({ ...formData, payment_method: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="bank_transfer">Bank Transfer</SelectItem>
                  <SelectItem value="cash">Cash</SelectItem>
                  <SelectItem value="cheque">Cheque</SelectItem>
                  <SelectItem value="upi">UPI</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-2">
            <Label>Notes</Label>
            <Textarea value={formData.notes} onChange={(e) => setFormData({ ...formData, notes: e.target.value })} />
          </div>

          {/* Auto-calculated summary */}
          <div className="p-4 bg-muted rounded-lg space-y-1">
            <div className="flex justify-between text-sm">
              <span>Gross Amount</span>
              <span className="font-medium">₹{grossAmount.toLocaleString()}</span>
            </div>
            <div className="flex justify-between text-sm text-muted-foreground">
              <span>Less: Deductions + Tax</span>
              <span>-₹{((parseFloat(formData.deductions) || 0) + (parseFloat(formData.tax_amount) || 0)).toLocaleString()}</span>
            </div>
            <div className="flex justify-between text-base font-semibold border-t pt-1">
              <span>Net Amount</span>
              <span>₹{netAmount.toLocaleString()}</span>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-4">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={createMutation.isPending}>
              {createMutation.isPending ? 'Creating...' : 'Create Payroll'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ============= Edit Staff HR Record Dialog =============
function EditStaffHRDialog({ staff, onOpenChange, clinicId, onSuccess }: {
  staff: any | null;
  onOpenChange: (open: boolean) => void;
  clinicId: string | null;
  onSuccess: () => void;
}) {
  const [formData, setFormData] = useState({
    full_name: '',
    email: '',
    phone: '',
    role: 'front_desk' as StaffRole,
    department: '',
    employment_type: 'full_time',
    salary_type: 'monthly',
    base_salary: '',
    employee_code: '',
    bank_details: '',
    membership_commission_pct: '',
    package_commission_pct: '',
    voucher_commission_pct: '',
    service_commission_pct: '',
    product_commission_pct: '',
    sales_target: '',
    previous_balance: '',
  });

  useEffect(() => {
    if (staff) {
      setFormData({
        full_name: staff.full_name || '',
        email: staff.email || '',
        phone: staff.phone || '',
        role: staff.role || 'front_desk',
        department: staff.department || '',
        employment_type: staff.employment_type || 'full_time',
        salary_type: staff.salary_type || 'monthly',
        base_salary: staff.base_salary?.toString() || '',
        employee_code: staff.employee_code || '',
        bank_details: staff.bank_details?.account || '',
        membership_commission_pct: staff.membership_commission_pct?.toString() || '',
        package_commission_pct: staff.package_commission_pct?.toString() || '',
        voucher_commission_pct: staff.voucher_commission_pct?.toString() || '',
        service_commission_pct: staff.service_commission_pct?.toString() || '',
        product_commission_pct: staff.product_commission_pct?.toString() || '',
        sales_target: staff.sales_target?.toString() || '',
        previous_balance: staff.previous_balance?.toString() || '',
      });
    }
  }, [staff]);

  const updateMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      if (!clinicId || !staff) throw new Error('Missing data');
      const num = (v: string) => (v === '' ? 0 : parseFloat(v) || 0);
      const { error } = await supabase.from('staff_members').update({
        full_name: data.full_name,
        email: data.email,
        phone: data.phone || null,
        role: data.role,
        department: data.department || null,
        employment_type: data.employment_type,
        salary_type: data.salary_type,
        base_salary: data.base_salary ? parseFloat(data.base_salary) : null,
        employee_code: data.employee_code || null,
        bank_details: data.bank_details ? { account: data.bank_details } : null,
        membership_commission_pct: num(data.membership_commission_pct),
        package_commission_pct: num(data.package_commission_pct),
        voucher_commission_pct: num(data.voucher_commission_pct),
        service_commission_pct: num(data.service_commission_pct),
        product_commission_pct: num(data.product_commission_pct),
        sales_target: num(data.sales_target),
        previous_balance: num(data.previous_balance),
      }).eq('id', staff.id).eq('clinic_id', clinicId).select('id').single();
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Staff record updated');
      onSuccess();
    },
    onError: (error: Error) => toast.error(error.message),
  });

  return (
    <Dialog open={!!staff} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Edit Staff HR Record</DialogTitle>
        </DialogHeader>
        <form onSubmit={(e) => { e.preventDefault(); updateMutation.mutate(formData); }} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Full Name *</Label>
              <Input value={formData.full_name} onChange={(e) => setFormData({ ...formData, full_name: e.target.value })} required />
            </div>
            <div className="space-y-2">
              <Label>Employee Code</Label>
              <Input value={formData.employee_code} onChange={(e) => setFormData({ ...formData, employee_code: e.target.value })} placeholder="EMP-001" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Email *</Label>
              <Input type="email" value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })} required />
            </div>
            <div className="space-y-2">
              <Label>Phone</Label>
              <Input value={formData.phone} onChange={(e) => setFormData({ ...formData, phone: e.target.value })} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Role *</Label>
              <Select value={formData.role} onValueChange={(v: StaffRole) => setFormData({ ...formData, role: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {ALL_STAFF_ROLES.map((role) => (
                    <SelectItem key={role} value={role}>{STAFF_ROLE_LABELS[role]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Department</Label>
              <Input value={formData.department} onChange={(e) => setFormData({ ...formData, department: e.target.value })} placeholder="e.g., Clinical, Admin" />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>Employment Type</Label>
              <Select value={formData.employment_type} onValueChange={(v) => setFormData({ ...formData, employment_type: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="full_time">Full Time</SelectItem>
                  <SelectItem value="part_time">Part Time</SelectItem>
                  <SelectItem value="contract">Contract</SelectItem>
                  <SelectItem value="intern">Intern</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Salary Type</Label>
              <Select value={formData.salary_type} onValueChange={(v) => setFormData({ ...formData, salary_type: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="hourly">Hourly</SelectItem>
                  <SelectItem value="daily">Daily</SelectItem>
                  <SelectItem value="monthly">Monthly</SelectItem>
                  <SelectItem value="annual">Annual</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Base Salary (₹)</Label>
              <Input type="number" value={formData.base_salary} onChange={(e) => setFormData({ ...formData, base_salary: e.target.value })} placeholder="0" />
            </div>
          </div>
          <div className="space-y-2">
            <Label>Bank Account Details</Label>
            <Input value={formData.bank_details} onChange={(e) => setFormData({ ...formData, bank_details: e.target.value })} placeholder="Account number / IFSC" />
          </div>

          <div className="border-t pt-4">
            <h4 className="text-sm font-semibold mb-3">Commissions & Targets</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label className="text-xs">Service Commission (%)</Label>
                <Input type="number" min="0" max="100" step="0.01" value={formData.service_commission_pct} onChange={(e) => setFormData({ ...formData, service_commission_pct: e.target.value })} placeholder="0" />
              </div>
              <div className="space-y-2">
                <Label className="text-xs">Product Commission (%)</Label>
                <Input type="number" min="0" max="100" step="0.01" value={formData.product_commission_pct} onChange={(e) => setFormData({ ...formData, product_commission_pct: e.target.value })} placeholder="0" />
              </div>
              <div className="space-y-2">
                <Label className="text-xs">Membership Commission (%)</Label>
                <Input type="number" min="0" max="100" step="0.01" value={formData.membership_commission_pct} onChange={(e) => setFormData({ ...formData, membership_commission_pct: e.target.value })} placeholder="0" />
              </div>
              <div className="space-y-2">
                <Label className="text-xs">Package Commission (%)</Label>
                <Input type="number" min="0" max="100" step="0.01" value={formData.package_commission_pct} onChange={(e) => setFormData({ ...formData, package_commission_pct: e.target.value })} placeholder="0" />
              </div>
              <div className="space-y-2">
                <Label className="text-xs">Voucher Commission (%)</Label>
                <Input type="number" min="0" max="100" step="0.01" value={formData.voucher_commission_pct} onChange={(e) => setFormData({ ...formData, voucher_commission_pct: e.target.value })} placeholder="0" />
              </div>
              <div className="space-y-2">
                <Label className="text-xs">Sales Target (₹)</Label>
                <Input type="number" min="0" value={formData.sales_target} onChange={(e) => setFormData({ ...formData, sales_target: e.target.value })} placeholder="0" />
              </div>
              <div className="space-y-2 col-span-3">
                <Label className="text-xs">Previous Balance (₹)</Label>
                <Input type="number" value={formData.previous_balance} onChange={(e) => setFormData({ ...formData, previous_balance: e.target.value })} placeholder="0" />
                <p className="text-xs text-muted-foreground">Carry-forward amount owed to or by this staff member.</p>
              </div>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-4">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={updateMutation.isPending}>
              {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
