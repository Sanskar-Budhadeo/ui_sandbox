import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { SortableTableHead } from '@/components/ui/sortable-table-head';
import { useTableSort } from '@/hooks/useTableSort';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { DataPagination } from '@/components/ui/data-pagination';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator } from '@/components/ui/dropdown-menu';
import { Building2, Users, MapPin, Edit, Eye, Plus, Loader2, Search, Crown, ShieldOff, UserPlus, Settings2, AlertTriangle, Download, FileSpreadsheet, History, RotateCcw, Trash2, MoreHorizontal } from 'lucide-react';
import { toast } from 'sonner';
import { ClinicLogoUpload } from '@/shared/components/clinic/ClinicLogoUpload';
import { ClinicCreationWizard } from '@/admin/components/ClinicCreationWizard';
import { AssignClinicOwnerDialog } from '@/admin/components/AssignClinicOwnerDialog';
import { AddDoctorDialog } from '@/admin/components/AddDoctorDialog';
import { ClinicHistoryTemplateDialog } from '@/admin/components/ClinicHistoryTemplateDialog';
import { ClinicSetupHistoryDialog } from '@/admin/components/ClinicSetupHistoryDialog';
import { ResetOnboardingDialog } from '@/admin/components/ResetOnboardingDialog';
import { ClinicResetPanel } from '@/admin/components/ClinicResetPanel';
import { DeleteClinicDialog } from '@/admin/components/DeleteClinicDialog';
import { PatientCustomFieldsManager } from '@/admin/components/PatientCustomFieldsManager';
import { exportClinicMastersWorkbook, exportLiveClinicsWorkbook } from '@/admin/lib/clinicMastersExport';

import { BranchModeCard } from '@/components/clinic/BranchModeCard';
import { TaxModeCard } from '@/components/clinic/TaxModeCard';

