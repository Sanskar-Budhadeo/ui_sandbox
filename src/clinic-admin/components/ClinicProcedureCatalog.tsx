import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Search, IndianRupee, Clock, Plus, Pencil, Check, X, Settings2, FileSpreadsheet, Percent, GitMerge } from 'lucide-react';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { ScrollArea } from '@/components/ui/scroll-area';
import { ProcedureServicesEditor } from '@/shared/components/procedures/ProcedureServicesEditor';
import { ProcedureVsServiceExplainer } from '@/clinic-admin/components/onboarding/ProcedureVsServiceExplainer';

import { BulkUploadDialog } from '@/components/bulk-upload/BulkUploadDialog';
import type { ColumnMapping, ValidationResult } from '@/components/bulk-upload/BulkUploadDialog';

const PROCEDURE_COLUMNS: ColumnMapping[] = [
  { templateColumn: 'Procedure Name', required: true, description: 'e.g. Chemical Peel' },
  { templateColumn: 'Category', required: true, description: 'e.g. Dermatology, Cosmetic' },
  { templateColumn: 'Duration (mins)', required: false, description: 'e.g. 30' },
  { templateColumn: 'Price', required: false, description: 'Base price' },
  { templateColumn: 'Description', required: false, description: 'Brief description' },
  { templateColumn: 'Sessions Required', required: false, description: 'e.g. 1, 3, 6' },
  { templateColumn: 'Machine Used', required: false, description: 'e.g. CO2 Laser' },
  { templateColumn: 'Before/After Required', required: false, description: '"yes" or "no"' },
  { templateColumn: 'Analysis Type', required: false, description: 'skin_facial, hair, targeted_skin, body, none' },
  { templateColumn: 'Contraindications', required: false, description: 'Semicolon-separated list' },
];

function validateProcedureRow(row: Record<string, any>, rowIndex: number): ValidationResult {
  const name = String(row['Procedure Name'] || '').trim();
  const category = String(row['Category'] || '').trim();
  if (!name) return { row: rowIndex, status: 'error', message: 'Procedure Name is required', data: row };
  if (!category) return { row: rowIndex, status: 'error', message: 'Category is required', data: row };
  return { row: rowIndex, status: 'valid', data: row };
}

interface ClinicProcedureWithDoctor {
  id: string;
  procedure_name: string;
  procedure_category: string;
  base_price: number;
  duration_minutes: number;
  is_active: boolean;
  doctor_name?: string;
  treatment_category_name?: string;
  discount_type?: string | null;
  discount_value?: number | null;
}

interface ClinicProcedureCatalogProps {
  clinicId: string;
  branchId?: string | null;
}

