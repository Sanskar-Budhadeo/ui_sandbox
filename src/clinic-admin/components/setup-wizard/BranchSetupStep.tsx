import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Plus, MapPin, Edit2, Loader2, Stethoscope, DoorOpen, ExternalLink } from 'lucide-react';
import { toast } from 'sonner';
import { NewBranchData } from './types';
import { BranchRoomsDialog } from '@/shared/components/branch';
import { GoogleMapsLocationField } from '@/shared/components/location/GoogleMapsLocationField';

interface BranchSetupStepProps {
  clinicId: string;
  onSaved?: () => void;
}

export function BranchSetupStep({ clinicId, onSaved }: BranchSetupStepProps) {
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingBranch, setEditingBranch] = useState<any>(null);
  const [formData, setFormData] = useState<NewBranchData>({
    branch_name: '',
    branch_code: '',
    address: '',
    google_maps_url: '',
    phone: '',
    email: '',
    doctor_id: '',
  });

  const [roomsBranch, setRoomsBranch] = useState<any>(null);

  // Fetch branches with doctor info
  const { data: branches = [], isLoading } = useQuery({
    queryKey: ['wizard-branches', clinicId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('clinic_branches')
        .select(`
          *,
          doctor:profiles!clinic_branches_doctor_id_fkey (id, full_name, email)
        `)
        .eq('clinic_id', clinicId)
        .order('created_at', { ascending: true });
      if (error) throw error;
      return data;
    },
  });

  // Fetch rooms for all branches in this clinic
  const { data: branchRooms = [] } = useQuery({
    queryKey: ['wizard-branches-rooms', clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase
        .from('clinic_resources')
        .select('id, branch_id, resource_name, is_available')
        .eq('clinic_id', clinicId)
        .eq('resource_type', 'room');
      if (error) throw error;
      return data || [];
    },
    enabled: !!clinicId,
  });

  // Fetch doctors for this clinic
  const { data: clinicDoctors = [], isLoading: loadingDoctors } = useQuery({
    queryKey: ['clinic-doctors', clinicId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('doctor_profiles')
        .select(`
          user_id,
          specialization,
          profiles!doctor_profiles_user_id_fkey (full_name, email)
        `)
        .eq('clinic_id', clinicId)
        .eq('is_verified', true);
      if (error) throw error;
      return data;
    },
    enabled: !!clinicId,
  });

  const createMutation = useMutation({
    mutationFn: async (data: NewBranchData) => {
      const mapsUrl = data.google_maps_url?.trim() || null;
      const { error } = await supabase.from('clinic_branches').insert({
        clinic_id: clinicId,
        branch_name: data.branch_name,
        branch_code: data.branch_code || null,
        address: data.address || null,
        settings: { google_maps_url: mapsUrl },
        phone: data.phone || null,
        email: data.email || null,
        doctor_id: data.doctor_id || null,
        is_active: true,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['wizard-branches', clinicId] });
      toast.success('Branch created successfully');
      resetForm();
      onSaved?.();
    },
    onError: (error: any) => {
      const msg =
        error?.code === '23505' || String(error?.message || '').includes('clinic_branches_clinic_code_uidx')
          ? 'This branch code is already in use. Please choose a different code.'
          : error?.message || 'Failed to create branch';
      toast.error(msg);
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<NewBranchData> & { is_active?: boolean } }) => {
      const mapsUrl = data.google_maps_url?.trim() || null;
      const { error } = await supabase
        .from('clinic_branches')
        .update({
          branch_name: data.branch_name,
          branch_code: data.branch_code || null,
          address: data.address || null,
          settings: {
            ...(editingBranch?.settings || {}),
            google_maps_url: mapsUrl,
          },
          phone: data.phone || null,
          email: data.email || null,
          doctor_id: data.doctor_id || null,
          is_active: data.is_active,
        })
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['wizard-branches', clinicId] });
      toast.success('Branch updated successfully');
      resetForm();
      onSaved?.();
    },
    onError: (error: any) => {
      const msg =
        error?.code === '23505' || String(error?.message || '').includes('clinic_branches_clinic_code_uidx')
          ? 'This branch code is already in use. Please choose a different code.'
          : error?.message || 'Failed to update branch';
      toast.error(msg);
    },
  });

  const resetForm = () => {
    setFormData({
      branch_name: '',
      branch_code: '',
      address: '',
      google_maps_url: '',
      phone: '',
      email: '',
      doctor_id: '',
    });
    setEditingBranch(null);
    setIsDialogOpen(false);
  };

  const handleEdit = (branch: any) => {
    setEditingBranch(branch);
    setFormData({
      branch_name: branch.branch_name || '',
      branch_code: branch.branch_code || '',
      address: branch.address || '',
      google_maps_url: branch.google_maps_url || branch.settings?.google_maps_url || '',
      phone: branch.phone || '',
      email: branch.email || '',
      doctor_id: branch.doctor_id || '',
    });
    setIsDialogOpen(true);
  };

  const handleSubmit = () => {
    if (!formData.branch_name.trim()) {
      toast.error('Branch name is required');
      return;
    }

    if (editingBranch) {
      updateMutation.mutate({ id: editingBranch.id, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  const handleToggleActive = (branch: any) => {
    updateMutation.mutate({
      id: branch.id,
      data: { ...branch, is_active: !branch.is_active },
    });
  };

  const activeBranches = branches.filter((b: any) => b.is_active);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-lg">Clinic Branches</CardTitle>
              <CardDescription>
                Manage your clinic locations. At least one active branch is required.
              </CardDescription>
            </div>
            <Button onClick={() => setIsDialogOpen(true)}>
              <Plus className="h-4 w-4 mr-2" />
              Add Branch
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : branches.length === 0 ? (
            <div className="text-center py-8">
              <MapPin className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <h3 className="font-medium mb-2">No Branches Yet</h3>
              <p className="text-sm text-muted-foreground mb-4">
                Add your first branch to continue
              </p>
              <Button onClick={() => setIsDialogOpen(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Add First Branch
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              {branches.map((branch: any) => (
                <div
                  key={branch.id}
                  className="flex items-center justify-between p-4 rounded-lg border"
                >
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                      <MapPin className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{branch.branch_name}</span>
                        {branch.branch_code && (
                          <Badge variant="outline" className="font-mono text-xs">
                            {branch.branch_code}
                          </Badge>
                        )}
                        <Badge variant={branch.is_active ? 'default' : 'secondary'}>
                          {branch.is_active ? 'Active' : 'Inactive'}
                        </Badge>
                      </div>
                      {branch.address && (
                        <p className="text-sm text-muted-foreground">{branch.address}</p>
                      )}
                      {(branch.google_maps_url || branch.settings?.google_maps_url) && (
                        <a
                          href={branch.google_maps_url || branch.settings?.google_maps_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center text-xs text-primary hover:underline gap-1 mt-0.5"
                        >
                          <ExternalLink className="h-3 w-3" />
                          Google Maps
                        </a>
                      )}
                      {branch.doctor && (
                        <div className="flex items-center gap-1 text-sm text-muted-foreground mt-1">
                          <Stethoscope className="h-3 w-3" />
                          <span>{branch.doctor.full_name}</span>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 gap-1.5 text-xs bg-background"
                      onClick={() => setRoomsBranch(branch)}
                      title="Manage rooms and service areas for this branch"
                    >
                      <DoorOpen className="h-3.5 w-3.5 text-primary" />
                      Rooms ({branchRooms.filter((r: any) => r.branch_id === branch.id).length})
                    </Button>
                    <Switch
                      checked={branch.is_active}
                      onCheckedChange={() => handleToggleActive(branch)}
                    />
                    <Button variant="ghost" size="icon" onClick={() => handleEdit(branch)}>
                      <Edit2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeBranches.length === 0 && branches.length > 0 && (
            <div className="mt-4 p-3 bg-amber-50 border border-amber-200 rounded-lg">
              <p className="text-sm text-amber-800">
                ⚠️ You need at least one active branch to proceed.
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Add/Edit Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingBranch ? 'Edit Branch' : 'Add New Branch'}</DialogTitle>
            <DialogDescription>
              {editingBranch ? 'Update branch details' : 'Create a new branch location'}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="branch_name">Branch Name *</Label>
              <Input
                id="branch_name"
                value={formData.branch_name}
                onChange={(e) => setFormData({ ...formData, branch_name: e.target.value })}
                placeholder="Main Branch"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="branch_code">Branch Code</Label>
              <Input
                id="branch_code"
                value={formData.branch_code}
                onChange={(e) => setFormData({ ...formData, branch_code: e.target.value })}
                placeholder="MAIN"
              />
            </div>

            {/* Doctor Assignment */}
            <div className="space-y-2">
              <Label className="flex items-center gap-2">
                <Stethoscope className="h-4 w-4" />
                Assigned Doctor
              </Label>
              <Select
                value={formData.doctor_id || 'none'}
                onValueChange={(value) => setFormData({ ...formData, doctor_id: value === 'none' ? '' : value })}
              >
                <SelectTrigger>
                  {loadingDoctors ? (
                    <div className="flex items-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Loading doctors...
                    </div>
                  ) : (
                    <SelectValue placeholder="Select a doctor (optional)" />
                  )}
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No doctor assigned</SelectItem>
                  {clinicDoctors?.map((doctor) => (
                    <SelectItem key={doctor.user_id} value={doctor.user_id}>
                      <div className="flex items-center gap-2">
                        <span>{doctor.profiles?.full_name || 'Unknown'}</span>
                        {doctor.specialization && doctor.specialization.length > 0 && (
                          <span className="text-muted-foreground text-xs">
                            ({doctor.specialization.slice(0, 2).join(', ')})
                          </span>
                        )}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {clinicDoctors?.length === 0 && !loadingDoctors && (
                <p className="text-xs text-muted-foreground">
                  No doctors available. Add doctors in the Doctors step.
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="address">Address</Label>
              <Input
                id="address"
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                placeholder="123 Medical Street"
              />
            </div>
            <GoogleMapsLocationField
              id="google_maps_url"
              value={formData.google_maps_url || ''}
              onChange={(val) => setFormData({ ...formData, google_maps_url: val })}
              addressContext={formData.address || formData.branch_name}
              label="Branch Google Maps Location URL"
              placeholder="https://maps.google.com/?q=... or https://maps.app.goo.gl/..."
              helperText="Sent in WhatsApp appointment confirmations so patients can navigate directly."
            />
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="phone">Phone</Label>
                <Input
                  id="phone"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  placeholder="+91 9876543210"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="branch@clinic.com"
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={resetForm}>
              Cancel
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={createMutation.isPending || updateMutation.isPending}
            >
              {(createMutation.isPending || updateMutation.isPending) && (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              )}
              {editingBranch ? 'Update' : 'Create'} Branch
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <BranchRoomsDialog
        open={!!roomsBranch}
        onOpenChange={(open) => !open && setRoomsBranch(null)}
        branch={roomsBranch}
        clinicId={clinicId}
      />
    </div>
  );
}
