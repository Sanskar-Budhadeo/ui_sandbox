import React, { useState, useEffect } from 'react';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { useClinicAdminHeaderActions } from '../hooks/useClinicAdminHeaderActions';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from 'sonner';
import { AiGenerateButton } from '@/components/ui/AiGenerateButton';
import { BulkUploadDialog, ColumnMapping, ValidationResult } from '@/components/bulk-upload';
import { Settings2, Plus, Edit, Trash2, Monitor, DoorOpen, Wrench, Box, Upload } from 'lucide-react';
import { useLookupValues, LookupValue } from '@/hooks/useLookupValues';
import { SharedRoomsControl } from '@/shared/components/branch/SharedRoomsControl';

const ICON_MAP: Record<string, React.ComponentType<any>> = {
  Monitor, DoorOpen, Wrench, Box,
};

interface Resource {
  id: string;
  resource_name: string;
  resource_type: string;
  description: string | null;
  capacity: number;
  hourly_cost: number;
  is_available: boolean;
  branch_id: string | null;
  branch?: { branch_name: string };
}

interface Branch {
  id: string;
  branch_name: string;
}

const renderResourceActions = (
  compact: boolean,
  onBulkUpload: () => void,
  onAddResource: () => void,
) => (
  <div className="flex items-center gap-2">
    <Button variant="outline" size={compact ? 'sm' : 'default'} onClick={onBulkUpload}>
      <Upload className="h-4 w-4 mr-2" />Bulk Upload
    </Button>
    <Button size={compact ? 'sm' : 'default'} onClick={onAddResource}>
      <Plus className="h-4 w-4 mr-2" />
      Add Resource
    </Button>
  </div>
);

export interface ResourceSetupProps {
  embedded?: boolean;
}

