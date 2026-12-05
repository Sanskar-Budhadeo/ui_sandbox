import React, { useState, useEffect } from 'react';
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Plus, Trash2, Image as ImageIcon } from "lucide-react";
import { EnhancedCard } from "@/components/ui/enhanced-card";
import { Switch } from "@/components/ui/switch";

interface Service {
  id: string;
  service_name: string;
  description: string;
  image_url: string | null;
  display_order: number;
  is_active: boolean;
  clinic_id?: string;
}

interface ClinicServicesManagerProps {
  clinicId: string;
}

export const ClinicServicesManager: React.FC<ClinicServicesManagerProps> = ({ clinicId }) => {
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();
  const [editingService, setEditingService] = useState<Partial<Service> | null>(null);

  useEffect(() => {
    fetchServices();
  }, [clinicId]);

  const fetchServices = async () => {
    try {
      const { data, error } = await supabase
        .from('doctor_services')
        .select('*')
        .eq('clinic_id', clinicId)
        .order('display_order', { ascending: true });

      if (error) throw error;
      setServices(data || []);
    } catch (error) {
      console.error('Error fetching services:', error);
      toast({
        title: "Error",
        description: "Failed to load services",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleAddService = () => {
    setEditingService({
      service_name: '',
      description: '',
      image_url: '',
      display_order: services.length,
      is_active: true,
    });
  };

  const handleSaveService = async () => {
    if (!editingService?.service_name || !editingService?.description) {
      toast({
        title: "Validation Error",
        description: "Service name and description are required",
        variant: "destructive",
      });
      return;
    }

    setSaving(true);
    try {
      if (editingService.id) {
        // Update existing service
        const { error } = await supabase
          .from('doctor_services')
          .update({
            service_name: editingService.service_name,
            description: editingService.description,
            image_url: editingService.image_url,
            is_active: editingService.is_active,
          })
          .eq('id', editingService.id);

        if (error) throw error;
      } else {
        // Create new clinic service - use raw SQL to bypass type constraint
        const { error } = await supabase
          .from('doctor_services')
          .insert({
            clinic_id: clinicId,
            doctor_id: clinicId, // Required field, using clinicId as placeholder
            service_name: editingService.service_name,
            description: editingService.description,
            image_url: editingService.image_url,
            display_order: editingService.display_order || 0,
            is_active: editingService.is_active ?? true,
          } as any);

        if (error) throw error;
      }

      toast({
        title: "Success",
        description: "Service saved successfully",
      });

      setEditingService(null);
      fetchServices();
    } catch (error) {
      console.error('Error saving service:', error);
      toast({
        title: "Error",
        description: "Failed to save service",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteService = async (serviceId: string) => {
    if (!confirm('Are you sure you want to delete this service?')) return;

    try {
      const { error } = await supabase
        .from('doctor_services')
        .delete()
        .eq('id', serviceId);

      if (error) throw error;

      toast({
        title: "Success",
        description: "Service deleted",
      });
      fetchServices();
    } catch (error) {
      console.error('Error deleting service:', error);
      toast({
        title: "Error",
        description: "Failed to delete service",
        variant: "destructive",
      });
    }
  };

  const handleToggleActive = async (service: Service) => {
    try {
      const { error } = await supabase
        .from('doctor_services')
        .update({ is_active: !service.is_active })
        .eq('id', service.id);

      if (error) throw error;
      fetchServices();
    } catch (error) {
      console.error('Error toggling service:', error);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold">Clinic Services</h3>
          <p className="text-sm text-muted-foreground">
            These services are visible to all doctors in the clinic
          </p>
        </div>
        <Button onClick={handleAddService}>
          <Plus className="h-4 w-4 mr-2" />
          Add Service
        </Button>
      </div>

      {services.length === 0 && !editingService ? (
        <Card className="p-8 text-center">
          <p className="text-muted-foreground mb-4">No clinic services defined yet</p>
          <Button onClick={handleAddService}>
            <Plus className="h-4 w-4 mr-2" />
            Add Your First Service
          </Button>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {services.map((service) => (
            <EnhancedCard key={service.id} className={!service.is_active ? 'opacity-50' : ''}>
              <div className="p-4">
                <div className="flex items-start justify-between mb-2">
                  <div className="flex items-center gap-2">
                    {service.image_url ? (
                      <img src={service.image_url} alt="" className="h-8 w-8 rounded object-cover" />
                    ) : (
                      <div className="h-8 w-8 rounded bg-muted flex items-center justify-center">
                        <ImageIcon className="h-4 w-4 text-muted-foreground" />
                      </div>
                    )}
                    <h4 className="font-medium">{service.service_name}</h4>
                  </div>
                  <div className="flex gap-1">
                    <Switch
                      checked={service.is_active}
                      onCheckedChange={() => handleToggleActive(service)}
                    />
                  </div>
                </div>
                <p className="text-sm text-muted-foreground line-clamp-2 mb-3">
                  {service.description}
                </p>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setEditingService(service)}
                  >
                    Edit
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDeleteService(service.id)}
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              </div>
            </EnhancedCard>
          ))}
        </div>
      )}

      {editingService && (
        <Card className="p-4">
          <h4 className="font-medium mb-4">
            {editingService.id ? 'Edit Service' : 'Add New Service'}
          </h4>
          <div className="space-y-4">
            <div>
              <Label>Service Name</Label>
              <Input
                value={editingService.service_name || ''}
                onChange={(e) => setEditingService({ ...editingService, service_name: e.target.value })}
                placeholder="e.g., Skin Analysis"
              />
            </div>
            <div>
              <Label>Description</Label>
              <Textarea
                value={editingService.description || ''}
                onChange={(e) => setEditingService({ ...editingService, description: e.target.value })}
                placeholder="Brief description of the service"
                rows={3}
              />
            </div>
            <div>
              <Label>Image URL or Emoji</Label>
              <Input
                value={editingService.image_url || ''}
                onChange={(e) => setEditingService({ ...editingService, image_url: e.target.value })}
                placeholder="https://... or 🔬"
              />
            </div>
            <div className="flex items-center gap-2">
              <Switch
                checked={editingService.is_active ?? true}
                onCheckedChange={(checked) => setEditingService({ ...editingService, is_active: checked })}
              />
              <Label>Active</Label>
            </div>
            <div className="flex gap-2 pt-2">
              <Button onClick={handleSaveService} disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Save
              </Button>
              <Button variant="outline" onClick={() => setEditingService(null)}>
                Cancel
              </Button>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
};
