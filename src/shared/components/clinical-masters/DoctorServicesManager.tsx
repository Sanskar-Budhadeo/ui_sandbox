import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Plus, Trash2, Image as ImageIcon, GripVertical } from "lucide-react";
import { EnhancedCard } from "@/components/ui/enhanced-card";
import { Switch } from "@/components/ui/switch";

interface Service {
  id: string;
  service_name: string;
  description: string;
  image_url: string | null;
  display_order: number;
  is_active: boolean;
}

interface DoctorServicesManagerProps {
  doctorId: string;
  branchId?: string | null;
}

export const DoctorServicesManager: React.FC<DoctorServicesManagerProps> = ({ doctorId, branchId }) => {
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();
  const [editingService, setEditingService] = useState<Partial<Service> | null>(null);

  useEffect(() => {
    fetchServices();
  }, [doctorId, branchId]);

  const fetchServices = async () => {
    try {
      let query = supabase
        .from('doctor_services')
        .select('*')
        .eq('doctor_id', doctorId)
        .order('display_order', { ascending: true });
      if (branchId) {
        query = query.or(`branch_id.eq.${branchId},branch_id.is.null`);
      }
      const { data, error } = await query;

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
        // Create new service
        const { error } = await supabase
          .from('doctor_services')
          .insert({
            doctor_id: doctorId,
            service_name: editingService.service_name,
            description: editingService.description,
            image_url: editingService.image_url,
            display_order: editingService.display_order || 0,
            is_active: editingService.is_active ?? true,
            branch_id: branchId || null,
          } as any);

        if (error) throw error;
      }

      toast({
        title: "Success",
        description: "Service saved successfully",
      });

      setEditingService(null);
      await fetchServices();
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

  const handleDeleteService = async (id: string) => {
    if (!confirm('Are you sure you want to delete this service?')) return;

    try {
      const { error } = await supabase
        .from('doctor_services')
        .delete()
        .eq('id', id);

      if (error) throw error;

      toast({
        title: "Success",
        description: "Service deleted successfully",
      });

      await fetchServices();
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

      await fetchServices();
    } catch (error) {
      console.error('Error toggling service:', error);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Kiosk Services</CardTitle>
            <Button onClick={handleAddService}>
              <Plus className="h-4 w-4 mr-2" />
              Add Service
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Manage the services displayed on your kiosk welcome screen. These will appear in the "Our Services" carousel.
          </p>

          <div className="space-y-4">
            {services.map((service) => (
              <EnhancedCard key={service.id} className="p-4">
                <div className="flex items-start gap-4">
                  <div className="flex items-center">
                    <GripVertical className="h-5 w-5 text-muted-foreground" />
                  </div>
                  
                  <div className="flex-1 space-y-2">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <h4 className="font-semibold">{service.service_name}</h4>
                        <p className="text-sm text-muted-foreground mt-1">{service.description}</p>
                        {service.image_url && (
                          <p className="text-xs text-muted-foreground mt-1">
                            Image: {service.image_url}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-2 ml-4">
                        <div className="flex items-center gap-2">
                          <Label className="text-sm">Active</Label>
                          <Switch
                            checked={service.is_active}
                            onCheckedChange={() => handleToggleActive(service)}
                          />
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setEditingService(service)}
                        >
                          Edit
                        </Button>
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => handleDeleteService(service.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              </EnhancedCard>
            ))}

            {services.length === 0 && (
              <div className="text-center py-8 text-muted-foreground">
                No services added yet. Click "Add Service" to get started.
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {editingService && (
        <Card>
          <CardHeader>
            <CardTitle>{editingService.id ? 'Edit Service' : 'New Service'}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Service Name *</Label>
              <Input
                value={editingService.service_name || ''}
                onChange={(e) =>
                  setEditingService({ ...editingService, service_name: e.target.value })
                }
                placeholder="e.g., Premium Skin Analysis"
              />
            </div>

            <div className="space-y-2">
              <Label>Description *</Label>
              <Textarea
                value={editingService.description || ''}
                onChange={(e) =>
                  setEditingService({ ...editingService, description: e.target.value })
                }
                placeholder="Brief description of the service"
                rows={3}
              />
            </div>

            <div className="space-y-2">
              <Label>Image/Emoji (Optional)</Label>
              <div className="flex gap-2">
                <Input
                  value={editingService.image_url || ''}
                  onChange={(e) =>
                    setEditingService({ ...editingService, image_url: e.target.value })
                  }
                  placeholder="Emoji (🌟) or image URL"
                />
              </div>
              <p className="text-xs text-muted-foreground">
                Enter an emoji or image URL to display with your service
              </p>
            </div>

            <div className="flex items-center gap-2">
              <Switch
                checked={editingService.is_active ?? true}
                onCheckedChange={(checked) =>
                  setEditingService({ ...editingService, is_active: checked })
                }
              />
              <Label>Active (show on kiosk)</Label>
            </div>

            <div className="flex justify-end gap-3">
              <Button
                variant="outline"
                onClick={() => setEditingService(null)}
                disabled={saving}
              >
                Cancel
              </Button>
              <Button onClick={handleSaveService} disabled={saving}>
                {saving ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  'Save Service'
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default DoctorServicesManager;
