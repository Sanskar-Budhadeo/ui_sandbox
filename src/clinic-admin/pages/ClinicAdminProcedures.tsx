import React, { useState, useEffect, useMemo } from 'react';
import { useTablePagination } from '@/hooks/useTablePagination';
import { DataPagination } from '@/components/ui/data-pagination';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { useClinicAdminHeaderActions } from '../hooks/useClinicAdminHeaderActions';
import { supabase } from '@/integrations/supabase/client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useToast } from '@/hooks/use-toast';
import { useLookupValues } from '@/hooks/useLookupValues';
import { BackfillTaxButton } from '../components/BackfillTaxButton';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { SortableTableHead } from '@/components/ui/sortable-table-head';
import { useTableSort } from '@/hooks/useTableSort';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import {
  Search, Plus, Clock, Loader2, Eye, EyeOff, Trash2, Edit, ScanLine, Upload, Settings2, GitMerge,
} from 'lucide-react';
import { BulkUploadDialog } from '@/components/bulk-upload';
import { ProcedureContentBulkDialog } from '../components/procedure-bulk/ProcedureContentBulkDialog';
import { StandardMastersImportDialog } from '@/components/standard-masters/StandardMastersLibrary';
import { MasterEmptyState } from '../components/masters/MasterEmptyState';
import { ProcedureFormPage } from '../components/procedure-form/ProcedureFormPage';
import { ProcedureConfigDialog } from '../components/ProcedureConfigDialog';
import { ServiceBranchMappingDialog } from '../components/procedure-bulk/ServiceBranchMappingDialog';
import {
  BRANCH_TEMPLATE_COLUMN,
  resolveProcedureBranches,
  applyProcedureBranchAvailability,
  type ClinicBranchRef,
} from '@/lib/services/branchImportHelper';

interface ClinicProcedureRow {
  id: string;
  doctor_id: string;
  procedure_name: string;
  procedure_description: string | null;
  procedure_category: string;
  procedure_type_id: string | null;
  treatment_category_id: string | null;
  duration_minutes: number;
  base_price: number;
  precautions: any[];
  pre_procedure_instructions: any[];
  post_procedure_instructions: any[];
  patient_instructions: string | null;
  requires_scan: boolean | null;
  scan_type: string | null;
  is_active: boolean;
  follow_up_schedule: any;
  created_at: string;
  updated_at: string;
}

interface DoctorOption {
  user_id: string;
  full_name: string;
  specialization: string[] | null;
}

export interface ClinicAdminProceduresProps {
  embedded?: boolean;
}