export default function AdminClinicManagement() {
  const queryClient = useQueryClient();
  const [exportingClinicsList, setExportingClinicsList] = useState(false);
  const [historyTplClinic, setHistoryTplClinic] = useState<{ id: string; name: string } | null>(null);
  const [exportingMastersFor, setExportingMastersFor] = useState<string | null>(null);

  /** Live-clinic list — the starting point when picking a training reference clinic. */
  const handleDownloadClinicsList = async () => {
    setExportingClinicsList(true);
    try {
      const count = await exportLiveClinicsWorkbook();
      toast.success(`Downloaded ${count} live clinic(s)`);
    } catch (e: any) {
      toast.error(e?.message || 'Could not download the clinic list');
    } finally {
      setExportingClinicsList(false);
    }
  };

  /** Every master of one clinic, one sheet each — usable as a training template. */
  const handleDownloadMasters = async (clinicId: string, clinicName: string) => {
    setExportingMastersFor(clinicId);
    const toastId = toast.loading(`Collecting masters for ${clinicName}...`);
    try {
      const result = await exportClinicMastersWorkbook(clinicId, clinicName, (label) => {
        toast.loading(`Exporting ${label}...`, { id: toastId });
      });
      toast.success(
        `${clinicName}: ${result.sheets} master sheet(s), ${result.totalRows} row(s) exported`,
        { id: toastId },
      );
    } catch (e: any) {
      toast.error(e?.message || 'Could not export this clinic\'s masters', { id: toastId });
    } finally {
      setExportingMastersFor(null);
    }
  };
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [selectedClinic, setSelectedClinic] = useState<any>(null);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isViewDialogOpen, setIsViewDialogOpen] = useState(false);
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [setupClinicId, setSetupClinicId] = useState<string | null>(null);
  const [historyClinic, setHistoryClinic] = useState<{ id: string; name: string } | null>(null);
  const [dataReset, setDataReset] = useState<{ id: string; mode: 'masters' | 'patients' } | null>(null);
  const [resetClinicState, setResetClinicState] = useState<{ id: string; name: string } | null>(null);
  const [deleteClinicState, setDeleteClinicState] = useState<{ id: string; name: string; code: string } | null>(null);
  const [isAddDoctorToClinicOpen, setIsAddDoctorToClinicOpen] = useState(false);
  const [ownerDialogState, setOwnerDialogState] = useState<{
    open: boolean;
    doctor: any;
    mode: 'assign' | 'remove';
  }>({ open: false, doctor: null, mode: 'assign' });
  const [editFormData, setEditFormData] = useState({
    clinic_name: '',
    address: '',
    phone: '',
    email: '',
    clinic_logo_url: null as string | null,
    slug: '',
    custom_domain: '',
    portal_variant: 'clinic',
    custom_domain_verified_at: null as string | null,
  });

  // Reset page when search changes
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery]);

  // Fetch all clinics
  const { data: clinics, isLoading } = useQuery({
    queryKey: ['admin-clinics'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('clinics')
        .select(`
          *,
          doctor_profiles(count),
          owner_profiles:doctor_profiles!clinic_id(user_id, is_clinic_owner)
        `)
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      return data;
    },
  });

  // Fetch doctors for selected clinic
  const { data: clinicDoctors } = useQuery({
    queryKey: ['admin-clinic-doctors', selectedClinic?.id],
    queryFn: async () => {
      if (!selectedClinic?.id) return [];
      
      const { data, error } = await supabase
        .from('doctor_profiles')
        .select(`
          *,
          profile:profiles!doctor_profiles_user_id_fkey(
            full_name,
            email,
            phone,
            avatar_url
          )
        `)
        .eq('clinic_id', selectedClinic.id);
      
      if (error) throw error;
      return data;
    },
    enabled: !!selectedClinic?.id,
  });

  // Update clinic mutation
  const updateClinicMutation = useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: any }) => {
      const { error: clinicError } = await supabase
        .from('clinics')
        .update({
          ...updates,
          updated_at: new Date().toISOString(),
        })
        .eq('id', id);

      if (clinicError) throw clinicError;

      // Sync to all doctor_profiles in this clinic
      const { error: syncError } = await supabase
        .from('doctor_profiles')
        .update({
          clinic_address: updates.address,
          clinic_logo_url: updates.clinic_logo_url,
          clinic_name: updates.clinic_name,
          updated_at: new Date().toISOString(),
        })
        .eq('clinic_id', id);

      if (syncError) throw syncError;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-clinics'] });
      toast.success('Clinic updated successfully');
      setIsEditDialogOpen(false);
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to update clinic');
    },
  });

  const handleEditClinic = (clinic: any) => {
    setSelectedClinic(clinic);
    setEditFormData({
      clinic_name: clinic.clinic_name,
      address: clinic.address || '',
      phone: clinic.phone || '',
      email: clinic.email || '',
      clinic_logo_url: clinic.clinic_logo_url,
      slug: clinic.slug || '',
      custom_domain: clinic.custom_domain || '',
      portal_variant: clinic.portal_variant || 'clinic',
      custom_domain_verified_at: clinic.custom_domain_verified_at || null,
    });
    setIsEditDialogOpen(true);
  };

  const handleViewClinic = (clinic: any) => {
    setSelectedClinic(clinic);
    setIsViewDialogOpen(true);
  };

  const handleSaveClinic = () => {
    if (!selectedClinic?.id) return;
    const slug = editFormData.slug.trim().toLowerCase() || null;
    const customDomain = editFormData.custom_domain.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '') || null;

    if (slug && !/^[a-z0-9-]+$/.test(slug)) {
      toast.error('Slug can only contain lowercase letters, numbers and hyphens');
      return;
    }
    if (customDomain && !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(customDomain)) {
      toast.error('Enter a valid domain, e.g. portal.smithderma.com');
      return;
    }

    // Changing the domain resets verification — DNS + TLS must be re-checked.
    const domainChanged = customDomain !== (selectedClinic.custom_domain || null);

    updateClinicMutation.mutate({
      id: selectedClinic.id,
      updates: {
        ...editFormData,
        slug,
        custom_domain: customDomain,
        custom_domain_verified_at: domainChanged ? null : editFormData.custom_domain_verified_at,
      },
    });
  };

  // Toggle clinic active status
  const toggleClinicStatusMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) => {
      const { error } = await supabase
        .from('clinics')
        .update({ is_active: isActive, updated_at: new Date().toISOString() })
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-clinics'] });
      toast.success('Clinic status updated');
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to update status');
    },
  });

  const filteredClinics = clinics?.filter(clinic =>
    clinic.clinic_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    clinic.clinic_code.toLowerCase().includes(searchQuery.toLowerCase())
  ) || [];

  const { sortedData: sortedClinics, sortColumn, sortDirection, handleSort } = useTableSort(filteredClinics);

  // Pagination
  const paginatedClinics = sortedClinics.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  return (
    <div className="space-y-6">
      {/* Header with Search and Add Button */}
      <div className="flex items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search clinics..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={handleDownloadClinicsList} disabled={exportingClinicsList}>
            {exportingClinicsList ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Download className="h-4 w-4 mr-2" />
            )}
            Live clinics list
          </Button>
          <Button onClick={() => setIsAddDialogOpen(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Add Clinic
          </Button>
        </div>
      </div>

      {/* Clinics Table */}
      <Card>
        <CardHeader>
          <CardTitle>All Clinics ({filteredClinics.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : paginatedClinics.length > 0 ? (
            <>
              <div className="w-full rounded-md border overflow-x-auto">
                <Table className="w-full table-auto text-xs">
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <SortableTableHead column="clinic_name" sortColumn={sortColumn} sortDirection={sortDirection} onSort={handleSort} className="py-2.5 px-3">Clinic</SortableTableHead>
                      <SortableTableHead column="clinic_code" sortColumn={sortColumn} sortDirection={sortDirection} onSort={handleSort} className="py-2.5 px-2">Code</SortableTableHead>
                      <TableHead className="py-2.5 px-2">Address</TableHead>
                      <TableHead className="py-2.5 px-2">Contact</TableHead>
                      <TableHead className="py-2.5 px-2">Doctors</TableHead>
                      <SortableTableHead column="is_active" sortColumn={sortColumn} sortDirection={sortDirection} onSort={handleSort} className="py-2.5 px-2">Status</SortableTableHead>
                      <TableHead className="text-right py-2.5 px-3">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginatedClinics.map((clinic) => (
                      <TableRow key={clinic.id} className="hover:bg-muted/40">
                        <TableCell className="py-2 px-3">
                          <div className="flex items-center gap-2">
                            {clinic.clinic_logo_url ? (
                              <img
                                src={clinic.clinic_logo_url}
                                alt={clinic.clinic_name}
                                className="h-8 w-8 rounded-md object-cover shrink-0"
                              />
                            ) : (
                              <div className="h-8 w-8 rounded-md bg-muted flex items-center justify-center shrink-0">
                                <Building2 className="h-4 w-4 text-muted-foreground" />
                              </div>
                            )}
                            <div className="flex flex-col min-w-0">
                              <span className="font-medium truncate max-w-[150px]" title={clinic.clinic_name}>{clinic.clinic_name}</span>
                              {!(clinic as any).owner_profiles?.some((d: any) => d.is_clinic_owner) && (
                                <Badge className="w-fit mt-0.5 text-[9px] px-1 py-0 bg-amber-100 text-amber-800 border-amber-200 hover:bg-amber-100">
                                  <AlertTriangle className="h-2.5 w-2.5 mr-0.5" />
                                  No Owner
                                </Badge>
                              )}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="py-2 px-2 whitespace-nowrap">
                          <div className="flex flex-col items-start gap-0.5">
                            <Badge variant="outline" className="text-[11px] px-1.5 py-0 font-mono">{clinic.clinic_code}</Badge>
                            {(clinic as any).branch_mode === 'multi' && (
                              <Badge variant="secondary" className="text-[9px] px-1 py-0">Multi-branch</Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="py-2 px-2 max-w-[150px]">
                          {clinic.address ? (
                            <div className="flex items-start gap-1">
                              <MapPin className="h-3 w-3 mt-0.5 text-muted-foreground shrink-0" />
                              <span className="text-[11px] text-muted-foreground truncate" title={clinic.address}>
                                {clinic.address}
                              </span>
                            </div>
                          ) : (
                            <span className="text-muted-foreground text-xs">-</span>
                          )}
                        </TableCell>
                        <TableCell className="py-2 px-2 text-[11px] max-w-[140px]">
                          {clinic.phone && <div className="truncate"><span className="text-[9px] text-muted-foreground mr-0.5 font-mono">MOB:</span>{clinic.phone}</div>}
                          {clinic.email && <div className="text-muted-foreground truncate" title={clinic.email}>{clinic.email}</div>}
                        </TableCell>
                        <TableCell className="py-2 px-2 whitespace-nowrap">
                          <Badge variant="secondary" className="text-[11px] px-1.5 py-0">
                            <Users className="h-3 w-3 mr-1" />
                            {clinic.doctor_profiles?.[0]?.count || 0}
                          </Badge>
                        </TableCell>
                        <TableCell className="py-2 px-2 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <Switch
                              checked={clinic.is_active}
                              className="scale-90"
                              onCheckedChange={(checked) => 
                                toggleClinicStatusMutation.mutate({ id: clinic.id, isActive: checked })
                              }
                              disabled={toggleClinicStatusMutation.isPending}
                            />
                            <span className={clinic.is_active ? 'text-green-600 text-xs font-medium' : 'text-muted-foreground text-xs'}>
                              {clinic.is_active ? 'Active' : 'Inactive'}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="py-2 px-3 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1">
                            {(() => {
                              const s = (clinic as any).settings;
                              const settingsIncomplete = !s || (typeof s === 'object' && Object.keys(s).length === 0);
                              return (
                                <>
                                  <Button
                                    variant="default"
                                    size="sm"
                                    className="h-7 px-2 text-[11px]"
                                    onClick={() => setSetupClinicId(clinic.id)}
                                    title={settingsIncomplete ? "Continue Setup" : "Modify Setup"}
                                  >
                                    <Settings2 className="h-3 w-3 mr-1" />
                                    {settingsIncomplete ? 'Setup' : 'Modify setup'}
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-7 w-7"
                                    onClick={() => handleEditClinic(clinic)}
                                    title="Edit Clinic"
                                  >
                                    <Edit className="h-3.5 w-3.5" />
                                  </Button>
                                  <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                      <Button variant="ghost" size="icon" className="h-7 w-7" title="More options">
                                        <MoreHorizontal className="h-3.5 w-3.5" />
                                        <span className="sr-only">Actions</span>
                                      </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="end" className="w-48 bg-popover z-50">
                                      <DropdownMenuItem onClick={() => handleViewClinic(clinic)}>
                                        <Eye className="h-4 w-4 mr-2" />
                                        View Details
                                      </DropdownMenuItem>
                                      <DropdownMenuItem onClick={() => setSetupClinicId(clinic.id)}>
                                        <Settings2 className="h-4 w-4 mr-2" />
                                        {settingsIncomplete ? 'Launch Setup' : 'Modify Setup'}
                                      </DropdownMenuItem>
                                      <DropdownMenuItem onClick={() => setHistoryClinic({ id: clinic.id, name: clinic.clinic_name })}>
                                        <History className="h-4 w-4 mr-2" />
                                        Setup History
                                      </DropdownMenuItem>
                                      <DropdownMenuItem onClick={() => setHistoryTplClinic({ id: clinic.id, name: clinic.clinic_name })}>
                                        <FileSpreadsheet className="h-4 w-4 mr-2" />
                                        Patient History Template
                                      </DropdownMenuItem>
                                      <DropdownMenuItem 
                                        disabled={exportingMastersFor === clinic.id}
                                        onClick={() => handleDownloadMasters(clinic.id, clinic.clinic_name)}
                                      >
                                        {exportingMastersFor === clinic.id ? (
                                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                        ) : (
                                          <FileSpreadsheet className="h-4 w-4 mr-2" />
                                        )}
                                        Download Masters
                                      </DropdownMenuItem>
                                      <DropdownMenuSeparator />
                                      <DropdownMenuItem 
                                        className="text-amber-600 focus:text-amber-600 cursor-pointer"
                                        onClick={() => setResetClinicState({ id: clinic.id, name: clinic.clinic_name })}
                                      >
                                        <RotateCcw className="h-4 w-4 mr-2" />
                                        Reset Onboarding
                                      </DropdownMenuItem>
                                      <DropdownMenuItem
                                        className="text-amber-600 focus:text-amber-600 cursor-pointer"
                                        onClick={() => setDataReset({ id: clinic.id, mode: 'masters' })}
                                      >
                                        <RotateCcw className="h-4 w-4 mr-2" />
                                        Reset Masters
                                      </DropdownMenuItem>
                                      <DropdownMenuItem
                                        className="text-destructive focus:text-destructive cursor-pointer"
                                        onClick={() => setDataReset({ id: clinic.id, mode: 'patients' })}
                                      >
                                        <Users className="h-4 w-4 mr-2" />
                                        Reset Patients
                                      </DropdownMenuItem>
                                      <DropdownMenuItem 
                                        className="text-destructive focus:text-destructive cursor-pointer"
                                        onClick={() => setDeleteClinicState({ id: clinic.id, name: clinic.clinic_name, code: clinic.clinic_code })}
                                        disabled={!clinic.is_active}
                                      >
                                        <ShieldOff className="h-4 w-4 mr-2" />
                                        Deactivate Clinic
                                      </DropdownMenuItem>
                                    </DropdownMenuContent>
                                  </DropdownMenu>
                                </>
                              );
                            })()}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              
              <DataPagination
                currentPage={currentPage}
                totalItems={filteredClinics.length}
                pageSize={pageSize}
                onPageChange={setCurrentPage}
                onPageSizeChange={(size) => {
                  setPageSize(size);
                  setCurrentPage(1);
                }}
              />
            </>
          ) : (
            <div className="text-center py-12">
              <Building2 className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <p className="text-muted-foreground">No clinics found</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Edit Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Clinic</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <ClinicLogoUpload
              logoUrl={editFormData.clinic_logo_url}
              onLogoUrlChange={(url) => setEditFormData({ ...editFormData, clinic_logo_url: url })}
            />
            <div className="space-y-2">
              <Label>Clinic Name</Label>
              <Input
                value={editFormData.clinic_name}
                onChange={(e) => setEditFormData({ ...editFormData, clinic_name: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Address</Label>
              <Textarea
                value={editFormData.address}
                onChange={(e) => setEditFormData({ ...editFormData, address: e.target.value })}
                rows={3}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Phone</Label>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-muted-foreground px-2 py-2 border rounded-md bg-muted/40 shrink-0">+91</span>
                  <Input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    value={(editFormData.phone || '').replace(/^\+91/, '').replace(/\D/g, '').slice(0, 10)}
                    onChange={(e) => setEditFormData({ ...editFormData, phone: e.target.value.replace(/\D/g, '').slice(0, 10) })}
                    placeholder="9876543210"
                  />
                </div>
                {editFormData.phone && editFormData.phone.replace(/^\+91/, '').replace(/\D/g, '').length !== 10 && (
                  <p className="text-[11px] text-destructive">Phone number must be exactly 10 digits</p>
                )}
              </div>
              <div className="space-y-2">
                <Label>Email</Label>
                <Input
                  type="email"
                  value={editFormData.email}
                  onChange={(e) => setEditFormData({ ...editFormData, email: e.target.value })}
                />
              </div>
            </div>

            {/* Clinic-owned address (subdomain slug + custom domain) */}
            <div className="rounded-lg border border-border p-4 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-body-sm font-medium">Clinic address (domain)</p>
                {editFormData.custom_domain ? (
                  editFormData.custom_domain_verified_at ? (
                    <Badge variant="default">Verified</Badge>
                  ) : (
                    <Badge variant="secondary">Awaiting DNS verification</Badge>
                  )
                ) : (
                  <Badge variant="outline">Platform address</Badge>
                )}
              </div>
              <p className="text-body-xs text-muted-foreground">
                Only accounts belonging to this clinic can sign in on these addresses. Everyone else is
                signed out with “This account does not belong to {editFormData.clinic_name || 'this clinic'}”.
              </p>
              <div className="space-y-2">
                <Label>Subdomain slug</Label>
                <Input
                  value={editFormData.slug}
                  placeholder="smithderma"
                  onChange={(e) => setEditFormData({ ...editFormData, slug: e.target.value })}
                />
                <p className="text-body-xs text-muted-foreground">
                  Reachable at{' '}
                  <span className="font-mono">
                    {(editFormData.slug || 'slug').trim().toLowerCase()}.example.com
                  </span>
                </p>
              </div>
              <div className="space-y-2">
                <Label>Own domain</Label>
                <Input
                  value={editFormData.custom_domain}
                  placeholder="portal.smithderma.com"
                  onChange={(e) => setEditFormData({ ...editFormData, custom_domain: e.target.value })}
                />
                <p className="text-body-xs text-muted-foreground">
                  Point a CNAME at the portal host, add the domain in the host panel, and allow it in
                  Supabase Auth redirect URLs. Saving a new domain clears verification.
                </p>
              </div>
              <div className="space-y-2">
                <Label>Portal variant</Label>
                <Input
                  value={editFormData.portal_variant}
                  placeholder="clinic"
                  onChange={(e) => setEditFormData({ ...editFormData, portal_variant: e.target.value })}
                />
              </div>
              {editFormData.custom_domain && !editFormData.custom_domain_verified_at && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setEditFormData({
                      ...editFormData,
                      custom_domain_verified_at: new Date().toISOString(),
                    })
                  }
                >
                  Mark domain verified
                </Button>
              )}
            </div>
            {selectedClinic?.id && (
              <div className="rounded-lg border border-border p-4">
                <p className="text-body-sm font-medium mb-3">Branch Mode</p>
                <BranchModeCard clinicId={selectedClinic.id} withCard={false} />
                <div className="border-t border-border pt-3 mt-3"><TaxModeCard clinicId={selectedClinic.id} withCard={false} /></div>
              </div>
            )}
            {selectedClinic?.id && (
              <div className="rounded-lg border border-border p-4">
                <p className="text-body-sm font-medium mb-1">Patient registry — custom fields</p>
                <p className="text-body-xs text-muted-foreground mb-3">
                  Standard fields (month, patient ID, name, phone, email, date of birth, gender, language,
                  address, occupation, reference, medical conditions, allergies) are always present. Add extras
                  this clinic asked for below.
                </p>
                <PatientCustomFieldsManager clinicId={selectedClinic.id} withCard={false} />
              </div>
            )}

          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsEditDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSaveClinic} disabled={updateClinicMutation.isPending}>
              {updateClinicMutation.isPending ? 'Saving...' : 'Save Changes'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* View Dialog */}
      <Dialog open={isViewDialogOpen} onOpenChange={setIsViewDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{selectedClinic?.clinic_name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-6 py-4">
            <div className="flex items-start gap-4">
              {selectedClinic?.clinic_logo_url ? (
                <img
                  src={selectedClinic.clinic_logo_url}
                  alt={selectedClinic.clinic_name}
                  className="h-20 w-20 rounded-lg object-cover"
                />
              ) : (
                <div className="h-20 w-20 rounded-lg bg-muted flex items-center justify-center">
                  <Building2 className="h-10 w-10 text-muted-foreground" />
                </div>
              )}
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <Badge variant="outline">{selectedClinic?.clinic_code}</Badge>
                  <Badge className={selectedClinic?.is_active ? 'bg-green-100 text-green-800' : 'bg-muted'}>
                    {selectedClinic?.is_active ? 'Active' : 'Inactive'}
                  </Badge>
                </div>
                {selectedClinic?.address && (
                  <p className="text-sm text-muted-foreground flex items-start gap-1">
                    <MapPin className="h-4 w-4 shrink-0" />
                    {selectedClinic.address}
                  </p>
                )}
              </div>
            </div>

            <div>
              <h4 className="font-semibold mb-3">Doctors ({clinicDoctors?.length || 0})</h4>
              <div className="grid gap-3">
                {clinicDoctors?.map((doctor: any) => {
                  const currentOwner = clinicDoctors.find((d: any) => d.is_clinic_owner);
                  return (
                    <div key={doctor.id} className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg">
                      <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center text-sm font-medium">
                        {doctor.profile?.full_name?.charAt(0) || 'D'}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium">{doctor.profile?.full_name || 'Unknown'}</p>
                        <p className="text-sm text-muted-foreground truncate">{doctor.profile?.email}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {doctor.is_clinic_owner ? (
                          <>
                            <Badge variant="secondary" className="gap-1">
                              <Crown className="h-3 w-3" />
                              Owner
                            </Badge>
                            <Button
                              variant="outline"
                              size="sm"
                              className="text-destructive hover:text-destructive"
                              onClick={() => setOwnerDialogState({
                                open: true,
                                doctor: {
                                  user_id: doctor.user_id,
                                  full_name: doctor.profile?.full_name || 'Unknown',
                                  email: doctor.profile?.email || '',
                                  is_clinic_owner: true,
                                },
                                mode: 'remove',
                              })}
                            >
                              <ShieldOff className="h-3.5 w-3.5 mr-1" />
                              Remove Owner
                            </Button>
                          </>
                        ) : (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setOwnerDialogState({
                              open: true,
                              doctor: {
                                user_id: doctor.user_id,
                                full_name: doctor.profile?.full_name || 'Unknown',
                                email: doctor.profile?.email || '',
                                is_clinic_owner: false,
                              },
                              mode: 'assign',
                            })}
                          >
                            <Crown className="h-3.5 w-3.5 mr-1" />
                            Make Owner
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
                {(!clinicDoctors || clinicDoctors.length === 0) && (
                  <div className="text-center py-4 space-y-2">
                    <p className="text-muted-foreground text-sm">No doctors in this clinic</p>
                    <p className="text-muted-foreground text-xs">Add doctors first, then assign one as owner</p>
                  </div>
                )}
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => {
                    setIsViewDialogOpen(false);
                    setIsAddDoctorToClinicOpen(true);
                  }}
                >
                  <UserPlus className="h-4 w-4 mr-2" />
                  Add Doctor to This Clinic
                </Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Assign/Remove Owner Dialog */}
      {ownerDialogState.doctor && selectedClinic && (
        <AssignClinicOwnerDialog
          open={ownerDialogState.open}
          onOpenChange={(open) => setOwnerDialogState(prev => ({ ...prev, open }))}
          clinicId={selectedClinic.id}
          clinicName={selectedClinic.clinic_name}
          doctor={ownerDialogState.doctor}
          currentOwner={
            clinicDoctors?.find((d: any) => d.is_clinic_owner)
              ? {
                  user_id: clinicDoctors.find((d: any) => d.is_clinic_owner).user_id,
                  full_name: clinicDoctors.find((d: any) => d.is_clinic_owner).profile?.full_name || 'Unknown',
                }
              : null
          }
          mode={ownerDialogState.mode}
          onSuccess={() => {
            queryClient.invalidateQueries({ queryKey: ['admin-clinic-doctors', selectedClinic.id] });
          }}
        />
      )}

      {/* Add Doctor to Clinic Dialog */}
      <AddDoctorDialog
        open={isAddDoctorToClinicOpen}
        onOpenChange={setIsAddDoctorToClinicOpen}
        preselectedClinicId={selectedClinic?.id}
      />

      {/* Add Clinic Wizard */}
      <ClinicCreationWizard open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen} />

      {/* Setup Wizard for existing clinic */}
      <ClinicCreationWizard
        open={!!setupClinicId}
        onOpenChange={(open) => { if (!open) setSetupClinicId(null); }}
        editClinicId={setupClinicId}
      />

      {/* Setup history */}
      <ClinicSetupHistoryDialog
        open={!!historyClinic}
        onOpenChange={(open) => { if (!open) setHistoryClinic(null); }}
        clinicId={historyClinic?.id ?? null}
        clinicName={historyClinic?.name ?? null}
      />

      {dataReset && (
        <ClinicResetPanel
          key={`${dataReset.id}-${dataReset.mode}`}
          fixedClinicId={dataReset.id}
          dialogOnly
          initialMode={dataReset.mode}
          onDone={() => setDataReset(null)}
        />
      )}

      {/* Reset Onboarding Session Dialog */}
      {resetClinicState && (
        <ResetOnboardingDialog
          open={!!resetClinicState}
          onOpenChange={(open) => { if (!open) setResetClinicState(null); }}
          clinicId={resetClinicState.id}
          clinicName={resetClinicState.name}
          onSuccess={() => {
            setSetupClinicId(resetClinicState.id);
          }}
        />
      )}

      {/* Deactivate Clinic Dialog */}
      {deleteClinicState && (
        <DeleteClinicDialog
          open={!!deleteClinicState}
          onOpenChange={(open) => { if (!open) setDeleteClinicState(null); }}
          clinicId={deleteClinicState.id}
          clinicName={deleteClinicState.name}
          clinicCode={deleteClinicState.code}
          onSuccess={() => {
            queryClient.invalidateQueries({ queryKey: ['admin-clinics'] });
          }}
        />
      )}

    <ClinicHistoryTemplateDialog clinic={historyTplClinic} onClose={() => setHistoryTplClinic(null)} />
    </div>
  );
}
