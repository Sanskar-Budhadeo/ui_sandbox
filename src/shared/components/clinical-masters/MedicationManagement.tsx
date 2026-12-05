import React, { useState, useRef } from 'react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from 'sonner';
import { Plus, Pencil, Trash2, Upload, Download, Loader2, Pill, Building2, ArrowUp, Copy, Search, Link2 } from 'lucide-react';
import { OwnershipBadge, getOwnershipLevel } from '@/components/shared/OwnershipBadge';
import { useDrugMasterSearch, useDrugBrandsLookup } from '@/hooks/useInventoryMasters';
import { useGSTRates } from '@/hooks/useGSTRates';
import { MasterBulkImportButton } from '@/components/bulk-upload/MasterBulkImportButton';
import { PendingMedicationReview } from './PendingMedicationReview';

interface Medication {
  id: string;
  name: string;
  generic_name?: string;
  brand_names?: string[];
  dosage_forms?: string[];
  default_dosage?: string;
  default_frequency?: string;
  default_duration?: string;
  route?: string;
  indications?: string[];
  contraindications?: string[];
  side_effects?: string[];
  instructions?: string;
  category?: string;
  doctor_id?: string;
  clinic_id?: string;
  is_active: boolean;
  drug_master_id?: string;
  drug_brand_id?: string;
  mrp?: number;
  selling_price?: number;
  discount_type?: string;
  discount_value?: number;
  gst_percent?: number;
  pack_size?: string;
}

interface MedicationManagementProps {
  doctorId: string;
  clinicId?: string;
  branchId?: string | null;
}

const MEDICATION_CATEGORIES = [
  'Antibiotic',
  'Antifungal',
  'Antiviral',
  'Analgesic',
  'Anti-inflammatory',
  'Antihistamine',
  'Corticosteroid',
  'Retinoid',
  'Vitamin',
  'Supplement',
  'Topical',
  'Other'
];

const DOSAGE_FORMS = ['Tablet', 'Capsule', 'Syrup', 'Injection', 'Cream', 'Ointment', 'Gel', 'Lotion', 'Drops', 'Powder'];
const ROUTES = ['Oral', 'Topical', 'IV', 'IM', 'SC', 'Inhalation', 'Sublingual', 'Rectal'];