export function ClinicProcedureCatalog({ clinicId, branchId }: ClinicProcedureCatalogProps) {
  const [search, setSearch] = useState('');
  const [servicesProc, setServicesProc] = useState<{ id: string; name: string } | null>(null);
  const [bulkUploadOpen, setBulkUploadOpen] = useState(false);
  const [bulkMode, setBulkMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkDiscountOpen, setBulkDiscountOpen] = useState(false);
  const [bulkDiscountType, setBulkDiscountType] = useState<string>('percentage');
  const [bulkDiscountValue, setBulkDiscountValue] = useState('');
  const [dupDialogOpen, setDupDialogOpen] = useState(false);
  const [dupGroups, setDupGroups] = useState<[string, ClinicProcedureWithDoctor[]][]>([]);
  const [keepMap, setKeepMap] = useState<Map<string, string>>(new Map());
  const [isRemovingDups, setIsRemovingDups] = useState(false);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: procedures, isLoading } = useQuery({
    queryKey: ['clinic-procedure-catalog', clinicId, branchId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data: doctors, error: docError } = await supabase
        .from('doctor_profiles')
        .select('user_id, clinic_name')
        .eq('clinic_id', clinicId);

      if (docError) throw docError;
      if (!doctors || doctors.length === 0) return [];

      const doctorIds = doctors.map((d) => d.user_id);

      const { data: procs, error: procError } = await supabase
        .from('clinic_procedures')
        .select('id, procedure_name, procedure_category, base_price, duration_minutes, is_active, doctor_id, treatment_category_id, discount_type, discount_value, treatment_categories(category_name)')
        .in('doctor_id', doctorIds).eq('clinic_id', clinicId)
        .order('procedure_name', { ascending: true });

      if (procError) throw procError;

      const { data: profiles } = await supabase
        .from('profiles')
        .select('id, full_name')
        .in('id', doctorIds);

      const nameMap = new Map(profiles?.map((p) => [p.id, p.full_name]) || []);

      return (procs || []).map((p: any) => ({
        ...p,
        doctor_name: nameMap.get(p.doctor_id) || 'Unknown',
        treatment_category_name: p.treatment_categories?.category_name || p.procedure_category,
      })) as ClinicProcedureWithDoctor[];
    },
    enabled: !!clinicId,
  });

  const toggleActiveMutation = useMutation({
    mutationFn: async ({ id, is_active }: { id: string; is_active: boolean }) => {
      const { error } = await supabase
        .from('clinic_procedures')
        .update({ is_active })
        .eq('id', id).eq('clinic_id', clinicId);
      if (error) throw error;
    },
    onSuccess: (_, { is_active }) => {
      queryClient.invalidateQueries({ queryKey: ['clinic-procedure-catalog', clinicId, branchId] });
      toast({
        title: is_active ? 'Procedure Activated' : 'Procedure Deactivated',
        description: `Procedure has been ${is_active ? 'activated' : 'deactivated'} successfully.`,
      });
    },
    onError: (error) => {
      toast({
        title: 'Update Failed',
        description: error instanceof Error ? error.message : 'Failed to update procedure',
        variant: 'destructive',
      });
    },
  });

  const updatePriceMutation = useMutation({
    mutationFn: async ({ id, base_price }: { id: string; base_price: number }) => {
      const { error } = await supabase
        .from('clinic_procedures')
        .update({ base_price })
        .eq('id', id).eq('clinic_id', clinicId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clinic-procedure-catalog', clinicId, branchId] });
      toast({ title: 'Price Updated', description: 'Procedure price has been updated.' });
    },
    onError: (error) => {
      toast({
        title: 'Update Failed',
        description: error instanceof Error ? error.message : 'Failed to update price',
        variant: 'destructive',
      });
    },
  });

  const bulkDiscountMutation = useMutation({
    mutationFn: async ({ ids, discount_type, discount_value }: { ids: string[]; discount_type: string; discount_value: number }) => {
      const { error } = await supabase
        .from('clinic_procedures')
        .update({ discount_type, discount_value })
        .in('id', ids).eq('clinic_id', clinicId);
      if (error) throw error;
    },
    onSuccess: (_, { ids }) => {
      queryClient.invalidateQueries({ queryKey: ['clinic-procedure-catalog', clinicId, branchId] });
      toast({
        title: 'Bulk Discount Applied',
        description: `Discount updated for ${ids.length} procedure(s).`,
      });
      setSelectedIds(new Set());
      setBulkMode(false);
      setBulkDiscountOpen(false);
      setBulkDiscountValue('');
    },
    onError: (error) => {
      toast({
        title: 'Bulk Update Failed',
        description: error instanceof Error ? error.message : 'Failed to update discounts',
        variant: 'destructive',
      });
    },
  });

  const filtered = (procedures || []).filter((p) =>
    p.procedure_name.toLowerCase().includes(search.toLowerCase()) ||
    p.procedure_category.toLowerCase().includes(search.toLowerCase()) ||
    (p.doctor_name || '').toLowerCase().includes(search.toLowerCase())
  );

  const activeProcedures = filtered.filter((p) => p.is_active);
  const inactiveProcedures = filtered.filter((p) => !p.is_active);

  const toggleSelect = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === filtered.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filtered.map(p => p.id)));
    }
  };

  const handleBulkDiscountSubmit = () => {
    const val = Number(bulkDiscountValue);
    if (isNaN(val) || val < 0) {
      toast({ title: 'Invalid value', description: 'Enter a valid discount value.', variant: 'destructive' });
      return;
    }
    if (bulkDiscountType === 'percentage' && val > 100) {
      toast({ title: 'Invalid value', description: 'Percentage cannot exceed 100.', variant: 'destructive' });
      return;
    }
    bulkDiscountMutation.mutate({
      ids: Array.from(selectedIds),
      discount_type: bulkDiscountType,
      discount_value: val,
    });
  };

  const handleFindDuplicates = () => {
    const groups = new Map<string, ClinicProcedureWithDoctor[]>();
    (procedures || []).forEach(p => {
      const key = p.procedure_name.toLowerCase().trim();
      groups.set(key, [...(groups.get(key) || []), p]);
    });
    const dupes = [...groups.entries()].filter(([, v]) => v.length > 1);
    if (dupes.length === 0) {
      toast({ title: 'No Duplicates Found', description: 'All procedure names are unique.' });
      return;
    }
    // Default keep: first entry in each group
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
      if (idsToDelete.length === 0) {
        toast({ title: 'Nothing to remove' });
        setDupDialogOpen(false);
        return;
      }
      const { error } = await supabase.from('clinic_procedures').delete().in('id', idsToDelete).eq('clinic_id', clinicId);
      if (error) throw error;
      toast({ title: 'Duplicates Removed', description: `Deleted ${idsToDelete.length} duplicate procedure(s).` });
      queryClient.invalidateQueries({ queryKey: ['clinic-procedure-catalog', clinicId, branchId] });
      setDupDialogOpen(false);
    } catch (err: any) {
      toast({ title: 'Error', description: err.message || 'Failed to remove duplicates', variant: 'destructive' });
    } finally {
      setIsRemovingDups(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <ProcedureVsServiceExplainer compact />

      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold">Procedure Catalog</h3>
          <p className="text-sm text-muted-foreground">
            All procedures configured by doctors in this clinic
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleFindDuplicates}>
            <GitMerge className="h-4 w-4 mr-1" />
            Find Duplicates
          </Button>
          <Button
            variant={bulkMode ? 'default' : 'outline'}
            size="sm"
            onClick={() => { setBulkMode(!bulkMode); setSelectedIds(new Set()); }}
          >
            <Percent className="h-4 w-4 mr-1" />
            {bulkMode ? 'Cancel Bulk' : 'Bulk Discount'}
          </Button>
          <Button variant="outline" size="sm" onClick={() => setBulkUploadOpen(true)}>
            <FileSpreadsheet className="h-4 w-4 mr-1" />
            Bulk Upload
          </Button>
          <Button size="sm" onClick={() => navigate('/clinic-admin/procedures')}>
            <Plus className="h-4 w-4 mr-1" />
            Add Procedure
          </Button>
        </div>
      </div>

      {/* Bulk selection toolbar */}
      {bulkMode && (
        <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50 border border-border">
          <Checkbox
            checked={filtered.length > 0 && selectedIds.size === filtered.length}
            onCheckedChange={toggleSelectAll}
            className="min-h-4 min-w-4 md:min-h-4 md:min-w-4"
          />
          <span className="text-sm text-muted-foreground">
            {selectedIds.size} of {filtered.length} selected
          </span>
          <div className="flex-1" />
          <Button
            size="sm"
            disabled={selectedIds.size === 0}
            onClick={() => setBulkDiscountOpen(true)}
          >
            <Percent className="h-3.5 w-3.5 mr-1" />
            Apply Discount ({selectedIds.size})
          </Button>
        </div>
      )}

      <div className="relative">
        <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search by name, category, or doctor..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      {filtered.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center space-y-3">
            <p className="text-muted-foreground">
              {procedures?.length === 0
                ? 'No procedures configured yet.'
                : 'No procedures match your search.'}
            </p>
            {procedures?.length === 0 && (
              <Button size="sm" onClick={() => navigate('/clinic-admin/procedures')}>
                <Plus className="h-4 w-4 mr-1" />
                Add First Procedure
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {activeProcedures.length > 0 && (
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              {activeProcedures.map((proc) => (
                <ProcedureCard
                  key={proc.id}
                  proc={proc}
                  onEdit={() => navigate('/clinic-admin/procedures')}
                  onToggle={(checked) => toggleActiveMutation.mutate({ id: proc.id, is_active: checked })}
                  isToggling={toggleActiveMutation.isPending}
                  onPriceUpdate={(price) => updatePriceMutation.mutate({ id: proc.id, base_price: price })}
                  onManageServices={() => setServicesProc({ id: proc.id, name: proc.procedure_name })}
                  bulkMode={bulkMode}
                  isSelected={selectedIds.has(proc.id)}
                  onToggleSelect={() => toggleSelect(proc.id)}
                />
              ))}
            </div>
          )}

          {inactiveProcedures.length > 0 && (
            <div>
              <p className="text-xs font-medium text-muted-foreground mb-2">
                Inactive ({inactiveProcedures.length})
              </p>
              <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3 opacity-60">
                {inactiveProcedures.map((proc) => (
                  <ProcedureCard
                    key={proc.id}
                    proc={proc}
                    onEdit={() => navigate('/clinic-admin/procedures')}
                    onToggle={(checked) => toggleActiveMutation.mutate({ id: proc.id, is_active: checked })}
                    isToggling={toggleActiveMutation.isPending}
                    onPriceUpdate={(price) => updatePriceMutation.mutate({ id: proc.id, base_price: price })}
                    onManageServices={() => setServicesProc({ id: proc.id, name: proc.procedure_name })}
                    bulkMode={bulkMode}
                    isSelected={selectedIds.has(proc.id)}
                    onToggleSelect={() => toggleSelect(proc.id)}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Manage Services Dialog */}
      <Dialog open={!!servicesProc} onOpenChange={(open) => !open && setServicesProc(null)}>
        <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Manage Services — {servicesProc?.name}</DialogTitle>
          </DialogHeader>
          {servicesProc && (
            <ProcedureServicesEditor
              procedureId={servicesProc.id}
              procedureName={servicesProc.name}
            />
          )}
        </DialogContent>
      </Dialog>

      {/* Bulk Discount Dialog */}
      <Dialog open={bulkDiscountOpen} onOpenChange={setBulkDiscountOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Bulk Discount — {selectedIds.size} Procedure(s)</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label className="text-sm">Discount Type</Label>
              <Select value={bulkDiscountType} onValueChange={setBulkDiscountType}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="percentage">Percentage (%)</SelectItem>
                  <SelectItem value="amount">Flat Amount (₹)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-sm">
                Discount Value {bulkDiscountType === 'percentage' ? '(%)' : '(₹)'}
              </Label>
              <Input
                type="number"
                min={0}
                max={bulkDiscountType === 'percentage' ? 100 : undefined}
                value={bulkDiscountValue}
                onChange={(e) => setBulkDiscountValue(e.target.value)}
                placeholder={bulkDiscountType === 'percentage' ? 'e.g. 10' : 'e.g. 500'}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBulkDiscountOpen(false)}>Cancel</Button>
            <Button
              onClick={handleBulkDiscountSubmit}
              disabled={bulkDiscountMutation.isPending || !bulkDiscountValue}
            >
              {bulkDiscountMutation.isPending && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}
              Apply to {selectedIds.size} Procedures
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bulk Upload Dialog */}
      <BulkUploadDialog
        open={bulkUploadOpen}
        onClose={() => setBulkUploadOpen(false)}
        entityType="procedure"
        clinicId={clinicId}
        onComplete={() => queryClient.invalidateQueries({ queryKey: ['clinic-procedure-catalog', clinicId, branchId] })}
        templateColumns={PROCEDURE_COLUMNS}
        validateRow={validateProcedureRow}
        importData={async (rows) => {
          const { data: doctors } = await supabase
            .from('doctor_profiles')
            .select('user_id')
            .eq('clinic_id', clinicId)
            .limit(1);
          const doctorId = doctors?.[0]?.user_id;
          if (!doctorId) return { success: 0, failed: rows.length };

          let success = 0;
          let failed = 0;
          for (const row of rows) {
            const beforeAfter = String(row['Before/After Required'] || '').trim().toLowerCase();
            const contraindicationsRaw = String(row['Contraindications'] || '').trim();
            const contraindications = contraindicationsRaw ? contraindicationsRaw.split(';').map(s => s.trim()).filter(Boolean) : [];
            const { error } = await supabase.from('clinic_procedures').insert([{
              clinic_id: clinicId,
              doctor_id: doctorId,
              procedure_name: String(row['Procedure Name']).trim(),
              procedure_category: String(row['Category']).trim(),
              duration_minutes: Number(row['Duration (mins)']) || 30,
              base_price: Number(row['Price']) || 0,
              procedure_description: String(row['Description'] || '').trim() || null,
              sessions_required: Number(row['Sessions Required']) || 1,
              machine_used: String(row['Machine Used'] || '').trim() || null,
              before_after_required: beforeAfter === 'yes' || beforeAfter === 'true',
              analysis_type: String(row['Analysis Type'] || '').trim() || null,
              contraindications,
              is_active: true,
            }]);
            if (error) { failed++; } else { success++; }
          }
          return { success, failed };
        }}
      />

      {/* Duplicate Review Dialog */}
      <Dialog open={dupDialogOpen} onOpenChange={setDupDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[85vh] flex flex-col">
          <DialogHeader>
            <DialogTitle>Review Duplicate Procedures ({dupGroups.length} groups)</DialogTitle>
          </DialogHeader>
          <ScrollArea className="flex-1 min-h-0 pr-4">
            <div className="space-y-4">
              {dupGroups.map(([key, group]) => (
                <Card key={key} className="p-4">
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
                              Dr. {p.doctor_name} · ₹{(p.base_price || 0).toLocaleString()} · {p.duration_minutes}min · {p.procedure_category}
                            </div>
                          </div>
                          <Badge variant="outline" className="text-[10px]">
                            {p.is_active ? 'Active' : 'Inactive'}
                          </Badge>
                        </label>
                      ))}
                    </div>
                  </RadioGroup>
                </Card>
              ))}
            </div>
          </ScrollArea>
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

function ProcedureCard({
  proc,
  onEdit,
  onToggle,
  isToggling,
  onPriceUpdate,
  onManageServices,
  bulkMode = false,
  isSelected = false,
  onToggleSelect,
}: {
  proc: ClinicProcedureWithDoctor;
  onEdit: () => void;
  onToggle: (checked: boolean) => void;
  isToggling: boolean;
  onPriceUpdate: (price: number) => void;
  onManageServices: () => void;
  bulkMode?: boolean;
  isSelected?: boolean;
  onToggleSelect?: () => void;
}) {
  const [editingPrice, setEditingPrice] = useState(false);
  const [priceValue, setPriceValue] = useState(String(proc.base_price || 0));

  const handlePriceSave = () => {
    const num = Number(priceValue);
    if (!isNaN(num) && num >= 0) {
      onPriceUpdate(num);
    }
    setEditingPrice(false);
  };

  return (
    <Card className={`p-4 ${isSelected ? 'ring-2 ring-primary bg-primary/5' : ''}`}>
      <div className="space-y-2">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2">
            {bulkMode && (
              <Checkbox
                checked={isSelected}
                onCheckedChange={onToggleSelect}
                className="min-h-4 min-w-4 md:min-h-4 md:min-w-4"
              />
            )}
            <h4 className="font-medium text-sm">{proc.procedure_name}</h4>
          </div>
          <Badge variant={proc.is_active ? 'outline' : 'secondary'} className="text-xs shrink-0">
            {proc.treatment_category_name || proc.procedure_category}
          </Badge>
        </div>
        <div className="flex items-center gap-4 text-xs text-muted-foreground">
          {editingPrice ? (
            <div className="flex items-center gap-1">
              <IndianRupee className="h-3 w-3" />
              <Input
                type="number"
                className="h-6 w-20 text-xs"
                value={priceValue}
                onChange={(e) => setPriceValue(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handlePriceSave()}
                autoFocus
                min={0}
              />
              <Button variant="ghost" size="sm" className="h-5 w-5 p-0" onClick={handlePriceSave}>
                <Check className="h-3 w-3 text-scoring-excellent" />
              </Button>
              <Button variant="ghost" size="sm" className="h-5 w-5 p-0" onClick={() => setEditingPrice(false)}>
                <X className="h-3 w-3 text-destructive" />
              </Button>
            </div>
          ) : (
            <div className="flex flex-col">
              <button
                className="flex items-center gap-1 hover:text-foreground transition-colors cursor-pointer"
                onClick={() => { setPriceValue(String(proc.base_price || 0)); setEditingPrice(true); }}
                title="Click to edit price"
              >
                {proc.discount_type && proc.discount_value ? (
                  <>
                    <IndianRupee className="h-3 w-3 text-scoring-excellent" />
                    <span className="text-scoring-excellent font-medium">
                      {(() => {
                        const base = proc.base_price || 0;
                        const selling = proc.discount_type === 'percentage'
                          ? base * (1 - (proc.discount_value || 0) / 100)
                          : base - (proc.discount_value || 0);
                        return Math.max(0, selling).toLocaleString();
                      })()}
                    </span>
                    <span className="line-through text-muted-foreground text-[10px] ml-1">₹{(proc.base_price || 0).toLocaleString()}</span>
                    <span className="text-[10px] text-scoring-excellent ml-0.5">
                      ({proc.discount_type === 'percentage' ? `${proc.discount_value}% off` : `₹${proc.discount_value} off`})
                    </span>
                  </>
                ) : (
                  <>
                    <IndianRupee className="h-3 w-3" />
                    {(proc.base_price || 0).toLocaleString()}
                  </>
                )}
                <Pencil className="h-2.5 w-2.5 ml-0.5 opacity-50" />
              </button>
            </div>
          )}
          <span className="flex items-center gap-1">
            <Clock className="h-3 w-3" />
            {proc.duration_minutes} min
          </span>
        </div>
        <p className="text-xs text-muted-foreground">Dr. {proc.doctor_name}</p>
        <div className="flex items-center justify-between pt-1 border-t border-border">
          <div className="flex items-center gap-2">
            <Switch
              checked={proc.is_active}
              onCheckedChange={onToggle}
              disabled={isToggling}
              className="scale-75"
            />
            <span className="text-xs text-muted-foreground">
              {proc.is_active ? 'Active' : 'Inactive'}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon-sm" onClick={onManageServices} title="Manage Services">
              <Settings2 className="h-3.5 w-3.5" />
            </Button>
            <Button variant="ghost" size="icon-sm" onClick={onEdit}>
              <Pencil className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </div>
    </Card>
  );
}