export const ResourceSetup = ({ embedded = false }: ResourceSetupProps = {}) => {
  const { clinicId } = useClinicAdminAuth();
  const { setActions, clearActions } = useClinicAdminHeaderActions();
  const { data: resourceTypes = [] } = useLookupValues('resource_type');
  const [resources, setResources] = useState<Resource[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingResource, setEditingResource] = useState<Resource | null>(null);
  const [showBulkUpload, setShowBulkUpload] = useState(false);
  const [sharedRoomsDefault, setSharedRoomsDefault] = useState(false);

  const [formData, setFormData] = useState({
    resource_name: '',
    resource_type: 'machine',
    description: '',
    capacity: '1',
    hourly_cost: '0',
    branch_id: '',
    is_available: true,
    total_shot_capacity: '',
    shot_alert_threshold: '',
    cartridge_info: '',
  });

  useEffect(() => {
    if (embedded) {
      clearActions();
      return () => clearActions();
    }
    setActions(
      renderResourceActions(
        false,
        () => setShowBulkUpload(true),
        () => {
          resetForm();
          setDialogOpen(true);
        },
      ),
    );
    return () => clearActions();
  }, [embedded, setActions, clearActions, branches, sharedRoomsDefault]);

  useEffect(() => {
    setResources([]);
    setBranches([]);
    setEditingResource(null);
    setDialogOpen(false);
    if (clinicId) {
      fetchResources();
      fetchBranches();
    } else {
      setLoading(false);
    }
  }, [clinicId]);

  const fetchResources = async () => {
    if (!clinicId) return;
    const { data: clinic } = await supabase.from('clinics').select('shared_rooms_default').eq('id', clinicId).single();
    setSharedRoomsDefault(clinic?.shared_rooms_default ?? false);
    const { data, error } = await supabase
      .from('clinic_resources')
      .select(`
        *,
        branch:clinic_branches(branch_name)
      `)
      .eq('clinic_id', clinicId)
      .eq('is_active', true)
      .is('deleted_at', null)
      .order('resource_name');

    if (error) {
      toast.error('Error fetching resources');
    } else {
      setResources(data || []);
    }
    setLoading(false);
  };

  const fetchBranches = async () => {
    const { data } = await supabase
      .from('clinic_branches')
      .select('id, branch_name')
      .eq('clinic_id', clinicId)
      .eq('is_active', true);
    
    setBranches(data || []);
  };

  const resetForm = () => {
    setFormData({
      resource_name: '',
      resource_type: 'machine',
      description: '',
      capacity: '1',
      hourly_cost: '0',
      branch_id: sharedRoomsDefault ? '' : branches[0]?.id ?? '',
      is_available: true,
      total_shot_capacity: '',
      shot_alert_threshold: '',
      cartridge_info: '',
    });
    setEditingResource(null);
  };

  const openEditDialog = (resource: any) => {
    setEditingResource(resource);
    setFormData({
      resource_name: resource.resource_name,
      resource_type: resource.resource_type,
      description: resource.description || '',
      capacity: resource.capacity.toString(),
      hourly_cost: resource.hourly_cost.toString(),
      branch_id: resource.branch_id || '',
      is_available: resource.is_available,
      total_shot_capacity: resource.total_shot_capacity?.toString() || '',
      shot_alert_threshold: resource.shot_alert_threshold?.toString() || '',
      cartridge_info: resource.cartridge_info || '',
    });
    setDialogOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clinicId) return;

    const payload: any = {
      clinic_id: clinicId,
      resource_name: formData.resource_name,
      resource_type: formData.resource_type,
      description: formData.description || null,
      capacity: parseInt(formData.capacity) || 1,
      hourly_cost: parseFloat(formData.hourly_cost) || 0,
      branch_id: formData.branch_id || null,
      is_available: formData.is_available,
      total_shot_capacity: formData.total_shot_capacity ? parseInt(formData.total_shot_capacity) : null,
      shot_alert_threshold: formData.shot_alert_threshold ? parseInt(formData.shot_alert_threshold) : null,
      cartridge_info: formData.cartridge_info || null,
    };

    try {
      if (editingResource) {
        if (editingResource.resource_type === 'room' && editingResource.branch_id !== payload.branch_id) {
          const { error } = await supabase.rpc('manage_clinic_room', { p_clinic_id: clinicId, p_action: 'scope', p_room_id: editingResource.id, p_branch_id: payload.branch_id ?? undefined });
          if (error) throw error;
        }
        const { error } = await supabase
          .from('clinic_resources')
          .update(payload)
          .eq('id', editingResource.id).eq('clinic_id', clinicId);

        if (error) throw error;
        toast.success('Resource updated');
      } else {
        const { error } = await supabase
          .from('clinic_resources')
          .insert(payload);

        if (error) throw error;
        toast.success('Resource created');
      }

      setDialogOpen(false);
      resetForm();
      fetchResources();
    } catch (error) {
      console.error('Error saving resource:', error);
      toast.error((error as { message?: string }).message ?? 'Failed to save resource');
    }
  };

  const deleteResource = async (id: string) => {
    if (!clinicId) return;
    if (!confirm('Are you sure you want to delete this resource?')) return;

    const { error } = await supabase
      .from('clinic_resources')
      .delete()
      .eq('id', id).eq('clinic_id', clinicId);

    if (error) {
      toast.error('Failed to delete resource');
    } else {
      toast.success('Resource deleted');
      fetchResources();
    }
  };

  const toggleAvailability = async (id: string, current: boolean) => {
    if (!clinicId) return;
    const { error } = await supabase
      .from('clinic_resources')
      .update({ is_available: !current })
      .eq('id', id).eq('clinic_id', clinicId);

    if (!error) {
      fetchResources();
    }
  };

  const getTypeIcon = (type: string) => {
    const meta = resourceTypes.find(t => t.value_code === type)?.metadata;
    const iconName = meta?.icon || 'Box';
    const Icon = ICON_MAP[iconName] || Box;
    return <Icon className="h-5 w-5" />;
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'machine': return 'bg-blue-100 text-blue-800';
      case 'room': return 'bg-green-100 text-green-800';
      case 'equipment': return 'bg-purple-100 text-purple-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <div className="space-y-6">
      {embedded && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-stone-200 bg-[#FEFEFD] px-4 py-3">
          <p className="text-xs text-stone-600">
            Manage shared procedure rooms, equipment, and machine capacities across branches.
          </p>
          {renderResourceActions(
            true,
            () => setShowBulkUpload(true),
            () => {
              resetForm();
              setDialogOpen(true);
            },
          )}
        </div>
      )}
      {clinicId && <SharedRoomsControl clinicId={clinicId} onChanged={fetchResources} />}
      <Dialog open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (!open) resetForm(); }}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{editingResource ? 'Edit' : 'Add'} Resource</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <AiGenerateButton
                masterType="resource"
                placeholder="e.g., Fractional CO2 Laser Machine"
                onGenerated={(data) => setFormData(prev => ({
                  ...prev,
                  resource_name: data.resource_name || prev.resource_name,
                  resource_type: data.resource_type || prev.resource_type,
                  description: data.description || prev.description,
                  capacity: data.capacity?.toString() || prev.capacity,
                  hourly_cost: data.hourly_cost?.toString() || prev.hourly_cost,
                  is_available: data.is_available ?? prev.is_available,
                }))}
              />
              <div className="space-y-2">
                <Label>Resource Name</Label>
                <Input
                  placeholder="e.g., Laser Machine 1"
                  value={formData.resource_name}
                  onChange={(e) => setFormData({ ...formData, resource_name: e.target.value })}
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Type</Label>
                  <Select 
                    value={formData.resource_type} 
                    onValueChange={(value: any) => setFormData({ ...formData, resource_type: value, branch_id: value === 'room' && sharedRoomsDefault ? '' : formData.branch_id })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {resourceTypes.map((type) => {
                        const Icon = ICON_MAP[type.metadata?.icon] || Box;
                        return (
                          <SelectItem key={type.value_code} value={type.value_code}>
                            <span className="flex items-center gap-2">
                              <Icon className="h-4 w-4" />
                              {type.value_label}
                            </span>
                          </SelectItem>
                        );
                      })}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Branch</Label>
                  <Select 
                    value={formData.branch_id || 'all'} 
                    onValueChange={(value) => setFormData({ ...formData, branch_id: value === 'all' ? '' : value })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="All branches" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Branches / Entire Clinic</SelectItem>
                      {branches.map((branch) => (
                        <SelectItem key={branch.id} value={branch.id}>
                          {branch.branch_name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-2">
                <Label>Description</Label>
                <Textarea
                  placeholder="Optional description..."
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Capacity</Label>
                  <Input
                    type="number"
                    value={formData.capacity}
                    onChange={(e) => setFormData({ ...formData, capacity: e.target.value })}
                    min="1"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Hourly Cost (₹)</Label>
                  <Input
                    type="number"
                    value={formData.hourly_cost}
                    onChange={(e) => setFormData({ ...formData, hourly_cost: e.target.value })}
                    min="0"
                  />
                </div>
              </div>
              {/* Shot Tracking Fields - for equipment/machine types */}
              {(formData.resource_type === 'equipment' || formData.resource_type === 'machine') && (
                <div className="space-y-3 rounded-lg border p-3 bg-muted/30">
                  <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Shot / Pulse Tracking</Label>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label className="text-xs">Total Shot Capacity</Label>
                      <Input
                        type="number"
                        placeholder="e.g., 50000"
                        value={formData.total_shot_capacity}
                        onChange={(e) => setFormData({ ...formData, total_shot_capacity: e.target.value })}
                        min="0"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Alert Threshold</Label>
                      <Input
                        type="number"
                        placeholder="e.g., 5000"
                        value={formData.shot_alert_threshold}
                        onChange={(e) => setFormData({ ...formData, shot_alert_threshold: e.target.value })}
                        min="0"
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Cartridge / Tip Info</Label>
                    <Input
                      placeholder="e.g., Cartridge #3, Tip Model XL"
                      value={formData.cartridge_info}
                      onChange={(e) => setFormData({ ...formData, cartridge_info: e.target.value })}
                    />
                  </div>
                </div>
              )}
              <div className="flex items-center justify-between">
                <Label>Available</Label>
                <Switch
                  checked={formData.is_available}
                  onCheckedChange={(checked) => setFormData({ ...formData, is_available: checked })}
                />
              </div>
              <Button type="submit" className="w-full">
                {editingResource ? 'Update' : 'Add'} Resource
              </Button>
            </form>
          </DialogContent>
        </Dialog>

        {loading ? (
        <div className="text-center py-12 text-muted-foreground">Loading...</div>
      ) : resources.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Settings2 className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <p className="text-muted-foreground">No resources configured</p>
            <p className="text-sm text-muted-foreground">Add machines, rooms, or equipment to manage bookings</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {resources.map((resource) => (
            <Card key={resource.id} className={!resource.is_available ? 'opacity-60' : ''}>
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2">
                    <div className={`p-2 rounded-lg ${getTypeColor(resource.resource_type)}`}>
                      {getTypeIcon(resource.resource_type)}
                    </div>
                    <div>
                      <CardTitle className="text-base">{resource.resource_name}</CardTitle>
                      {resource.branch && (
                        <p className="text-xs text-muted-foreground">{resource.branch.branch_name}</p>
                      )}
                    </div>
                  </div>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon" onClick={() => openEditDialog(resource)}>
                      <Edit className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => deleteResource(resource.id)}>
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {resource.description && (
                  <p className="text-sm text-muted-foreground mb-3 line-clamp-2">
                    {resource.description}
                  </p>
                )}
                <div className="flex items-center justify-between text-sm">
                  <div className="flex gap-3">
                    <span className="text-muted-foreground">
                      Capacity: <strong>{resource.capacity}</strong>
                    </span>
                    {resource.hourly_cost > 0 && (
                      <span className="text-muted-foreground">
                        ₹{resource.hourly_cost}/hr
                      </span>
                    )}
                  </div>
                  <Switch
                    checked={resource.is_available}
                    onCheckedChange={() => toggleAvailability(resource.id, resource.is_available)}
                  />
                </div>
                {(resource as any).total_shot_capacity && (
                  <div className="mt-2 text-xs text-muted-foreground">
                    Shots: {((resource as any).shots_used || 0).toLocaleString()} / {(resource as any).total_shot_capacity.toLocaleString()}
                  </div>
                )}
                <Badge 
                  variant={resource.is_available ? 'default' : 'secondary'} 
                  className="mt-3"
                >
                  {resource.is_available ? 'Available' : 'Unavailable'}
                </Badge>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {clinicId && (
        <BulkUploadDialog
          open={showBulkUpload}
          onClose={() => setShowBulkUpload(false)}
          entityType="resource"
          clinicId={clinicId}
          branchId={null}
          onComplete={fetchResources}
          templateColumns={[
            { templateColumn: 'Resource Name', required: true },
            { templateColumn: 'Resource Type', required: false, description: 'machine, room, equipment, other' },
            { templateColumn: 'Description', required: false },
            { templateColumn: 'Capacity', required: false, description: 'Default 1' },
            { templateColumn: 'Hourly Cost', required: false, description: 'INR per hour' },
          ]}
          validateRow={(row, idx) => {
            if (!row['Resource Name']?.trim()) return { row: idx, status: 'error' as const, message: 'Resource Name required', data: row };
            return { row: idx, status: 'valid' as const, data: row };
          }}
          importData={async (rows) => {
            const records = rows.map(r => ({
              clinic_id: clinicId,
              resource_name: r['Resource Name']?.trim(),
              resource_type: r['Resource Type']?.trim().toLowerCase() || 'other',
              description: r['Description']?.trim() || null,
              capacity: parseInt(r['Capacity']) || 1,
              hourly_cost: parseFloat(r['Hourly Cost']) || 0,
              is_available: true,
            }));
            const { error } = await supabase.from('clinic_resources').insert(records);
            if (error) throw error;
            return { success: records.length, failed: 0 };
          }}
        />
      )}
    </div>
  );
};
