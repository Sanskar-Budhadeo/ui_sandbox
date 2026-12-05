import React, { useState, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from 'sonner';
import { Plus, Pencil, Trash2, Loader2, Pill } from 'lucide-react';

interface Medication {
  id: string;
  name: string;
  generic_name?: string;
  brand_names?: string[];
  dosage_forms?: string[];
  default_dosage?: string;
  default_frequency?: string;
  default_timing?: string;
  default_duration?: string;
  shortcut_code?: string;
  route?: string;
  indications?: string[];
  contraindications?: string[];
  side_effects?: string[];
  instructions?: string;
  category?: string;
  clinic_id?: string;
  is_active: boolean;
}

interface ClinicMedicationManagementProps {
  clinicId: string;
}

const MEDICATION_CATEGORIES = [
  'Antibiotic', 'Antifungal', 'Antiviral', 'Analgesic', 'Anti-inflammatory',
  'Antihistamine', 'Corticosteroid', 'Retinoid', 'Vitamin', 'Supplement', 'Topical', 'Other'
];

const DOSAGE_FORMS = ['Tablet', 'Capsule', 'Syrup', 'Injection', 'Cream', 'Ointment', 'Gel', 'Lotion', 'Drops', 'Powder'];
const ROUTES = ['Oral', 'Topical', 'IV', 'IM', 'SC', 'Inhalation', 'Sublingual', 'Rectal'];

export const ClinicMedicationManagement: React.FC<ClinicMedicationManagementProps> = ({ clinicId }) => {
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingMedication, setEditingMedication] = useState<Medication | null>(null);

  const [formData, setFormData] = useState({
    name: '',
    generic_name: '',
    brand_names: '',
    dosage_forms: [] as string[],
    default_dosage: '',
    default_frequency: '',
    default_timing: '',
    default_duration: '',
    shortcut_code: '',
    route: '',
    indications: '',
    contraindications: '',
    side_effects: '',
    instructions: '',
    category: ''
  });

  // Fetch clinic medications
  const { data: medications, isLoading } = useQuery({
    queryKey: ['medications', 'clinic', clinicId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('medications')
        .select('*')
        .eq('clinic_id', clinicId)
        .eq('is_active', true)
        .order('name');
      
      if (error) throw error;
      return data as Medication[];
    }
  });

  const createMutation = useMutation({
    mutationFn: async (medication: Omit<Medication, 'id' | 'is_active'>) => {
      const { data, error } = await supabase
        .from('medications')
        .insert([{ ...medication, clinic_id: clinicId, is_active: true }])
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['medications'] });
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
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['medications'] });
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
      name: '', generic_name: '', brand_names: '', dosage_forms: [],
      default_dosage: '', default_frequency: '', default_timing: '', default_duration: '',
      shortcut_code: '', route: '', indications: '', contraindications: '', side_effects: '',
      instructions: '', category: ''
    });
  };

  const handleEdit = (med: Medication) => {
    setEditingMedication(med);
    setFormData({
      name: med.name,
      generic_name: med.generic_name || '',
      brand_names: med.brand_names?.join(', ') || '',
      dosage_forms: med.dosage_forms || [],
      default_dosage: med.default_dosage || '',
      default_frequency: med.default_frequency || '',
      default_timing: med.default_timing || '',
      default_duration: med.default_duration || '',
      shortcut_code: med.shortcut_code || '',
      route: med.route || '',
      indications: med.indications?.join(', ') || '',
      contraindications: med.contraindications?.join(', ') || '',
      side_effects: med.side_effects?.join(', ') || '',
      instructions: med.instructions || '',
      category: med.category || ''
    });
    setIsDialogOpen(true);
  };

  const handleSubmit = () => {
    if (!formData.name.trim()) {
      toast.error('Medication name is required');
      return;
    }

    const medicationData = {
      name: formData.name,
      generic_name: formData.generic_name || null,
      brand_names: formData.brand_names ? formData.brand_names.split(',').map(s => s.trim()) : [],
      dosage_forms: formData.dosage_forms,
      default_dosage: formData.default_dosage || null,
      default_frequency: formData.default_frequency || null,
      default_timing: formData.default_timing || null,
      default_duration: formData.default_duration || null,
      shortcut_code: formData.shortcut_code ? formData.shortcut_code.trim().toLowerCase() : null,
      route: formData.route || null,
      indications: formData.indications ? formData.indications.split(',').map(s => s.trim()) : [],
      contraindications: formData.contraindications ? formData.contraindications.split(',').map(s => s.trim()) : [],
      side_effects: formData.side_effects ? formData.side_effects.split(',').map(s => s.trim()) : [],
      instructions: formData.instructions || null,
      category: formData.category || null
    };

    if (editingMedication) {
      updateMutation.mutate({ id: editingMedication.id, ...medicationData });
    } else {
      createMutation.mutate(medicationData as any);
    }
  };

  const handleDelete = (id: string) => {
    if (confirm('Are you sure you want to delete this medication?')) {
      deleteMutation.mutate(id);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold">Clinic Medications</h3>
          <p className="text-sm text-muted-foreground">
            These medications are available to all doctors in the clinic
          </p>
        </div>
        <Button onClick={() => { resetForm(); setEditingMedication(null); setIsDialogOpen(true); }}>
          <Plus className="h-4 w-4 mr-2" />
          Add Medication
        </Button>
      </div>

      {isLoading ? (
        <div className="text-center py-12">
          <Loader2 className="w-8 h-8 animate-spin mx-auto text-muted-foreground" />
        </div>
      ) : medications && medications.length === 0 ? (
        <Card className="p-12 text-center">
          <Pill className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
          <p className="text-muted-foreground mb-4">No clinic medications defined yet</p>
          <Button onClick={() => { resetForm(); setEditingMedication(null); setIsDialogOpen(true); }}>
            <Plus className="h-4 w-4 mr-2" />
            Add Your First Medication
          </Button>
        </Card>
      ) : (
        <div className="border rounded-lg">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Generic Name</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Default Dosage</TableHead>
                <TableHead className="w-[100px]">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {medications?.map((med) => (
                <TableRow key={med.id}>
                  <TableCell className="font-medium">{med.name}</TableCell>
                  <TableCell>{med.generic_name || '-'}</TableCell>
                  <TableCell>
                    {med.category && <Badge variant="outline">{med.category}</Badge>}
                  </TableCell>
                  <TableCell>{med.default_dosage || '-'}</TableCell>
                  <TableCell>
                    <div className="flex gap-1">
                      <Button variant="ghost" size="icon" onClick={() => handleEdit(med)}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => handleDelete(med.id)}>
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingMedication ? 'Edit Medication' : 'Add Clinic Medication'}
            </DialogTitle>
          </DialogHeader>

          <div className="grid grid-cols-2 gap-4 py-4">
            <div className="space-y-2">
              <Label>Name *</Label>
              <Input
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="Medication name"
              />
            </div>
            <div className="space-y-2">
              <Label>Generic Name</Label>
              <Input
                value={formData.generic_name}
                onChange={(e) => setFormData({ ...formData, generic_name: e.target.value })}
                placeholder="Generic name"
              />
            </div>
            <div className="space-y-2">
              <Label>Category</Label>
              <Select
                value={formData.category}
                onValueChange={(value) => setFormData({ ...formData, category: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  {MEDICATION_CATEGORIES.map((cat) => (
                    <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Route</Label>
              <Select
                value={formData.route}
                onValueChange={(value) => setFormData({ ...formData, route: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select route" />
                </SelectTrigger>
                <SelectContent>
                  {ROUTES.map((route) => (
                    <SelectItem key={route} value={route}>{route}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Default Dosage</Label>
              <Input
                value={formData.default_dosage}
                onChange={(e) => setFormData({ ...formData, default_dosage: e.target.value })}
                placeholder="e.g., 500mg"
              />
            </div>
            <div className="space-y-2">
              <Label>Default Frequency</Label>
              <Input
                value={formData.default_frequency}
                onChange={(e) => setFormData({ ...formData, default_frequency: e.target.value })}
                placeholder="e.g., Twice daily"
              />
            </div>
            <div className="space-y-2">
              <Label>Default Timing</Label>
              <Input
                value={formData.default_timing}
                onChange={(e) => setFormData({ ...formData, default_timing: e.target.value })}
                placeholder="e.g., After food"
              />
            </div>
            <div className="space-y-2">
              <Label>Default Duration</Label>
              <Input
                value={formData.default_duration}
                onChange={(e) => setFormData({ ...formData, default_duration: e.target.value })}
                placeholder="e.g., 7 days"
              />
            </div>
            <div className="space-y-2">
              <Label>Shortcut Code</Label>
              <Input
                value={formData.shortcut_code}
                onChange={(e) => setFormData({ ...formData, shortcut_code: e.target.value })}
                placeholder="e.g., dox100"
              />
            </div>
            <div className="space-y-2">
              <Label>Brand Names (comma separated)</Label>
              <Input
                value={formData.brand_names}
                onChange={(e) => setFormData({ ...formData, brand_names: e.target.value })}
                placeholder="e.g., Brand A, Brand B"
              />
            </div>
            <div className="col-span-2 space-y-2">
              <Label>Instructions</Label>
              <Textarea
                value={formData.instructions}
                onChange={(e) => setFormData({ ...formData, instructions: e.target.value })}
                placeholder="Usage instructions"
                rows={2}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
              Cancel
            </Button>
            <Button 
              onClick={handleSubmit} 
              disabled={createMutation.isPending || updateMutation.isPending}
            >
              {(createMutation.isPending || updateMutation.isPending) && (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              )}
              {editingMedication ? 'Update' : 'Add'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
