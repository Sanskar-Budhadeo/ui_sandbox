import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Users, Plus, Edit } from 'lucide-react';
import { toast } from 'sonner';

import { staffRoleLabel } from '@/config/roleConfig';

interface ClinicStaffTabProps {
  clinicId: string;
}


export const ClinicStaffTab = ({ clinicId }: ClinicStaffTabProps) => {
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState<any>(null);
  const [formData, setFormData] = useState({
    full_name: '',
    email: '',
    phone: '',
    staff_role: 'receptionist',
    branch_id: '',
    notes: '',
  });

  // Fetch branches for this clinic
  const { data: branches } = useQuery({
    queryKey: ['clinic-branches-by-clinic', clinicId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('clinic_branches')
        .select('*')
        .eq('clinic_id', clinicId)
        .eq('is_active', true)
        .order('branch_name');
      
      if (error) throw error;
      return data;
    },
    enabled: !!clinicId,
  });

  // Get doctors for this clinic
  const { data: clinicDoctors } = useQuery({
    queryKey: ['clinic-doctors', clinicId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('doctor_profiles')
        .select('user_id')
        .eq('clinic_id', clinicId);
      
      if (error) throw error;
      return data;
    },
    enabled: !!clinicId,
  });

  // Fetch staff for all doctors in this clinic
  const { data: staff, isLoading } = useQuery({
    queryKey: ['clinic-staff', clinicId],
    queryFn: async () => {
      if (!clinicDoctors || clinicDoctors.length === 0) return [];
      
      const doctorIds = clinicDoctors.map(d => d.user_id);
      const { data, error } = await supabase
        .from('branch_staff')
        .select(`
          *,
          clinic_branches(branch_name)
        `)
        .in('doctor_id', doctorIds)
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      return data;
    },
    enabled: !!clinicDoctors && clinicDoctors.length > 0,
  });

  // Toggle staff status
  const toggleStatusMutation = useMutation({
    mutationFn: async ({ id, is_active }: { id: string; is_active: boolean }) => {
      const { error } = await supabase
        .from('branch_staff')
        .update({ is_active })
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clinic-staff'] });
      toast.success('Staff status updated');
    },
  });

  const handleCloseDialog = () => {
    setIsDialogOpen(false);
    setEditingStaff(null);
    setFormData({
      full_name: '',
      email: '',
      phone: '',
      staff_role: 'receptionist',
      branch_id: '',
      notes: '',
    });
  };

  const handleEdit = (staffMember: any) => {
    setEditingStaff(staffMember);
    setFormData({
      full_name: staffMember.full_name,
      email: staffMember.email,
      phone: staffMember.phone || '',
      staff_role: staffMember.staff_role,
      branch_id: staffMember.branch_id,
      notes: staffMember.notes || '',
    });
    setIsDialogOpen(true);
  };

  const getRoleBadgeColor = (role: string) => {
    const colors: Record<string, string> = {
      receptionist: 'bg-blue-100 text-blue-800',
      nurse: 'bg-green-100 text-green-800',
      technician: 'bg-purple-100 text-purple-800',
      branch_admin: 'bg-orange-100 text-orange-800',
    };
    return colors[role] || 'bg-muted text-muted-foreground';
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold">Staff Members</h3>
        <Button size="sm" variant="outline" disabled>
          <Plus className="h-4 w-4 mr-2" />
          Add Staff (via Branch)
        </Button>
      </div>

      <Card>
        <CardContent className="pt-6">
          {isLoading ? (
            <div className="text-center py-8">Loading staff...</div>
          ) : staff && staff.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Branch</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {staff.map((member: any) => (
                  <TableRow key={member.id}>
                    <TableCell className="font-medium">{member.full_name}</TableCell>
                    <TableCell className="text-muted-foreground">{member.email}</TableCell>
                    <TableCell>
                      <Badge className={getRoleBadgeColor(member.staff_role)}>
                        {staffRoleLabel(member.staff_role)}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {member.clinic_branches?.branch_name || (
                        <span className="text-muted-foreground">Main Clinic</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Switch
                        checked={member.is_active}
                        onCheckedChange={(checked) => 
                          toggleStatusMutation.mutate({ id: member.id, is_active: checked })
                        }
                      />
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleEdit(member)}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <div className="text-center py-12">
              <Users className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <p className="text-muted-foreground">No staff members yet</p>
              <p className="text-sm text-muted-foreground">Staff can be added via branch management</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
