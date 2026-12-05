import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Switch } from '@/components/ui/switch';
import { Building2, Plus, Edit, MapPin, Phone, Clock, Users, LayoutGrid, List, DoorOpen, ExternalLink } from 'lucide-react';
import { toast } from 'sonner';
import { MasterBulkImportButton } from '@/components/bulk-upload';
import { BranchRoomsDialog } from './BranchRoomsDialog';
import { GoogleMapsLocationField } from '@/shared/components/location/GoogleMapsLocationField';
import { invalidateClinicState } from '@/lib/clinicStateInvalidation';
import { PatientLinksFields } from '@/shared/components/location/PatientLinksFields';
import { resolvePatientLinks, validPatientUrl, type PatientLinks } from '@/lib/supabase-shared/clinic-patient-links';

export interface BranchRecord {
  id: string;
  clinic_id?: string | null;
  doctor_id?: string | null;
  branch_name: string;
  branch_code: string;
  address?: string | null;
  google_maps_url?: string | null;
  city?: string | null;
  state?: string | null;
  phone?: string | null;
  email?: string | null;
  operating_hours?: any;
  is_active?: boolean;
  created_at?: string;
}

export interface BranchManagementModuleProps {
  clinicId?: string;
  doctorId?: string;
  showBulkImport?: boolean;
  manageWorkforceRoute?: (branchId: string) => string;
  subtitle?: string;
}

const EMPTY_FORM = { branch_name: '', branch_code: '', address: '', google_maps_url: '', phone: '', email: '', tax_mode: 'inherit', gstin: '', patient_links: {} as PatientLinks };

