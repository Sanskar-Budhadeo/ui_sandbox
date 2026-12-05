import React, { useState, useEffect } from 'react';
import { Plus, Trash2, GripVertical, Loader2, ScanLine } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

type ScanType = 'facial' | 'hair' | 'skin' | 'targeted' | null;

interface ProcedureService {
  id?: string;
  procedure_id: string;
  service_name: string;
  service_description?: string;
  default_price: number;
  duration_minutes: number;
  is_included: boolean;
  display_order: number;
  requires_ai_scan?: boolean;
  scan_type?: ScanType;
}

interface ProcedureServicesEditorProps {
  procedureId: string;
  procedureName: string;
}

export function ProcedureServicesEditor({ procedureId, procedureName }: ProcedureServicesEditorProps) {
  const [services, setServices] = useState<ProcedureService[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [newService, setNewService] = useState({
    service_name: '',
    default_price: 0,
    duration_minutes: 30,
    is_included: true,
    requires_ai_scan: false,
    scan_type: null as ScanType
  });

  useEffect(() => {
    fetchServices();
  }, [procedureId]);

  const fetchServices = async () => {
    try {
      const { data, error } = await supabase
        .from('procedure_services')
        .select('*')
        .eq('procedure_id', procedureId)
        .order('display_order');
      
      if (error) throw error;
      // Cast the scan_type to our ScanType
      const typedData = (data || []).map(service => ({
        ...service,
        scan_type: service.scan_type as ScanType
      }));
      setServices(typedData);
    } catch (error) {
      console.error('Error fetching procedure services:', error);
      toast.error('Failed to load services');
    } finally {
      setLoading(false);
    }
  };

  const addService = async () => {
    if (!newService.service_name.trim()) {
      toast.error('Service name is required');
      return;
    }

    setSaving(true);
    try {
      // Services are clinic-scoped — inherit the clinic from the parent procedure.
      const { data: parent, error: parentError } = await supabase
        .from('clinic_procedures')
        .select('clinic_id')
        .eq('id', procedureId)
        .maybeSingle();
      if (parentError) throw parentError;
      if (!parent?.clinic_id) throw new Error('Procedure is not linked to a clinic');

      const { error } = await supabase
        .from('procedure_services')
        .insert({
          clinic_id: parent.clinic_id,
          procedure_id: procedureId,
          service_name: newService.service_name,
          default_price: newService.default_price,
          duration_minutes: newService.duration_minutes,
          is_included: newService.is_included,
          display_order: services.length,
          requires_ai_scan: newService.requires_ai_scan,
          scan_type: newService.requires_ai_scan ? newService.scan_type : null
        });
      
      if (error) throw error;
      
      toast.success('Service added');
      setNewService({ service_name: '', default_price: 0, duration_minutes: 30, is_included: true, requires_ai_scan: false, scan_type: null });
      fetchServices();
    } catch (error) {
      console.error('Error adding service:', error);
      toast.error('Failed to add service');
    } finally {
      setSaving(false);
    }
  };

  const updateService = async (id: string, updates: Partial<ProcedureService>) => {
    try {
      const { error } = await supabase
        .from('procedure_services')
        .update(updates)
        .eq('id', id);
      
      if (error) throw error;
      
      setServices(services.map(s => s.id === id ? { ...s, ...updates } : s));
    } catch (error) {
      console.error('Error updating service:', error);
      toast.error('Failed to update service');
    }
  };

  const deleteService = async (id: string) => {
    try {
      const { error } = await supabase
        .from('procedure_services')
        .delete()
        .eq('id', id);
      
      if (error) throw error;
      
      setServices(services.filter(s => s.id !== id));
      toast.success('Service removed');
    } catch (error) {
      console.error('Error deleting service:', error);
      toast.error('Failed to remove service');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h4 className="text-sm font-medium">Services for {procedureName}</h4>
          <p className="text-xs text-muted-foreground">
            Pre-mapped services will be automatically added when this procedure is booked
          </p>
        </div>
        <Badge variant="secondary">{services.length} services</Badge>
      </div>

      {/* Existing Services */}
      <div className="space-y-2">
        {services.map((service) => (
          <div 
            key={service.id} 
            className="flex flex-col gap-2 p-3 border rounded-lg bg-muted/30"
          >
            <div className="flex items-center gap-3">
              <GripVertical className="h-4 w-4 text-muted-foreground cursor-move" />
              
              <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <Input 
                  value={service.service_name}
                  onChange={(e) => updateService(service.id!, { service_name: e.target.value })}
                  placeholder="Service name"
                  className="bg-background"
                />
                <Input 
                  type="number"
                  value={service.default_price}
                  onChange={(e) => updateService(service.id!, { default_price: parseFloat(e.target.value) || 0 })}
                  placeholder="Price"
                  className="bg-background"
                />
                <Input 
                  type="number"
                  value={service.duration_minutes}
                  onChange={(e) => updateService(service.id!, { duration_minutes: parseInt(e.target.value) || 30 })}
                  placeholder="Duration"
                  className="bg-background"
                />
                <div className="flex items-center gap-2">
                  <Switch
                    checked={service.is_included}
                    onCheckedChange={(checked) => updateService(service.id!, { is_included: checked })}
                  />
                  <Label className="text-xs">Included</Label>
                </div>
              </div>

              <Button
                variant="ghost"
                size="icon"
                onClick={() => deleteService(service.id!)}
                className="text-destructive hover:text-destructive"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>

            {/* AI Scan Configuration Row */}
            <div className="flex items-center gap-3 pl-7">
              <div className="flex items-center gap-2">
                <Switch
                  checked={service.requires_ai_scan || false}
                  onCheckedChange={(checked) => updateService(service.id!, { 
                    requires_ai_scan: checked,
                    scan_type: checked ? (service.scan_type || 'facial') : null
                  })}
                />
                <ScanLine size={14} className="text-muted-foreground" />
                <Label className="text-xs">Requires AI Scan</Label>
              </div>
              
              {service.requires_ai_scan && (
                <Select
                  value={service.scan_type || 'facial'}
                  onValueChange={(value: ScanType) => updateService(service.id!, { scan_type: value })}
                >
                  <SelectTrigger className="w-[140px] h-8 text-xs">
                    <SelectValue placeholder="Scan type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="facial">Facial Scan</SelectItem>
                    <SelectItem value="hair">Hair Scan</SelectItem>
                    <SelectItem value="skin">Skin Scan</SelectItem>
                    <SelectItem value="targeted">Targeted Scan</SelectItem>
                  </SelectContent>
                </Select>
              )}
              
              {service.requires_ai_scan && service.scan_type && (
                <Badge variant="secondary" className="text-[10px]">
                  {service.scan_type.charAt(0).toUpperCase() + service.scan_type.slice(1)} Scan Required
                </Badge>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Add New Service */}
      <div className="flex flex-col gap-2 p-3 border border-dashed rounded-lg">
        <div className="flex items-center gap-3">
          <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <Input 
              value={newService.service_name}
              onChange={(e) => setNewService({ ...newService, service_name: e.target.value })}
              placeholder="Service name"
            />
            <Input 
              type="number"
              value={newService.default_price}
              onChange={(e) => setNewService({ ...newService, default_price: parseFloat(e.target.value) || 0 })}
              placeholder="Price (₹)"
            />
            <Input 
              type="number"
              value={newService.duration_minutes}
              onChange={(e) => setNewService({ ...newService, duration_minutes: parseInt(e.target.value) || 30 })}
              placeholder="Duration (mins)"
            />
            <div className="flex items-center gap-2">
              <Switch
                checked={newService.is_included}
                onCheckedChange={(checked) => setNewService({ ...newService, is_included: checked })}
              />
              <Label className="text-xs">Included</Label>
            </div>
          </div>

          <Button
            variant="outline"
            size="icon"
            onClick={addService}
            disabled={saving}
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
          </Button>
        </div>

        {/* AI Scan Configuration for New Service */}
        <div className="flex items-center gap-3 pl-3">
          <div className="flex items-center gap-2">
            <Switch
              checked={newService.requires_ai_scan}
              onCheckedChange={(checked) => setNewService({ 
                ...newService, 
                requires_ai_scan: checked,
                scan_type: checked ? 'facial' : null
              })}
            />
            <ScanLine size={14} className="text-muted-foreground" />
            <Label className="text-xs">Requires AI Scan</Label>
          </div>
          
          {newService.requires_ai_scan && (
            <Select
              value={newService.scan_type || 'facial'}
              onValueChange={(value: ScanType) => setNewService({ ...newService, scan_type: value })}
            >
              <SelectTrigger className="w-[140px] h-8 text-xs">
                <SelectValue placeholder="Scan type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="facial">Facial Scan</SelectItem>
                <SelectItem value="hair">Hair Scan</SelectItem>
                <SelectItem value="skin">Skin Scan</SelectItem>
                <SelectItem value="targeted">Targeted Scan</SelectItem>
              </SelectContent>
            </Select>
          )}
        </div>
      </div>

      <div className="space-y-1 text-xs text-muted-foreground">
        <p>💡 "Included" services are automatically added to appointments. Optional services can be selected during booking.</p>
        <p>🔬 Services marked "Requires AI Scan" will auto-route patients to the appropriate scan at kiosk check-in.</p>
      </div>
    </div>
  );
}