export default function ClinicAdminProcedures({ embedded = false }: ClinicAdminProceduresProps = {}) {
  const { clinicId } = useClinicAdminAuth();
  const { setActions, clearActions } = useClinicAdminHeaderActions();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const { data: scanTypes = [] } = useLookupValues('scan_type');

  const [showForm, setShowForm] = useState(false);
  const [editingProcedure, setEditingProcedure] = useState<ClinicProcedureRow | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [scanFilter, setScanFilter] = useState('all');
  const [showBulkUpload, setShowBulkUpload] = useState(false);
  const [showBranchMap, setShowBranchMap] = useState(false);
  const [showContentBulk, setShowContentBulk] = useState(false);
  const [showStandards, setShowStandards] = useState(false);
  const [configureProcedure, setConfigureProcedure] = useState<ClinicProcedureRow | null>(null);
  const [dupDialogOpen, setDupDialogOpen] = useState(false);
  const [dupGroups, setDupGroups] = useState<[string, ClinicProcedureRow[]][]>([]);
  const [keepMap, setKeepMap] = useState<Map<string, string>>(new Map());
  const [isRemovingDups, setIsRemovingDups] = useState(false);
  // Fetch clinic doctors
  const { data: doctors = [] } = useQuery({
    queryKey: ['clinic-doctors', clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase
        .from('doctor_profiles')
        .select('user_id, specialization, profiles!doctor_profiles_user_id_fkey(full_name)')
        .eq('clinic_id', clinicId);
      if (error) throw error;
      return (data || []).map((d: any) => ({
        user_id: d.user_id,
        full_name: d.profiles?.full_name || 'Unknown Doctor',
        specialization: d.specialization,
      })) as DoctorOption[];
    },
    enabled: !!clinicId,
  });

  // Fetch treatment categories
  const { data: treatmentCategories = [] } = useQuery({
    queryKey: ['treatment-categories', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase
        .from('treatment_categories')
        .select('*')
        .eq('is_active', true).or(`clinic_id.eq.${clinicId},clinic_id.is.null`)
        .order('display_order');
      if (error) throw error;
      return data || [];
    },
  });

  const { data: clinicBranches = [] } = useQuery({
    queryKey: ['clinic-branches-refs', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase
        .from('clinic_branches')
        .select('id, branch_name, branch_code')
        .eq('clinic_id', clinicId)
        .eq('is_active', true)
        .is('deleted_at', null);
      if (error) throw error;
      return (data || []) as ClinicBranchRef[];
    },
  });

  // Fetch all clinic procedures
  const { data: procedures = [], isLoading } = useQuery({
    queryKey: ['clinic-admin-procedures', clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const doctorIds = doctors.map(d => d.user_id);
      if (doctorIds.length === 0) return [];
      const { data, error } = await supabase
        .from('clinic_procedures')
        .select('*')
        .eq('clinic_id', clinicId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data || []) as ClinicProcedureRow[];
    },
    enabled: !!clinicId && doctors.length > 0,
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('clinic_procedures').update({ is_active: false }).eq('id', id).eq('clinic_id', clinicId || '00000000-0000-0000-0000-000000000000');
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clinic-admin-procedures'] });
      toast({ title: 'Procedure Deactivated' });
      setDeleteId(null);
    },
  });

  const toggleActiveMutation = useMutation({
    mutationFn: async ({ id, is_active }: { id: string; is_active: boolean }) => {
      const { error } = await supabase.from('clinic_procedures').update({ is_active }).eq('id', id).eq('clinic_id', clinicId || '00000000-0000-0000-0000-000000000000');
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['clinic-admin-procedures'] }),
  });

  const handleFindDuplicates = () => {
    const groups = new Map<string, ClinicProcedureRow[]>();
    (procedures || []).forEach(p => {
      const key = p.procedure_name.toLowerCase().trim();
      groups.set(key, [...(groups.get(key) || []), p]);
    });
    const dupes = [...groups.entries()].filter(([, v]) => v.length > 1);
    if (dupes.length === 0) {
      toast({ title: 'No Duplicates Found', description: 'All procedure names are unique.' });
      return;
    }
    const defaultKeep = new Map<string, string>();
    dupes.forEach(([key, group]) => defaultKeep.set(key, group[0].id));
    setKeepMap(defaultKeep);
    setDupGroups(dupes);
    setDupDialogOpen(true);
  };

  const handleRemoveDuplicates = async () => {
    setIsRemovingDups(true);
    try {
      const idsToDelete: string[] = [];
      dupGroups.forEach(([key, group]) => {
        const keepId = keepMap.get(key);
        group.forEach(p => { if (p.id !== keepId) idsToDelete.push(p.id); });
      });
      if (idsToDelete.length === 0) { setDupDialogOpen(false); return; }
      const { error } = await supabase.from('clinic_procedures').delete().eq('clinic_id', clinicId || '00000000-0000-0000-0000-000000000000').in('id', idsToDelete);
      if (error) throw error;
      toast({ title: 'Duplicates Removed', description: `Deleted ${idsToDelete.length} duplicate procedure(s).` });
      queryClient.invalidateQueries({ queryKey: ['clinic-admin-procedures'] });
      setDupDialogOpen(false);
    } catch (err: any) {
      toast({ title: 'Error', description: err.message || 'Failed to remove duplicates', variant: 'destructive' });
    } finally {
      setIsRemovingDups(false);
    }
  };

  const openBulkUpload = () => {
    if (!clinicId) {
      toast({
        title: 'No clinic selected',
        description: 'Please select or configure a clinic before uploading procedures.',
        variant: 'destructive',
      });
      return;
    }
    setShowBulkUpload(true);
  };

  // Header actions (suppressed when embedded inside Optimized Masters Hub so buttons do not duplicate)
  useEffect(() => {
    if (embedded) {
      clearActions();
      return () => clearActions();
    }
    if (!showForm) {
      setActions(
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => setShowStandards(true)}><Plus className="h-4 w-4 mr-1" />Load standard masters</Button>
          <Button size="sm" variant="outline" onClick={() => setShowContentBulk(true)}>
            <Upload className="h-4 w-4 mr-1" /> Bulk forms & care
          </Button>
          <Button size="sm" variant="outline" onClick={openBulkUpload}>
            <Upload className="h-4 w-4 mr-1" /> Bulk Upload
          </Button>
          <Button size="sm" onClick={() => { setEditingProcedure(null); setShowForm(true); }}>
            <Plus className="h-4 w-4 mr-1" /> Add Procedure
          </Button>
        </div>
      );
    } else {
      clearActions();
    }
    return () => clearActions();
  }, [showForm, embedded, setActions, clearActions]);

  const getDoctorName = (doctorId: string) => doctors.find(d => d.user_id === doctorId)?.full_name || 'Unknown';

  // Filtering
  const filtered = useMemo(() => {
    return procedures.filter(p => {
      if (searchTerm && !p.procedure_name.toLowerCase().includes(searchTerm.toLowerCase())) return false;
      if (categoryFilter !== 'all' && p.procedure_category !== categoryFilter) return false;
      if (scanFilter === 'scan' && !p.requires_scan) return false;
      if (scanFilter === 'no-scan' && p.requires_scan) return false;
      return true;
    });
  }, [procedures, searchTerm, categoryFilter, scanFilter]);

  const uniqueCategories = useMemo(() => [...new Set(procedures.map(p => p.procedure_category))], [procedures]);

  const { sortedData: sortedFiltered, sortColumn, sortDirection, handleSort } = useTableSort(filtered);
  const { paginatedData: paginatedProcs, currentPage, pageSize, totalItems, setCurrentPage, setPageSize: handlePageSizeChange } = useTablePagination(sortedFiltered);

  // ─── Show full-page form ───────────────────────────────
  if (showForm) {
    return (
      <ProcedureFormPage
        clinicId={clinicId!}
        doctors={doctors.map(d => ({ user_id: d.user_id, full_name: d.full_name }))}
        treatmentCategories={treatmentCategories}
        editingProcedure={editingProcedure}
        onClose={() => { setShowForm(false); setEditingProcedure(null); }}
        onSaved={(_id, saved) => { if (saved) setEditingProcedure(saved); }}
      />
    );
  }

  // ─── List view ─────────────────────────────────────────
  return (
    <div className="space-y-4">
      {embedded ? (
        <div className="rounded-xl border border-stone-200 bg-white p-3.5 space-y-3 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-600 pointer-events-none" />
              <Input
                placeholder="Search procedures..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className="pl-9 h-9 bg-[#FCFCFB] border-stone-200"
              />
            </div>
            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger className="w-[165px] h-9 bg-[#FCFCFB] border-stone-200">
                <SelectValue placeholder="Category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Categories</SelectItem>
                {uniqueCategories.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={scanFilter} onValueChange={setScanFilter}>
              <SelectTrigger className="w-[140px] h-9 bg-[#FCFCFB] border-stone-200">
                <SelectValue placeholder="Scan" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                <SelectItem value="scan">Requires Scan</SelectItem>
                <SelectItem value="no-scan">No Scan</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-stone-200/80">
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => setShowStandards(true)} className="h-8 border-stone-200 bg-[#FCFCFB] text-slate-700 hover:bg-stone-100">
                <Plus className="h-3.5 w-3.5 mr-1" /> Load standard masters
              </Button>
              <Button variant="outline" size="sm" onClick={handleFindDuplicates} className="h-8 border-stone-200 bg-[#FCFCFB] text-slate-700 hover:bg-stone-100">
                <GitMerge className="h-3.5 w-3.5 mr-1" /> Find Duplicates
              </Button>
              <Button variant="outline" size="sm" onClick={() => setShowContentBulk(true)} className="h-8 border-stone-200 bg-[#FCFCFB] text-slate-700 hover:bg-stone-100">
                <Upload className="h-3.5 w-3.5 mr-1" /> Bulk forms & care
              </Button>
              <Button variant="outline" size="sm" onClick={openBulkUpload} className="h-8 border-stone-200 bg-[#FCFCFB] text-slate-700 hover:bg-stone-100">
                <Upload className="h-3.5 w-3.5 mr-1" /> Bulk Upload
              </Button>
              <Button variant="outline" size="sm" onClick={() => setShowBranchMap(true)} className="h-8 border-stone-200 bg-[#FCFCFB] text-slate-700 hover:bg-stone-100">
                <GitMerge className="h-3.5 w-3.5 mr-1" /> Branch Mapping
              </Button>
            </div>

            <Button size="sm" onClick={() => { setEditingProcedure(null); setShowForm(true); }} className="h-8 px-3 bg-slate-900 text-white hover:bg-slate-800">
              <Plus className="h-4 w-4 mr-1" /> Add Procedure
            </Button>
          </div>
        </div>
      ) : (
        <>
          {/* Inline Actions + Filters */}
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={handleFindDuplicates}>
                <GitMerge className="h-4 w-4 mr-1" /> Find Duplicates
              </Button>
              <Button size="sm" variant="outline" onClick={() => setShowContentBulk(true)}>
                <Upload className="h-4 w-4 mr-1" /> Bulk forms & care
              </Button>
              <Button variant="outline" size="sm" onClick={openBulkUpload}>
                <Upload className="h-4 w-4 mr-1" /> Bulk Upload
              </Button>
              <Button variant="outline" size="sm" onClick={() => setShowBranchMap(true)}>
                <GitMerge className="h-4 w-4 mr-1" /> Branch Mapping
              </Button>
              <Button size="sm" onClick={() => { setEditingProcedure(null); setShowForm(true); }}>
                <Plus className="h-4 w-4 mr-1" /> Add Procedure
              </Button>
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Search procedures..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} className="pl-9" />
            </div>
            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger className="w-[160px]"><SelectValue placeholder="Category" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Categories</SelectItem>
                {uniqueCategories.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={scanFilter} onValueChange={setScanFilter}>
              <SelectTrigger className="w-[140px]"><SelectValue placeholder="Scan" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                <SelectItem value="scan">Requires Scan</SelectItem>
                <SelectItem value="no-scan">No Scan</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </>
      )}

      {/* Stats */}
      <div className="flex gap-4 text-sm text-muted-foreground">
        <span>{filtered.length} procedure{filtered.length !== 1 ? 's' : ''}</span>
        <span>•</span>
        <span>{filtered.filter(p => p.is_active).length} active</span>
        <span>•</span>
        <span>{filtered.filter(p => p.requires_scan).length} with scan</span>
      </div>

      {/* Zero-price warning: these services would bill at ₹0.00 on an invoice */}
      {(() => {
        const zeroPriced = filtered.filter(p => p.is_active && !((p.base_price || 0) > 0));
        if (zeroPriced.length === 0) return null;
        return (
          <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm">
            <p className="font-medium text-destructive">
              {zeroPriced.length} active service{zeroPriced.length !== 1 ? 's' : ''} have no price set
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              These will appear as ₹0.00 on invoices until a base price is added:{' '}
              {zeroPriced.slice(0, 6).map(p => p.procedure_name).join(', ')}
              {zeroPriced.length > 6 ? ` +${zeroPriced.length - 6} more` : ''}
            </p>
          </div>
        );
      })()}



      {/* Grid */}
      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : filtered.length === 0 ? (
        <MasterEmptyState
          icon={ScanLine}
          title="No procedures found"
          description="Add your clinic's procedures with pricing, duration, and scan requirements."
          onAdd={() => { setEditingProcedure(null); setShowForm(true); }}
          onBulkUpload={openBulkUpload}
          addLabel="Add Procedure"
        />
      ) : (
        <>
        <div className="border rounded-lg overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <SortableTableHead column="procedure_name" sortColumn={sortColumn} sortDirection={sortDirection} onSort={handleSort} className="min-w-[140px]">Name</SortableTableHead>
                <SortableTableHead column="procedure_category" sortColumn={sortColumn} sortDirection={sortDirection} onSort={handleSort}>Category</SortableTableHead>
                <SortableTableHead column="doctor_id" sortColumn={sortColumn} sortDirection={sortDirection} onSort={handleSort}>Doctor</SortableTableHead>
                <SortableTableHead column="duration_minutes" sortColumn={sortColumn} sortDirection={sortDirection} onSort={handleSort} className="text-right">Duration</SortableTableHead>
                <SortableTableHead column="base_price" sortColumn={sortColumn} sortDirection={sortDirection} onSort={handleSort} className="text-right">Base Price</SortableTableHead>
                <TableHead className="text-right">Discount</TableHead>
                <TableHead>Tax</TableHead>
                <SortableTableHead column="is_active" sortColumn={sortColumn} sortDirection={sortDirection} onSort={handleSort}>Status</SortableTableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedProcs.map(proc => {
                const discountType = (proc as any).discount_type;
                const discountValue = (proc as any).discount_value || 0;
                const taxType = (proc as any).tax_type;
                const basePrice = proc.base_price || 0;
                let effectivePrice = basePrice;
                let discountLabel = '—';
                if (discountType === 'percentage' && discountValue > 0) {
                  discountLabel = `${discountValue}%`;
                  effectivePrice = basePrice * (1 - discountValue / 100);
                } else if (discountType === 'amount' && discountValue > 0) {
                  discountLabel = `₹${discountValue}`;
                  effectivePrice = Math.max(0, basePrice - discountValue);
                }

                return (
                  <TableRow key={proc.id} className={!proc.is_active ? 'opacity-50' : ''}>
                    <TableCell>
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{proc.procedure_name}</p>
                        {proc.procedure_description && (
                          <p className="text-xs text-muted-foreground line-clamp-1">{proc.procedure_description}</p>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary" className="text-xs">{proc.procedure_category}</Badge>
                    </TableCell>
                    <TableCell className="text-sm">{getDoctorName(proc.doctor_id)}</TableCell>
                    <TableCell className="text-right text-sm">{proc.duration_minutes} min</TableCell>
                    <TableCell className="text-right">
                      <div>
                        {basePrice > 0 ? (
                          <span className="text-sm font-medium">₹{basePrice.toLocaleString()}</span>
                        ) : (
                          <Badge variant="destructive" className="text-[10px]">No price set</Badge>
                        )}
                        {discountValue > 0 && basePrice > 0 && (
                          <p className="text-xs text-muted-foreground">Eff: ₹{Math.round(effectivePrice).toLocaleString()}</p>
                        )}
                      </div>
                    </TableCell>

                    <TableCell className="text-right text-sm">{discountLabel}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {(proc as any).gst_percent != null ? `${(proc as any).gst_percent}%` : (taxType || 'Default')}
                      {(proc as any).gst_percent == 18 && !(proc as any).hsn_code && (
                        <span className="ml-1 text-[10px] text-amber-600">(default)</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant={proc.is_active ? 'default' : 'outline'} className="text-xs">
                        {proc.is_active ? 'Active' : 'Inactive'}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end gap-1">
                        <BackfillTaxButton
                          masterType="procedure"
                          masterId={proc.id}
                          masterName={proc.procedure_name}
                          gstPercent={(proc as any).gst_percent}
                        />
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => { setEditingProcedure(proc); setShowForm(true); }}>
                          <Edit className="h-3.5 w-3.5" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setConfigureProcedure(proc)}>
                          <Settings2 className="h-3.5 w-3.5" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-7 w-7"
                          onClick={() => toggleActiveMutation.mutate({ id: proc.id, is_active: !proc.is_active })}
                        >
                          {proc.is_active ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                        </Button>
                        <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => setDeleteId(proc.id)}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
        <DataPagination currentPage={currentPage} totalItems={totalItems} pageSize={pageSize} onPageChange={setCurrentPage} onPageSizeChange={handlePageSizeChange} />
        </>
      )}

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Deactivate Procedure?</AlertDialogTitle>
            <AlertDialogDescription>This will mark the procedure as inactive. It can be reactivated later.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => deleteId && deleteMutation.mutate(deleteId)}>Deactivate</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <ProcedureContentBulkDialog open={showContentBulk} onClose={() => setShowContentBulk(false)} clinicId={clinicId} />
      {clinicId && <StandardMastersImportDialog open={showStandards} onOpenChange={setShowStandards} clinicId={clinicId} onImported={() => queryClient.invalidateQueries({ queryKey: ['clinic-admin-procedures'] })} />}
      {clinicId && <ServiceBranchMappingDialog open={showBranchMap} onClose={() => setShowBranchMap(false)} clinicId={clinicId} onDone={() => queryClient.invalidateQueries({ queryKey: ['procedure-branch-availability'] })} />}
      {/* Bulk Upload */}
      {clinicId && (
        <BulkUploadDialog
          open={showBulkUpload}
          onClose={() => setShowBulkUpload(false)}
          entityType="procedure"
          clinicId={clinicId}
          branchId={null}
          onComplete={() => {
            queryClient.invalidateQueries({ queryKey: ['clinic-admin-procedures'] });
            queryClient.invalidateQueries({ queryKey: ['treatment-categories', clinicId] });
          }}
          enableSmartCategoryMapping
          categoryTableName="treatment_categories"
          categoryColumns={{ category: 'Category', subcategory: 'Subcategory' }}
          templateColumns={[
            { templateColumn: 'Procedure Name', required: true, description: 'Name of the procedure' },
            { templateColumn: 'Category', required: true, description: 'Parent treatment category e.g. Skin, Hair, Body' },
            { templateColumn: 'Subcategory', required: false, description: 'Child category e.g. Fractional CO2' },
            { templateColumn: 'Duration (minutes)', required: true, description: 'Duration in minutes' },
            { templateColumn: 'Base Price', required: false, description: 'Price in INR' },
            { templateColumn: 'Discount Type', required: false, description: '"percentage" or "amount"' },
            { templateColumn: 'Discount Value', required: false, description: 'e.g. 10' },
            { templateColumn: 'Tax Type', required: false, description: 'e.g. GST_18, GST_12' },
            { templateColumn: 'Description', required: false },
            { templateColumn: 'Sessions Required', required: false, description: 'e.g. 1, 3, 6' },
            { templateColumn: 'Machine Used', required: false, description: 'e.g. CO2 Laser' },
            { templateColumn: 'Before/After Required', required: false, description: '"yes" or "no"' },
            { templateColumn: 'Analysis Type', required: false, description: 'skin_facial, hair, targeted_skin, body, none' },
            { templateColumn: 'Contraindications', required: false, description: 'Semicolon-separated list' },
            { templateColumn: 'Requires Scan', required: false, description: 'Yes or No' },
            { templateColumn: 'Patient Instructions', required: false },
            BRANCH_TEMPLATE_COLUMN,
          ]}
          validateRow={(row, idx) => {
            if (!row['Procedure Name']?.trim()) return { row: idx, status: 'error', message: 'Name required', data: row };
            if (!row['Category']?.trim()) return { row: idx, status: 'error', message: 'Category required', data: row };
            const dur = parseInt(row['Duration (minutes)']);
            if (!dur || dur < 5) return { row: idx, status: 'error', message: 'Duration must be ≥ 5 min', data: row };
            const branchRes = resolveProcedureBranches(row['Branches'], clinicBranches);
            if (branchRes.unknownTokens.length > 0) {
              return { row: idx, status: 'error', message: `Unknown branch(es): ${branchRes.unknownTokens.join(', ')}`, data: row };
            }
            const dt = row['Discount Type']?.toString().trim().toLowerCase();
            if (dt && dt !== 'percentage' && dt !== 'amount') return { row: idx, status: 'warning', message: 'Discount Type should be "percentage" or "amount"', data: row };
            return { row: idx, status: 'valid', data: row };
          }}
          checkDuplicates={async (rows) => {
            const doctorIds = doctors.map(d => d.user_id);
            if (doctorIds.length === 0) return [];
            const { data: existing } = await supabase
              .from('clinic_procedures')
              .select('id, procedure_name')
              .eq('clinic_id', clinicId)
              .eq('is_active', true);
            if (!existing || existing.length === 0) return [];
            const duplicates: import('@/components/bulk-upload/BulkUploadDialog').DuplicateMatch[] = [];
            for (const row of rows) {
              const name = row['Procedure Name']?.toString().trim().toLowerCase();
              if (!name) continue;
              const match = existing.find((e: any) => e.procedure_name.toLowerCase() === name);
              if (match) {
                duplicates.push({ extractedValue: row['Procedure Name']?.toString().trim(), matchedId: match.id, matchedName: match.procedure_name, matchScore: 100, matchField: 'procedure_name' });
              }
            }
            return duplicates;
          }}
          importData={async (rows) => {
            let success = 0, failed = 0;
            const defaultDoctor = doctors[0]?.user_id;
            if (!defaultDoctor) throw new Error('No doctor found for this clinic.');

            // Fetch existing treatment categories
            const { data: existingCats } = await supabase
              .from('treatment_categories')
              .select('*')
              .or(`clinic_id.eq.${clinicId},clinic_id.is.null`)
              .eq('is_active', true);
            const catCache = [...(existingCats || [])];

            const resolveCategory = async (catName: string, subName: string | null): Promise<string | null> => {
              const catLower = catName.toLowerCase().trim();
              let parent = catCache.find(c => c.category_name.toLowerCase() === catLower && !c.parent_id);
              if (!parent) {
                const code = catLower.replace(/\s+/g, '_').toUpperCase().slice(0, 20);
                const { data } = await supabase.from('treatment_categories').insert({ clinic_id: clinicId, category_name: catName.trim(), category_code: code, parent_id: null, level: 0, display_order: catCache.filter(c => !c.parent_id).length }).select().single();
                if (!data) return null;
                parent = data;
                catCache.push(data);
              }
              if (!subName?.trim()) return parent.id;
              const subLower = subName.toLowerCase().trim();
              let sub = catCache.find(c => c.category_name.toLowerCase() === subLower && c.parent_id === parent!.id);
              if (!sub) {
                const code = subLower.replace(/\s+/g, '_').toUpperCase().slice(0, 20);
                const { data } = await supabase.from('treatment_categories').insert({ clinic_id: clinicId, category_name: subName.trim(), category_code: code, parent_id: parent.id, level: 1, display_order: catCache.filter(c => c.parent_id === parent!.id).length }).select().single();
                if (!data) return parent.id;
                sub = data;
                catCache.push(data);
              }
              return sub.id;
            };

            for (const row of rows) {
              try {
                const categoryName = row['Category']?.trim();
                const subcategoryName = row['Subcategory']?.trim() || null;
                const treatmentCategoryId = row.__category_id
                  || row.__subcategory_id
                  || (categoryName ? await resolveCategory(categoryName, subcategoryName) : null);
                const discountType = row['Discount Type']?.toString().trim().toLowerCase() || null;
                const discountValue = parseFloat(row['Discount Value']) || 0;
                const branchRes = resolveProcedureBranches(row['Branches'], clinicBranches);

                const { data: proc } = await supabase.from('clinic_procedures').insert({
                  clinic_id: clinicId,
                  procedure_name: row['Procedure Name'].trim(),
                  procedure_category: categoryName || 'Other',
                  treatment_category_id: treatmentCategoryId,
                  duration_minutes: parseInt(row['Duration (minutes)']) || 30,
                  base_price: parseFloat(row['Base Price']) || 0,
                  discount_type: discountType && ['percentage', 'amount'].includes(discountType) ? discountType : null,
                  discount_value: discountValue,
                  tax_type: row['Tax Type']?.toString().trim() || null,
                  procedure_description: row['Description'] || null,
                  requires_scan: row['Requires Scan']?.toLowerCase() === 'yes',
                  patient_instructions: row['Patient Instructions'] || null,
                  sessions_required: parseInt(row['Sessions Required']) || 1,
                  machine_used: row['Machine Used']?.trim() || null,
                  before_after_required: row['Before/After Required']?.toLowerCase() === 'yes',
                  analysis_type: row['Analysis Type']?.trim() || null,
                  contraindications: row['Contraindications']?.trim() ? row['Contraindications'].split(';').map((s: string) => s.trim()).filter(Boolean) : [],
                  doctor_id: defaultDoctor,
                  branch_availability_mode: branchRes.mode,
                  is_active: true,
                }).select('id').single();

                if (proc?.id) {
                  await supabase.from('procedure_doctor_assignments').insert({
                    procedure_id: proc.id,
                    doctor_id: defaultDoctor,
                    is_primary: true,
                  });
                  await applyProcedureBranchAvailability(supabase, clinicId, proc.id, branchRes.mode, branchRes.branchIds);
                }
                success++;
              } catch { failed++; }
            }
            return { success, failed };
          }}
        />
      )}

      {/* Procedure Config Dialog */}
      {clinicId && (
        <ProcedureConfigDialog
          procedure={configureProcedure}
          clinicId={clinicId}
          onClose={() => setConfigureProcedure(null)}
        />
      )}

      {/* Duplicate Review Dialog */}
      <Dialog open={dupDialogOpen} onOpenChange={setDupDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[85vh] flex flex-col">
          <DialogHeader>
            <DialogTitle>Review Duplicate Procedures ({dupGroups.length} groups)</DialogTitle>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto pr-2 space-y-4">
            {dupGroups.map(([key, group]) => (
              <div key={key} className="border rounded-lg p-4">
                <h4 className="font-medium text-sm mb-2 capitalize">{key} ({group.length} duplicates)</h4>
                <RadioGroup
                  value={keepMap.get(key) || ''}
                  onValueChange={(val) => setKeepMap(prev => new Map(prev).set(key, val))}
                >
                  <div className="space-y-2">
                    {group.map(p => (
                      <label key={p.id} className="flex items-center gap-3 p-2 rounded-md hover:bg-muted/50 cursor-pointer border border-transparent hover:border-border">
                        <RadioGroupItem value={p.id} />
                        <div className="flex-1 text-xs space-y-0.5">
                          <div className="font-medium">{p.procedure_name}</div>
                          <div className="text-muted-foreground">
                            Dr. {getDoctorName(p.doctor_id)} · ₹{(p.base_price || 0).toLocaleString()} · {p.duration_minutes}min · {p.procedure_category}
                          </div>
                        </div>
                        <Badge variant="outline" className="text-[10px]">
                          {p.is_active ? 'Active' : 'Inactive'}
                        </Badge>
                      </label>
                    ))}
                  </div>
                </RadioGroup>
              </div>
            ))}
          </div>
          <DialogFooter className="pt-4 border-t">
            <Button variant="outline" onClick={() => setDupDialogOpen(false)}>Cancel</Button>
            <Button
              variant="destructive"
              onClick={handleRemoveDuplicates}
              disabled={isRemovingDups}
            >
              {isRemovingDups && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}
              Remove {dupGroups.reduce((sum, [, g]) => sum + g.length - 1, 0)} Duplicates
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