export const BranchManagementModule: React.FC<BranchManagementModuleProps> = ({
  clinicId,
  doctorId,
  showBulkImport = true,
  manageWorkforceRoute,
  subtitle = 'Manage clinic branches, operational status, and location details',
}) => {
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingBranch, setEditingBranch] = useState<BranchRecord | null>(null);
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('table');
  const [formData, setFormData] = useState({ ...EMPTY_FORM });

  const [roomsBranch, setRoomsBranch] = useState<BranchRecord | null>(null);

  const queryKey = ['clinic-branches', clinicId || doctorId || 'all'];

  // Fetch branches
  const { data: branches = [], isLoading, refetch } = useQuery<BranchRecord[]>({
    queryKey,
    queryFn: async () => {
      let query = supabase.from('clinic_branches').select('*') as any;

      if (clinicId) {
        query = query.eq('clinic_id', clinicId);
      } else if (doctorId) {
        query = query.eq('doctor_id', doctorId);
      }

      query = query.order('branch_name', { ascending: true });

      const { data, error } = await query;
      if (error) throw error;
      return (data || []) as BranchRecord[];
    },
    enabled: !!(clinicId || doctorId),
  });

  // Fetch rooms for all branches
  const { data: allBranchRooms = [] } = useQuery({
    queryKey: ['all-branch-rooms', clinicId || doctorId],
    queryFn: async () => {
      let query = supabase
        .from('clinic_resources')
        .select('id, branch_id, resource_name, is_available')
        .eq('resource_type', 'room');
      if (clinicId) {
        query = query.eq('clinic_id', clinicId);
      }
      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    },
    enabled: !!(clinicId || doctorId),
  });

  // Create/Update branch mutation
  const saveBranchMutation = useMutation({
    mutationFn: async (raw: typeof formData) => {
      const trimmedCode = raw.branch_code?.trim() || '';
      if (trimmedCode) {
        const duplicate = branches.find(
          (b: any) =>
            b.id !== editingBranch?.id &&
            b.branch_code &&
            b.branch_code.trim().toLowerCase() === trimmedCode.toLowerCase(),
        );
        if (duplicate) {
          throw new Error(`Branch code "${trimmedCode}" is already in use. Please choose a different code.`);
        }
      }
      for (const value of [raw.google_maps_url, ...Object.values(raw.patient_links)]) {
        if (value?.trim() && !validPatientUrl(value)) throw new Error('Enter a valid http:// or https:// patient link');
      }
      const { patient_links, ...columns } = raw;
      const mapsUrl = raw.google_maps_url.trim() || null;
      const branchData: Record<string, any> = {
        ...columns,
        branch_code: trimmedCode || columns.branch_code,
        google_maps_url: mapsUrl,
        gstin: raw.tax_mode === 'gst' ? raw.gstin.trim() || null : null,
        settings: {
          ...((editingBranch as any)?.settings || {}),
          google_maps_url: mapsUrl,
          patient_links,
        },
      };
      if (!clinicId) { delete branchData.tax_mode; delete branchData.gstin; }
      if (branchData.gstin && !/^[0-9]{2}[A-Z0-9]{13}$/.test(branchData.gstin)) throw new Error('Branch GSTIN must be 15 characters');
      if (editingBranch) {
        const { error } = await supabase
          .from('clinic_branches')
          .update(branchData as any)
          .eq('id', editingBranch.id);
        if (error) throw error;
      } else {
        const payload: Record<string, any> = { ...branchData };
        if (clinicId) payload.clinic_id = clinicId;
        if (doctorId) payload.doctor_id = doctorId;

        const { error } = await supabase
          .from('clinic_branches')
          .insert(payload as any);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      void invalidateClinicState(queryClient, clinicId, { includeBranches: true });
      toast.success(editingBranch ? 'Branch updated' : 'Branch created');
      handleCloseDialog();
    },
    onError: (error: any) => {
      const msg =
        error?.code === '23505' || String(error?.message || '').includes('clinic_branches_clinic_code_uidx')
          ? 'This branch code is already in use. Please choose a different code.'
          : error?.message || 'Failed to save branch';
      toast.error(msg);
    },
  });

  // Toggle branch status
  const toggleStatusMutation = useMutation({
    mutationFn: async ({ id, is_active }: { id: string; is_active: boolean }) => {
      const { error } = await supabase
        .from('clinic_branches')
        .update({ is_active } as any)
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      void invalidateClinicState(queryClient, clinicId, { includeBranches: true });
      toast.success('Branch status updated');
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to update branch status');
    },
  });

  const handleCloseDialog = () => {
    setIsDialogOpen(false);
    setEditingBranch(null);
    setFormData({ ...EMPTY_FORM });
  };

  const handleEdit = (branch: BranchRecord) => {
    setEditingBranch(branch);
    setFormData({
      branch_name: branch.branch_name,
      branch_code: branch.branch_code,
      address: branch.address || '',
      google_maps_url: branch.google_maps_url || (branch as any).settings?.google_maps_url || '',
      phone: branch.phone || '',
      email: branch.email || '',
      tax_mode: (branch as any).tax_mode || 'inherit',
      gstin: (branch as any).gstin || '',
      patient_links: resolvePatientLinks(branch as any, null),
    });
    setIsDialogOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    saveBranchMutation.mutate(formData);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  const activeCount = branches.filter((b) => b.is_active).length;
  const inactiveCount = branches.length - activeCount;

  return (
    <div className="space-y-6">
      {/* Header with Title and Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight">Branches</h2>
          <p className="text-xs text-muted-foreground mt-0.5">{subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* View mode toggle */}
          <div className="border rounded-md p-0.5 flex bg-muted/20">
            <Button
              size="sm"
              variant={viewMode === 'table' ? 'secondary' : 'ghost'}
              className="h-8 px-2.5"
              onClick={() => setViewMode('table')}
              title="Table View"
            >
              <List className="h-4 w-4" />
            </Button>
            <Button
              size="sm"
              variant={viewMode === 'cards' ? 'secondary' : 'ghost'}
              className="h-8 px-2.5"
              onClick={() => setViewMode('cards')}
              title="Grid View"
            >
              <LayoutGrid className="h-4 w-4" />
            </Button>
          </div>

          {showBulkImport && clinicId && (
            <MasterBulkImportButton
              entity="clinic_branch"
              clinicId={clinicId}
              onComplete={refetch}
              label="Bulk Import Branches"
            />
          )}

          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button size="sm" className="h-9">
                <Plus className="h-4 w-4 mr-1.5" />
                Add Branch
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-xl max-h-[90dvh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>{editingBranch ? 'Edit Branch' : 'Add New Branch'}</DialogTitle>
              </DialogHeader>

              <form onSubmit={handleSubmit} className="space-y-4 pt-2">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="branch_name">Branch Name *</Label>
                    <Input
                      id="branch_name"
                      value={formData.branch_name}
                      onChange={(e) => setFormData({ ...formData, branch_name: e.target.value })}
                      placeholder="e.g., Downtown Clinic"
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="branch_code">Branch Code *</Label>
                    <Input
                      id="branch_code"
                      value={formData.branch_code}
                      onChange={(e) => setFormData({ ...formData, branch_code: e.target.value.toUpperCase() })}
                      placeholder="e.g., DT001"
                      required
                      disabled={!!editingBranch}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="address">Address</Label>
                  <Input
                    id="address"
                    value={formData.address}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                    placeholder="Full street address"
                  />
                </div>

                <GoogleMapsLocationField
                  id="google_maps_url"
                  value={formData.google_maps_url}
                  onChange={(val) => setFormData({ ...formData, google_maps_url: val })}
                  addressContext={formData.address || formData.branch_name}
                  label="Branch Google Maps Location URL"
                  placeholder="https://maps.google.com/?q=... or https://maps.app.goo.gl/..."
                  helperText="Sent in WhatsApp appointment confirmations so patients navigate directly to this branch."
                />
                <PatientLinksFields value={formData.patient_links} prefix="branch-links"
                  onChange={patient_links => setFormData({ ...formData, patient_links })} />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="phone">Phone</Label>
                    <Input
                      id="phone"
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      placeholder="e.g., +1 234 567 8900"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="email">Email</Label>
                    <Input
                      id="email"
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      placeholder="branch@example.com"
                    />
                  </div>
                </div>

                {clinicId && (
                  <div className="space-y-3 rounded-md border border-border p-3">
                    <Label>Tax &amp; GST mode</Label>
                    <select
                      className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                      value={formData.tax_mode}
                      onChange={(e) => setFormData({ ...formData, tax_mode: e.target.value })}
                    >
                      <option value="inherit">Follow clinic setting</option>
                      <option value="gst">GST registered at this branch (Tax Invoice)</option>
                      <option value="none">No GST at this branch (Receipt)</option>
                    </select>
                    {formData.tax_mode === 'gst' && (
                      <Input
                        value={formData.gstin}
                        onChange={(e) => setFormData({ ...formData, gstin: e.target.value.toUpperCase() })}
                        placeholder="Branch GSTIN (leave blank to use clinic GSTIN)"
                        maxLength={15}
                      />
                    )}
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-4 border-t">
                  <Button type="button" variant="outline" onClick={handleCloseDialog}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={saveBranchMutation.isPending}>
                    {saveBranchMutation.isPending ? 'Saving...' : 'Save Branch'}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="flex items-center gap-3 p-4">
            <div className="p-2.5 rounded-lg bg-primary/10">
              <Building2 className="h-5 w-5 text-primary" />
            </div>
            <div>
              <p className="text-2xl font-bold">{branches.length}</p>
              <p className="text-xs text-muted-foreground">Total Branches</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 p-4">
            <div className="p-2.5 rounded-lg bg-emerald-500/10">
              <Building2 className="h-5 w-5 text-emerald-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-emerald-700 dark:text-emerald-400">{activeCount}</p>
              <p className="text-xs text-muted-foreground">Active Locations</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 p-4">
            <div className="p-2.5 rounded-lg bg-amber-500/10">
              <Building2 className="h-5 w-5 text-amber-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-amber-700 dark:text-amber-400">{inactiveCount}</p>
              <p className="text-xs text-muted-foreground">Inactive Locations</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Branches List / Cards */}
      {branches.length === 0 ? (
        <Card>
          <CardContent className="text-center py-12">
            <Building2 className="h-12 w-12 mx-auto text-muted-foreground/40 mb-3" />
            <p className="font-medium text-foreground">No branches found</p>
            <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
              Click &quot;Add Branch&quot; above to create a new branch or use the bulk import tool.
            </p>
          </CardContent>
        </Card>
      ) : viewMode === 'table' ? (
        <Card>
          <CardHeader className="py-4 px-6 border-b">
            <CardTitle className="text-base font-semibold">All Branches</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Branch Name</TableHead>
                  <TableHead>Code</TableHead>
                  <TableHead>Location</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead className="w-24 text-center">Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {branches.map((branch) => (
                  <TableRow key={branch.id}>
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-2">
                        <Building2 className="h-4 w-4 text-muted-foreground" />
                        <span>{branch.branch_name}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="font-mono text-xs">
                        {branch.branch_code}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {branch.address ? (
                        <div className="space-y-1">
                          <div className="flex items-start gap-1 text-xs text-muted-foreground max-w-xs truncate">
                            <MapPin className="h-3 w-3 mt-0.5 shrink-0" />
                            <span>
                              {branch.address}
                              {branch.city ? `, ${branch.city}` : ''}
                              {branch.state ? `, ${branch.state}` : ''}
                            </span>
                          </div>
                          {(branch.google_maps_url || (branch as any).settings?.google_maps_url) && (
                            <a
                              href={branch.google_maps_url || (branch as any).settings?.google_maps_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center text-[11px] text-primary hover:underline gap-1 pl-4"
                            >
                              <ExternalLink className="h-3 w-3" />
                              Google Maps
                            </a>
                          )}
                        </div>
                      ) : (branch.google_maps_url || (branch as any).settings?.google_maps_url) ? (
                        <a
                          href={branch.google_maps_url || (branch as any).settings?.google_maps_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center text-xs text-primary hover:underline gap-1"
                        >
                          <ExternalLink className="h-3 w-3" />
                          Google Maps Link
                        </a>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-xs">
                      {branch.phone && (
                        <div className="flex items-center gap-1">
                          <Phone className="h-3 w-3 text-muted-foreground" />
                          {branch.phone}
                        </div>
                      )}
                      {branch.email && <div className="text-muted-foreground">{branch.email}</div>}
                      {!branch.phone && !branch.email && <span className="text-muted-foreground">—</span>}
                    </TableCell>
                    <TableCell className="text-center">
                      <Switch
                        checked={branch.is_active ?? true}
                        onCheckedChange={(checked) =>
                          toggleStatusMutation.mutate({ id: branch.id, is_active: checked })
                        }
                      />
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setRoomsBranch(branch)}
                          className="h-8 gap-1 px-2 text-xs"
                          title="Manage rooms and service areas"
                        >
                          <DoorOpen className="h-3.5 w-3.5 text-primary" />
                          Rooms ({allBranchRooms.filter((r: any) => r.branch_id === branch.id).length})
                        </Button>
                        {manageWorkforceRoute && (
                          <Button size="sm" variant="ghost" asChild className="h-8 px-2 text-xs">
                            <Link to={manageWorkforceRoute(branch.id)}>
                              <Users className="h-3.5 w-3.5 mr-1" />
                              Workforce
                            </Link>
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleEdit(branch)}
                          className="h-8 w-8 p-0"
                          title="Edit branch"
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {branches.map((branch) => (
            <Card key={branch.id} className="hover:shadow-md transition-shadow">
              <CardContent className="p-5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-semibold text-base">{branch.branch_name}</h3>
                    {branch.branch_code && (
                      <p className="text-xs text-muted-foreground font-mono mt-0.5">Code: {branch.branch_code}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={branch.is_active ? 'default' : 'secondary'}>
                      {branch.is_active ? 'Active' : 'Inactive'}
                    </Badge>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleEdit(branch)}
                      className="h-8 w-8 p-0"
                    >
                      <Edit className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>

                <div className="mt-4 space-y-2">
                  {branch.address && (
                    <div className="flex items-start gap-2 text-xs text-muted-foreground">
                      <MapPin className="h-4 w-4 mt-0.5 shrink-0" />
                      <div>
                        <span>
                          {branch.address}
                          {branch.city ? `, ${branch.city}` : ''}
                          {branch.state ? `, ${branch.state}` : ''}
                        </span>
                        {(branch.google_maps_url || (branch as any).settings?.google_maps_url) && (
                          <div className="mt-1">
                            <a
                              href={branch.google_maps_url || (branch as any).settings?.google_maps_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center text-primary hover:underline gap-1 text-[11px]"
                            >
                              <ExternalLink className="h-3 w-3" />
                              View on Google Maps
                            </a>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                  {!branch.address && (branch.google_maps_url || (branch as any).settings?.google_maps_url) && (
                    <div className="flex items-center gap-2 text-xs">
                      <MapPin className="h-4 w-4 shrink-0 text-primary" />
                      <a
                        href={branch.google_maps_url || (branch as any).settings?.google_maps_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center text-primary hover:underline gap-1 text-[11px]"
                      >
                        <ExternalLink className="h-3 w-3" />
                        View on Google Maps
                      </a>
                    </div>
                  )}
                  {branch.phone && (
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Phone className="h-4 w-4" /> {branch.phone}
                    </div>
                  )}
                  {branch.operating_hours && (
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Clock className="h-4 w-4" />
                      <span>
                        {typeof branch.operating_hours === 'object'
                          ? JSON.stringify(branch.operating_hours).slice(0, 60) + '...'
                          : branch.operating_hours}
                      </span>
                    </div>
                  )}
                </div>

                <div className="mt-4 pt-3 border-t flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">Status:</span>
                    <Switch
                      checked={branch.is_active ?? true}
                      onCheckedChange={(checked) =>
                        toggleStatusMutation.mutate({ id: branch.id, is_active: checked })
                      }
                    />
                  </div>

                  <div className="flex items-center gap-1.5">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setRoomsBranch(branch)}
                      className="h-8 gap-1.5 text-xs"
                      title="Manage rooms and service areas"
                    >
                      <DoorOpen className="h-3.5 w-3.5 text-primary" />
                      Rooms ({allBranchRooms.filter((r: any) => r.branch_id === branch.id).length})
                    </Button>
                    {manageWorkforceRoute && (
                      <Button size="sm" variant="outline" asChild className="h-8 text-xs">
                        <Link to={manageWorkforceRoute(branch.id)}>
                          <Users className="h-3.5 w-3.5 mr-1" />
                          Workforce
                        </Link>
                      </Button>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <BranchRoomsDialog
        open={!!roomsBranch}
        onOpenChange={(open) => !open && setRoomsBranch(null)}
        branch={roomsBranch}
        clinicId={clinicId}
      />
    </div>
  );
};