export const MedicationManagement: React.FC<MedicationManagementProps> = ({ doctorId, clinicId, branchId }) => {
  const queryClient = useQueryClient();
  const { rates: gstRates } = useGSTRates();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingMedication, setEditingMedication] = useState<Medication | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [activeTab, setActiveTab] = useState('my-medications');
  const [drugSearchTerm, setDrugSearchTerm] = useState('');
  const { data: drugMasterResults = [] } = useDrugMasterSearch(drugSearchTerm);
  const { data: drugBrands = [] } = useDrugBrandsLookup();

  // Form state
  const [formData, setFormData] = useState({
    name: '',
    generic_name: '',
    brand_names: '',
    dosage_forms: [] as string[],
    default_dosage: '',
    default_frequency: '',
    default_duration: '',
    route: '',
    indications: '',
    contraindications: '',
    side_effects: '',
    instructions: '',
    category: '',
    drug_master_id: '',
    drug_brand_id: '',
    mrp: '',
    selling_price: '',
    discount_type: '',
    discount_value: '',
    gst_percent: '',
    pack_size: '',
  });

  // Medicines added by anyone in a clinic always belong to that clinic's shared list.
  const { data: doctorClinicId } = useQuery({
    queryKey: ['medications', 'doctor-clinic', doctorId],
    enabled: !clinicId && !!doctorId,
    queryFn: async () => {
      const { data } = await supabase.from('doctor_profiles').select('clinic_id').eq('user_id', doctorId).maybeSingle();
      return (data?.clinic_id as string | null) ?? null;
    },
  });
  const ownerClinicId = clinicId || doctorClinicId || null;
  // Admin additions are approved directly; doctor/staff additions wait for admin review.
  const ownerFields = clinicId
    ? { clinic_id: clinicId, doctor_id: null }
    : ownerClinicId
      ? { clinic_id: ownerClinicId, doctor_id: null, approval_status: 'pending', submitted_by: doctorId }
      : { doctor_id: doctorId };

  // Fetch doctor's medications (or clinic medications when clinicId is provided)
  const { data: myMedications, isLoading: loadingMyMeds } = useQuery({
    queryKey: ['medications', clinicId ? 'clinic-admin' : 'doctor', clinicId || doctorId, branchId],
    queryFn: async () => {
      let query = supabase
        .from('medications')
        .select('*')
        .eq('is_active', true)
        .order('name');
      
      if (clinicId) {
        // Include earlier uploads attributed to the current admin; other doctors' personal lists stay separate.
        query = query.eq('clinic_id', clinicId).or(`doctor_id.is.null,doctor_id.eq.${doctorId}`);
        if (branchId) {
          query = query.or(`branch_id.eq.${branchId},branch_id.is.null`);
        }
      } else {
        query = query.eq('doctor_id', doctorId);
      }
      
      const { data, error } = await query;
      if (error) throw error;
      return data as Medication[];
    }
  });

  // Fetch clinic medications
  const { data: clinicMedications, isLoading: loadingClinicMeds } = useQuery({
    queryKey: ['medications', 'clinic', doctorId],
    queryFn: async () => {
      // First get doctor's clinic_id
      const { data: profile } = await supabase
        .from('doctor_profiles')
        .select('clinic_id')
        .eq('user_id', doctorId)
        .single();

      if (!profile?.clinic_id) return [];

      const { data, error } = await (supabase as any)
        .from('medications')
        .select('*')
        .eq('clinic_id', profile.clinic_id)
        .is('doctor_id', null)
        .eq('is_active', true)
        .neq('approval_status' as any, 'rejected')
        .order('name');
      
      if (error) throw error;
      return data as Medication[];
    }
  });

  const createMutation = useMutation({
    mutationFn: async (medication: Omit<Medication, 'id' | 'is_active'> & { doctor_id: string }) => {
      const { data, error } = await supabase
        .from('medications')
        .insert([medication])
        .select()
        .single();
      
      if (error) throw error;

      // Sync selling price and mrp to inventory_items
      if (data?.clinic_id) {
        try {
          const invPayload = {
            clinic_id: data.clinic_id,
            branch_id: data.branch_id || null,
            item_name: data.name,
            generic_name: data.generic_name || null,
            item_category: 'medicine',
            mrp: data.mrp || 0,
            selling_price: data.selling_price || 0,
            gst_percent: data.gst_percent || 5,
            is_active: true,
            is_prescription_required: true,
          };
          if (data.inventory_item_id) {
            await supabase.from('inventory_items').update(invPayload as never).eq('id', data.inventory_item_id);
          } else {
            const { data: existingInv } = await supabase
              .from('inventory_items')
              .select('id')
              .eq('clinic_id', data.clinic_id)
              .ilike('item_name', data.name)
              .maybeSingle();
            if (existingInv?.id) {
              await supabase.from('inventory_items').update(invPayload as never).eq('id', existingInv.id);
              await supabase.from('medications').update({ inventory_item_id: existingInv.id }).eq('id', data.id);
            } else {
              const { data: newInv } = await supabase.from('inventory_items').insert(invPayload).select('id').maybeSingle();
              if (newInv?.id) {
                await supabase.from('medications').update({ inventory_item_id: newInv.id }).eq('id', data.id);
              }
            }
          }
        } catch (e) {
          console.warn('Inventory sync error:', e);
        }
      }

      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['medications'] });
      queryClient.invalidateQueries({ queryKey: ['auto-consume-items'] });
      queryClient.invalidateQueries({ queryKey: ['inventory-items'] });
      toast.success('Medication added successfully');
      resetForm();
      setIsDialogOpen(false);
    },
    onError: (error) => {
      console.error('Error creating medication:', error);
      toast.error('Failed to add medication');
    }
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, ...updates }: Partial<Medication> & { id: string }) => {
      const { data, error } = await supabase
        .from('medications')
        .update(updates)
        .eq('id', id)
        .select()
        .single();
      
      if (error) throw error;

      // Sync selling price and mrp to inventory_items
      if (data?.clinic_id) {
        try {
          const invPayload: Record<string, any> = {
            item_name: data.name,
            generic_name: data.generic_name || null,
            mrp: data.mrp || 0,
            selling_price: data.selling_price || 0,
            gst_percent: data.gst_percent || 5,
            is_active: data.is_active ?? true,
          };
          if (data.inventory_item_id) {
            await supabase.from('inventory_items').update(invPayload as never).eq('id', data.inventory_item_id);
          } else {
            const { data: existingInv } = await supabase
              .from('inventory_items')
              .select('id')
              .eq('clinic_id', data.clinic_id)
              .ilike('item_name', data.name)
              .maybeSingle();
            if (existingInv?.id) {
              await supabase.from('inventory_items').update(invPayload as never).eq('id', existingInv.id);
              await supabase.from('medications').update({ inventory_item_id: existingInv.id }).eq('id', data.id);
            }
          }
        } catch (e) {
          console.warn('Inventory sync error on update:', e);
        }
      }

      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['medications'] });
      queryClient.invalidateQueries({ queryKey: ['auto-consume-items'] });
      queryClient.invalidateQueries({ queryKey: ['inventory-items'] });
      toast.success('Medication updated successfully');
      resetForm();
      setIsDialogOpen(false);
      setEditingMedication(null);
    },
    onError: (error) => {
      console.error('Error updating medication:', error);
      toast.error('Failed to update medication');
    }
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('medications')
        .update({ is_active: false })
        .eq('id', id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['medications'] });
      toast.success('Medication deleted successfully');
    },
    onError: (error) => {
      console.error('Error deleting medication:', error);
      toast.error('Failed to delete medication');
    }
  });

  const resetForm = () => {
    setFormData({
      name: '',
      generic_name: '',
      brand_names: '',
      dosage_forms: [],
      default_dosage: '',
      default_frequency: '',
      default_duration: '',
      route: '',
      indications: '',
      contraindications: '',
      side_effects: '',
      instructions: '',
      category: '',
      drug_master_id: '',
      drug_brand_id: '',
      mrp: '',
      selling_price: '',
      discount_type: '',
      discount_value: '',
      gst_percent: '',
      pack_size: '',
    });
    setDrugSearchTerm('');
  };

  const openEditDialog = (medication: Medication) => {
    setEditingMedication(medication);
    setFormData({
      name: medication.name || '',
      generic_name: medication.generic_name || '',
      brand_names: medication.brand_names?.join(', ') || '',
      dosage_forms: medication.dosage_forms || [],
      default_dosage: medication.default_dosage || '',
      default_frequency: medication.default_frequency || '',
      default_duration: medication.default_duration || '',
      route: medication.route || '',
      indications: medication.indications?.join(', ') || '',
      contraindications: medication.contraindications?.join(', ') || '',
      side_effects: medication.side_effects?.join(', ') || '',
      instructions: medication.instructions || '',
      category: medication.category || '',
      drug_master_id: medication.drug_master_id || '',
      drug_brand_id: medication.drug_brand_id || '',
      mrp: medication.mrp?.toString() || '',
      selling_price: medication.selling_price?.toString() || '',
      discount_type: medication.discount_type || '',
      discount_value: medication.discount_value?.toString() || '',
      gst_percent: medication.gst_percent?.toString() || '',
      pack_size: medication.pack_size || '',
    });
    setIsDialogOpen(true);
  };

  const handleSubmit = () => {
    if (!formData.name.trim()) {
      toast.error('Medication name is required');
      return;
    }

    const pricingFields: any = {
      drug_master_id: formData.drug_master_id || null,
      drug_brand_id: formData.drug_brand_id || null,
      mrp: formData.mrp ? parseFloat(formData.mrp) : null,
      selling_price: formData.selling_price ? parseFloat(formData.selling_price) : null,
      discount_type: formData.discount_type || null,
      discount_value: formData.discount_value ? parseFloat(formData.discount_value) : null,
      gst_percent: formData.gst_percent ? parseFloat(formData.gst_percent) : null,
      pack_size: formData.pack_size || null,
    };

    const baseFields: any = {
      name: formData.name.trim(),
      generic_name: formData.generic_name.trim() || undefined,
      brand_names: formData.brand_names ? formData.brand_names.split(',').map(s => s.trim()).filter(Boolean) : undefined,
      dosage_forms: formData.dosage_forms.length > 0 ? formData.dosage_forms : undefined,
      default_dosage: formData.default_dosage.trim() || undefined,
      default_frequency: formData.default_frequency.trim() || undefined,
      default_duration: formData.default_duration.trim() || undefined,
      route: formData.route || undefined,
      indications: formData.indications ? formData.indications.split(',').map(s => s.trim()).filter(Boolean) : undefined,
      contraindications: formData.contraindications ? formData.contraindications.split(',').map(s => s.trim()).filter(Boolean) : undefined,
      side_effects: formData.side_effects ? formData.side_effects.split(',').map(s => s.trim()).filter(Boolean) : undefined,
      instructions: formData.instructions.trim() || undefined,
      category: formData.category || undefined,
      ...pricingFields,
    };

    if (editingMedication) {
      updateMutation.mutate({ id: editingMedication.id, ...baseFields });
    } else {
      Object.assign(baseFields, ownerFields);
      if (clinicId) baseFields.branch_id = branchId || null;
      createMutation.mutate(baseFields);
    }
  };

  const handleBulkUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    try {
      const text = await file.text();
      const lines = text.split('\n').filter(line => line.trim());
      
      if (lines.length < 2) {
        toast.error('CSV file must have a header row and at least one data row');
        return;
      }

      // Normalise headers: strip BOM, quotes, CR and spaces so "Name", "\uFEFFname" and "Medicine Name" all match.
      const headers = lines[0].split(',').map(h => h.replace(/^\uFEFF/, '').replace(/["\r]/g, '').trim().toLowerCase().replace(/\s+/g, '_'));
      const nameIndex = ['name', 'medicine_name', 'medication_name', 'drug_name'].map(k => headers.indexOf(k)).find(i => i !== -1) ?? -1;
      
      if (nameIndex === -1) {
        toast.error('CSV must have a "name" column');
        return;
      }

      const medications: Partial<Medication>[] = [];
      
      for (let i = 1; i < lines.length; i++) {
        const values = lines[i].split(',').map(v => v.trim());
        if (!values[nameIndex]) continue;

        const medication: Partial<Medication> = {
          name: values[nameIndex],
          ...(ownerFields as Partial<Medication>)
        };

        // Map optional fields
        const genericIndex = headers.indexOf('generic_name');
        if (genericIndex !== -1 && values[genericIndex]) {
          medication.generic_name = values[genericIndex];
        }

        const dosageIndex = headers.indexOf('default_dosage');
        if (dosageIndex !== -1 && values[dosageIndex]) {
          medication.default_dosage = values[dosageIndex];
        }

        const frequencyIndex = headers.indexOf('default_frequency');
        if (frequencyIndex !== -1 && values[frequencyIndex]) {
          medication.default_frequency = values[frequencyIndex];
        }

        const durationIndex = headers.indexOf('default_duration');
        if (durationIndex !== -1 && values[durationIndex]) {
          medication.default_duration = values[durationIndex];
        }

        const routeIndex = headers.indexOf('route');
        if (routeIndex !== -1 && values[routeIndex]) {
          medication.route = values[routeIndex];
        }

        const categoryIndex = headers.indexOf('category');
        if (categoryIndex !== -1 && values[categoryIndex]) {
          medication.category = values[categoryIndex];
        }

        const instructionsIndex = headers.indexOf('instructions');
        if (instructionsIndex !== -1 && values[instructionsIndex]) {
          medication.instructions = values[instructionsIndex];
        }

        medications.push(medication);
      }

      if (medications.length === 0) {
        toast.error('No valid medications found in CSV');
        return;
      }

      // Filter to only include medications with required name field
      const validMedications = medications.filter(m => m.name) as Array<{ name: string; doctor_id: string; [key: string]: unknown }>;

      const { error } = await supabase
        .from('medications')
        .insert(validMedications as any);

      if (error) throw error;

      queryClient.invalidateQueries({ queryKey: ['medications'] });
      toast.success(`Successfully imported ${validMedications.length} medications`);
    } catch (error) {
      console.error('Error uploading CSV:', error);
      toast.error('Failed to import medications');
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const downloadTemplate = () => {
    const headers = ['name', 'generic_name', 'default_dosage', 'default_frequency', 'default_duration', 'route', 'category', 'instructions'];
    const sampleRow = ['Azithromycin', 'Azithromycin', '500mg', '1-0-0', '3 days', 'Oral', 'Antibiotic', 'Take after meals'];
    
    const csvContent = [headers.join(','), sampleRow.join(',')].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'medication_template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const isClinicAdmin = !!clinicId;

  const handlePromote = async (med: Medication, targetLevel: 'branch' | 'clinic') => {
    try {
      const { id, is_active, ...rest } = med;
      const promoted: any = {
        ...rest,
        doctor_id: null,
        branch_id: targetLevel === 'branch' ? (branchId || null) : null,
        clinic_id: clinicId || rest.clinic_id,
      };
      delete promoted.id;
      const { error } = await supabase.from('medications').insert([promoted]);
      if (error) throw error;
      queryClient.invalidateQueries({ queryKey: ['medications'] });
      toast.success(`Medication promoted to ${targetLevel} level`);
    } catch { toast.error('Failed to promote medication'); }
  };

  const handleClone = async (med: Medication) => {
    try {
      const { id, is_active, ...rest } = med;
      const cloned: any = { ...rest, doctor_id: doctorId, branch_id: null };
      delete cloned.id;
      const { error } = await supabase.from('medications').insert([cloned]);
      if (error) throw error;
      queryClient.invalidateQueries({ queryKey: ['medications'] });
      toast.success('Medication cloned to your personal list');
    } catch { toast.error('Failed to clone medication'); }
  };

  const MedicationTable = ({ medications, isClinic = false, showOwnership = false }: { medications: Medication[], isClinic?: boolean, showOwnership?: boolean }) => (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Name</TableHead>
          <TableHead>Generic</TableHead>
          <TableHead>Dosage</TableHead>
          <TableHead>Frequency</TableHead>
          <TableHead>Route</TableHead>
          <TableHead>Category</TableHead>
          <TableHead>MRP</TableHead>
          <TableHead>Selling Price</TableHead>
          <TableHead>GST %</TableHead>
          <TableHead>CGST %</TableHead>
          <TableHead>SGST %</TableHead>
          {showOwnership && <TableHead>Level</TableHead>}
          <TableHead className="w-[120px]">Actions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {medications.length === 0 ? (
          <TableRow>
           <TableCell colSpan={showOwnership ? 13 : 12} className="text-center text-muted-foreground py-8">
              No medications found
            </TableCell>
          </TableRow>
        ) : (
          medications.map((med) => {
            const level = getOwnershipLevel(med);
            const isOwn = level === 'doctor';
            return (
              <TableRow key={med.id}>
                <TableCell className="font-medium">{med.name}</TableCell>
                <TableCell>{med.generic_name || '-'}</TableCell>
                <TableCell>{med.default_dosage || '-'}</TableCell>
                <TableCell>{med.default_frequency || '-'}</TableCell>
                <TableCell>{med.route || '-'}</TableCell>
                <TableCell>
                  {med.category && <Badge variant="outline">{med.category}</Badge>}
                </TableCell>
                <TableCell className="text-sm">{med.mrp ? `₹${med.mrp}` : '-'}</TableCell>
                <TableCell className="text-sm">{med.selling_price ? `₹${med.selling_price}` : '-'}</TableCell>
                <TableCell className="text-xs">{(med as any).gst_percent != null ? `${(med as any).gst_percent}%` : '-'}</TableCell>
                <TableCell className="text-xs">{(med as any).gst_percent != null ? `${((med as any).gst_percent / 2).toFixed(1)}%` : '-'}</TableCell>
                <TableCell className="text-xs">{(med as any).gst_percent != null ? `${((med as any).gst_percent / 2).toFixed(1)}%` : '-'}</TableCell>
                {showOwnership && (
                  <TableCell><OwnershipBadge level={level} /></TableCell>
                )}
                <TableCell>
                  <div className="flex gap-1">
                    {(isOwn || isClinicAdmin) && (
                      <>
                        <Button variant="ghost" size="icon" onClick={() => openEditDialog(med)} title="Edit">
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" onClick={() => deleteMutation.mutate(med.id)} title="Delete">
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </>
                    )}
                    {!isClinicAdmin && !isOwn && (
                      <Button variant="ghost" size="icon" onClick={() => handleClone(med)} title="Clone to mine">
                        <Copy className="h-4 w-4" />
                      </Button>
                    )}
                    {isClinicAdmin && isOwn && (
                      <Button variant="ghost" size="icon" onClick={() => handlePromote(med, 'clinic')} title="Promote to clinic">
                        <ArrowUp className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            );
          })
        )}
      </TableBody>
    </Table>
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Pill className="h-5 w-5" />
          Medication Database
        </CardTitle>
        <CardDescription>
          Manage your medications for quick prescription creation
        </CardDescription>
      </CardHeader>
      <CardContent>
        {clinicId && <PendingMedicationReview clinicId={clinicId} />}
        {!clinicId && ownerClinicId && (
          <p className="mb-3 text-xs text-muted-foreground">Medicines you add go to your clinic's shared list after the clinic admin approves them.</p>
        )}
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="mb-4">
            <TabsTrigger value="my-medications" className="flex items-center gap-2">
              <Pill className="h-4 w-4" />
              My Medications
            </TabsTrigger>
            <TabsTrigger value="clinic-medications" className="flex items-center gap-2">
              <Building2 className="h-4 w-4" />
              Clinic Medications
            </TabsTrigger>
          </TabsList>

          <TabsContent value="my-medications" className="space-y-4">
            <div className="flex justify-between items-center">
              <div className="flex gap-2">
                <Dialog open={isDialogOpen} onOpenChange={(open) => {
                  setIsDialogOpen(open);
                  if (!open) {
                    setEditingMedication(null);
                    resetForm();
                  }
                }}>
                  <DialogTrigger asChild>
                    <Button>
                      <Plus className="h-4 w-4 mr-2" />
                      Add Medication
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                      <DialogTitle>{editingMedication ? 'Edit Medication' : 'Add New Medication'}</DialogTitle>
                    </DialogHeader>
                    
                    <div className="grid gap-4 py-4">
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label htmlFor="name">Medication Name *</Label>
                          <Input
                            id="name"
                            value={formData.name}
                            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                            placeholder="e.g., Azithromycin"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="generic_name">Generic Name</Label>
                          <Input
                            id="generic_name"
                            value={formData.generic_name}
                            onChange={(e) => setFormData({ ...formData, generic_name: e.target.value })}
                            placeholder="e.g., Azithromycin"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        <div className="space-y-2">
                          <Label htmlFor="default_dosage">Default Dosage</Label>
                          <Input
                            id="default_dosage"
                            value={formData.default_dosage}
                            onChange={(e) => setFormData({ ...formData, default_dosage: e.target.value })}
                            placeholder="e.g., 500mg"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="default_frequency">Default Frequency</Label>
                          <Input
                            id="default_frequency"
                            value={formData.default_frequency}
                            onChange={(e) => setFormData({ ...formData, default_frequency: e.target.value })}
                            placeholder="e.g., 1-0-1"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="default_duration">Default Duration</Label>
                          <Input
                            id="default_duration"
                            value={formData.default_duration}
                            onChange={(e) => setFormData({ ...formData, default_duration: e.target.value })}
                            placeholder="e.g., 7 days"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label htmlFor="route">Route</Label>
                          <Select value={formData.route} onValueChange={(value) => setFormData({ ...formData, route: value })}>
                            <SelectTrigger>
                              <SelectValue placeholder="Select route" />
                            </SelectTrigger>
                            <SelectContent>
                              {ROUTES.map(route => (
                                <SelectItem key={route} value={route}>{route}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="category">Category</Label>
                          <Select value={formData.category} onValueChange={(value) => setFormData({ ...formData, category: value })}>
                            <SelectTrigger>
                              <SelectValue placeholder="Select category" />
                            </SelectTrigger>
                            <SelectContent>
                              {MEDICATION_CATEGORIES.map(cat => (
                                <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>

                      {/* Drug Master Link */}
                      <div className="border border-dashed border-primary/30 rounded-lg p-3 bg-primary/5">
                        <Label className="text-sm font-medium flex items-center gap-1 mb-2">
                          <Link2 className="h-3.5 w-3.5" /> Link to Drug Master
                        </Label>
                        <div className="relative">
                          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                          <Input
                            placeholder="Search drug master..."
                            value={drugSearchTerm}
                            onChange={(e) => setDrugSearchTerm(e.target.value)}
                            className="pl-9"
                          />
                        </div>
                        {drugMasterResults.length > 0 && drugSearchTerm.length >= 2 && (
                          <div className="mt-2 border rounded-md max-h-40 overflow-y-auto">
                            {drugMasterResults.map((drug: any) => (
                              <button key={drug.id} onClick={() => {
                                setFormData(prev => ({ ...prev, drug_master_id: drug.id, generic_name: drug.generic_name || prev.generic_name }));
                                setDrugSearchTerm('');
                              }}
                                className="w-full text-left px-3 py-2 hover:bg-muted/50 text-sm border-b last:border-b-0">
                                <span className="font-medium">{drug.drug_name}</span>
                                {drug.generic_name && <span className="text-muted-foreground ml-2">({drug.generic_name})</span>}
                              </button>
                            ))}
                          </div>
                        )}
                        {formData.drug_master_id && (
                          <div className="mt-2 flex items-center gap-2">
                            <Badge variant="secondary" className="text-xs">✓ Linked to Drug Master</Badge>
                            <Button variant="ghost" size="sm" className="h-5 text-xs"
                              onClick={() => setFormData(prev => ({ ...prev, drug_master_id: '' }))}>Unlink</Button>
                          </div>
                        )}
                      </div>

                      {/* Drug Brand */}
                      {formData.drug_master_id && drugBrands.length > 0 && (
                        <div className="space-y-2">
                          <Label>Drug Brand</Label>
                          <Select value={formData.drug_brand_id} onValueChange={(v) => setFormData({ ...formData, drug_brand_id: v })}>
                            <SelectTrigger><SelectValue placeholder="Select brand" /></SelectTrigger>
                            <SelectContent>
                              {drugBrands
                                .filter((b: any) => b.drug_master_id === formData.drug_master_id)
                                .map((b: any) => (
                                  <SelectItem key={b.id} value={b.id}>{b.brand_name}{b.manufacturer ? ` (${b.manufacturer})` : ''}</SelectItem>
                                ))}
                            </SelectContent>
                          </Select>
                        </div>
                      )}

                      {/* Pricing Section */}
                      <div className="border rounded-lg p-3 bg-muted/30 space-y-3">
                        <Label className="text-sm font-semibold">Pricing</Label>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                          <div className="space-y-1">
                            <Label className="text-xs">MRP (₹)</Label>
                            <Input type="number" value={formData.mrp} onChange={(e) => setFormData({ ...formData, mrp: e.target.value })} placeholder="0.00" />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-xs">Selling Price (₹)</Label>
                            <Input type="number" value={formData.selling_price} onChange={(e) => setFormData({ ...formData, selling_price: e.target.value })} placeholder="0.00" />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-xs">GST %</Label>
                            <Select
                              value={formData.gst_percent?.toString() || ''}
                              onValueChange={(v) => {
                                setFormData({ ...formData, gst_percent: v });
                              }}
                            >
                              <SelectTrigger><SelectValue placeholder="Select GST" /></SelectTrigger>
                              <SelectContent>
                                {gstRates.map((rate) => (
                                  <SelectItem key={rate.id} value={rate.rate_percent.toString()}>
                                    {rate.rate_percent}% - {rate.description || rate.rate_code}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                          <div className="space-y-1">
                            <Label className="text-xs">Discount Type</Label>
                            <Select value={formData.discount_type} onValueChange={(v) => setFormData({ ...formData, discount_type: v })}>
                              <SelectTrigger><SelectValue placeholder="None" /></SelectTrigger>
                              <SelectContent>
                                <SelectItem value="percent">Percent</SelectItem>
                                <SelectItem value="amount">Amount</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="space-y-1">
                            <Label className="text-xs">Discount Value</Label>
                            <Input type="number" value={formData.discount_value} onChange={(e) => setFormData({ ...formData, discount_value: e.target.value })} placeholder="0" />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-xs">Pack Size</Label>
                            <Input value={formData.pack_size} onChange={(e) => setFormData({ ...formData, pack_size: e.target.value })} placeholder="e.g., 10 tabs" />
                          </div>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="indications">Indications (comma-separated)</Label>
                        <Input
                          id="indications"
                          value={formData.indications}
                          onChange={(e) => setFormData({ ...formData, indications: e.target.value })}
                          placeholder="e.g., Acne, Skin infections, Respiratory infections"
                        />
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="instructions">Instructions</Label>
                        <Textarea
                          id="instructions"
                          value={formData.instructions}
                          onChange={(e) => setFormData({ ...formData, instructions: e.target.value })}
                          placeholder="e.g., Take after meals with plenty of water"
                          rows={2}
                        />
                      </div>
                    </div>

                    <DialogFooter>
                      <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
                        Cancel
                      </Button>
                      <Button onClick={handleSubmit} disabled={createMutation.isPending || updateMutation.isPending}>
                        {(createMutation.isPending || updateMutation.isPending) && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                        {editingMedication ? 'Update' : 'Add'} Medication
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              </div>

              <div className="flex gap-2">
                <Button variant="outline" onClick={downloadTemplate}>
                  <Download className="h-4 w-4 mr-2" />
                  Download Template
                </Button>
                {clinicId ? (
                  <MasterBulkImportButton
                    entity="medicine"
                    clinicId={clinicId}
                    branchId={branchId ?? null}
                    label="Bulk Upload"
                    size="default"
                    allowCrossClinic
                    onComplete={() => queryClient.invalidateQueries({ queryKey: ['medications'] })}
                  />
                ) : (
                <Button variant="outline" onClick={() => fileInputRef.current?.click()} disabled={isUploading}>
                  {isUploading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Upload className="h-4 w-4 mr-2" />}
                  Bulk Upload
                </Button>
                )}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv"
                  onChange={handleBulkUpload}
                  className="hidden"
                />
              </div>
            </div>

            {loadingMyMeds ? (
              <div className="flex justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin" />
              </div>
            ) : (
              <MedicationTable medications={myMedications || []} showOwnership={!!clinicId} />
            )}
          </TabsContent>

          <TabsContent value="clinic-medications" className="space-y-4">
            <p className="text-sm text-muted-foreground">
              These medications are managed by your clinic administrator and are available to all doctors.
            </p>
            
            {loadingClinicMeds ? (
              <div className="flex justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin" />
              </div>
            ) : (
              <MedicationTable medications={clinicMedications || []} isClinic showOwnership />
            )}
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
};

export default MedicationManagement;
