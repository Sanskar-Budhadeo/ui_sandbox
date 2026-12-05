import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Loader2, Users, DollarSign, Building2 } from 'lucide-react';
import { STAFF_ROLE_LABELS, StaffRole } from '@/config/roleConfig';

export default function HROverview() {
  // Fetch all staff members across clinics
  const { data: staffMembers, isLoading: staffLoading } = useQuery({
    queryKey: ['admin-hr-staff-all'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('staff_members')
        .select('*, clinics(clinic_name, clinic_code)')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
  });

  // Fetch all payroll records
  const { data: payrollRecords, isLoading: payrollLoading } = useQuery({
    queryKey: ['admin-hr-payroll-all'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('payroll_records')
        .select('*, staff_members(full_name, role), clinics(clinic_name)')
        .order('created_at', { ascending: false })
        .limit(100);
      if (error) throw error;
      return data || [];
    },
  });

  const totalStaff = staffMembers?.length || 0;
  const activeStaff = staffMembers?.filter(s => s.is_active).length || 0;
  const totalPayroll = payrollRecords?.reduce((sum, r) => sum + (r.net_amount || 0), 0) || 0;
  const clinicCount = new Set(staffMembers?.map(s => s.clinic_id)).size;

  if (staffLoading || payrollLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Staff</CardDescription>
            <CardTitle className="text-2xl flex items-center gap-2">
              <Users className="h-5 w-5 text-primary" />
              {totalStaff}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">{activeStaff} active</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Clinics with Staff</CardDescription>
            <CardTitle className="text-2xl flex items-center gap-2">
              <Building2 className="h-5 w-5 text-primary" />
              {clinicCount}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Payroll</CardDescription>
            <CardTitle className="text-2xl flex items-center gap-2">
              <DollarSign className="h-5 w-5 text-primary" />
              ₹{totalPayroll.toLocaleString()}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">{payrollRecords?.length || 0} records</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Pending Payroll</CardDescription>
            <CardTitle className="text-2xl">
              {payrollRecords?.filter(r => r.status === 'pending').length || 0}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">awaiting approval</p>
          </CardContent>
        </Card>
      </div>

      {/* Staff Directory */}
      <Card>
        <CardHeader>
          <CardTitle>Platform Staff Directory</CardTitle>
          <CardDescription>All staff members across all clinics</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Clinic</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Department</TableHead>
                <TableHead>Employment</TableHead>
                <TableHead>Base Salary</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {staffMembers?.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                    No staff records found across any clinic.
                  </TableCell>
                </TableRow>
              ) : (
                staffMembers?.map((staff) => (
                  <TableRow key={staff.id}>
                    <TableCell>
                      <div>
                        <p className="font-medium">{staff.full_name}</p>
                        <p className="text-xs text-muted-foreground">{staff.email}</p>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{staff.clinics?.clinic_name || '—'}</Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary">
                        {STAFF_ROLE_LABELS[staff.role as StaffRole] || staff.role}
                      </Badge>
                    </TableCell>
                    <TableCell>{staff.department || '—'}</TableCell>
                    <TableCell className="capitalize">{staff.employment_type?.replace('_', ' ') || '—'}</TableCell>
                    <TableCell>
                      {staff.base_salary ? `₹${Number(staff.base_salary).toLocaleString()}` : '—'}
                    </TableCell>
                    <TableCell>
                      <Badge variant={staff.is_active ? 'default' : 'secondary'}>
                        {staff.is_active ? 'Active' : 'Inactive'}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
