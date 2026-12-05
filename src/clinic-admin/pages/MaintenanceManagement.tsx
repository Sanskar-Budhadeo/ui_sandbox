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
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from 'sonner';
import { Wrench, Plus, Edit, Trash2, Calendar, Clock, AlertTriangle } from 'lucide-react';
import { format, addDays } from 'date-fns';
import { useLookupValues, getLookupLabel } from '@/hooks/useLookupValues';

interface Resource {
  id: string;
  resource_name: string;
}

interface Maintenance {
  id: string;
  resource_id: string;
  maintenance_type: string;
  title: string;
  description: string | null;
  start_datetime: string;
  end_datetime: string;
  is_recurring: boolean;
  recurrence_pattern: any;
  status: string;
  resource?: { resource_name: string };
}

export const MaintenanceManagement = () => {
  const { clinicId, user } = useClinicAdminAuth();
  const { setActions, clearActions } = useClinicAdminHeaderActions();
  const { data: maintenanceTypes = [] } = useLookupValues('maintenance_type');
  const [resources, setResources] = useState<Resource[]>([]);
  const [maintenances, setMaintenances] = useState<Maintenance[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingMaintenance, setEditingMaintenance] = useState<Maintenance | null>(null);
  const [filter, setFilter] = useState<'all' | 'upcoming' | 'completed'>('upcoming');

  const [formData, setFormData] = useState({
    resource_id: '',
    maintenance_type: 'scheduled',
    title: '',
    description: '',
    start_date: format(new Date(), 'yyyy-MM-dd'),
    start_time: '09:00',
    end_date: format(new Date(), 'yyyy-MM-dd'),
    end_time: '10:00',
    is_recurring: false
  });

  useEffect(() => {
    setActions(
      <Button onClick={() => { resetForm(); setDialogOpen(true); }}>
        <Plus className="h-4 w-4 mr-2" />
        Schedule Maintenance
      </Button>
    );
    return () => clearActions();
  }, [setActions, clearActions]);

  useEffect(() => {
    if (clinicId) {
      fetchResources();
      fetchMaintenances();
    }
  }, [clinicId, filter]);

  const fetchResources = async () => {
    const { data } = await supabase
      .from('clinic_resources')
      .select('id, resource_name')
      .eq('clinic_id', clinicId)
      .order('resource_name');

    setResources(data || []);
  };

  const fetchMaintenances = async () => {
    let query = supabase
      .from('resource_maintenance')
      .select(`
        *,
        resource:clinic_resources(resource_name)
      `)
      .order('start_datetime', { ascending: true });

    // Filter by clinic through resource
    query = query.in('resource_id', 
      (await supabase
        .from('clinic_resources')
        .select('id')
        .eq('clinic_id', clinicId)
      ).data?.map(r => r.id) || []
    );

    if (filter === 'upcoming') {
      query = query.gte('start_datetime', new Date().toISOString())
                   .neq('status', 'completed')
                   .neq('status', 'cancelled');
    } else if (filter === 'completed') {
      query = query.eq('status', 'completed');
    }

    const { data, error } = await query.limit(50);

    if (!error) {
      setMaintenances(data || []);
    }
    setLoading(false);
  };

  const resetForm = () => {
    setFormData({
      resource_id: resources[0]?.id || '',
      maintenance_type: 'scheduled',
      title: '',
      description: '',
      start_date: format(new Date(), 'yyyy-MM-dd'),
      start_time: '09:00',
      end_date: format(new Date(), 'yyyy-MM-dd'),
      end_time: '10:00',
      is_recurring: false
    });
    setEditingMaintenance(null);
  };

  const openEditDialog = (maintenance: Maintenance) => {
    const startDate = new Date(maintenance.start_datetime);
    const endDate = new Date(maintenance.end_datetime);
    
    setEditingMaintenance(maintenance);
    setFormData({
      resource_id: maintenance.resource_id,
      maintenance_type: maintenance.maintenance_type,
      title: maintenance.title,
      description: maintenance.description || '',
      start_date: format(startDate, 'yyyy-MM-dd'),
      start_time: format(startDate, 'HH:mm'),
      end_date: format(endDate, 'yyyy-MM-dd'),
      end_time: format(endDate, 'HH:mm'),
      is_recurring: maintenance.is_recurring
    });
    setDialogOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.resource_id) {
      toast.error('Please select a resource');
      return;
    }

    const startDatetime = new Date(`${formData.start_date}T${formData.start_time}`);
    const endDatetime = new Date(`${formData.end_date}T${formData.end_time}`);

    if (endDatetime <= startDatetime) {
      toast.error('End time must be after start time');
      return;
    }

    const payload = {
      resource_id: formData.resource_id,
      maintenance_type: formData.maintenance_type,
      title: formData.title,
      description: formData.description || null,
      start_datetime: startDatetime.toISOString(),
      end_datetime: endDatetime.toISOString(),
      is_recurring: formData.is_recurring,
      recurrence_pattern: formData.is_recurring ? { frequency: 'weekly' } : null,
      status: 'scheduled',
      created_by: user?.id
    };

    try {
      if (editingMaintenance) {
        const { error } = await supabase
          .from('resource_maintenance')
          .update(payload)
          .eq('id', editingMaintenance.id);

        if (error) throw error;
        toast.success('Maintenance updated');
      } else {
        const { error } = await supabase
          .from('resource_maintenance')
          .insert(payload);

        if (error) throw error;
        toast.success('Maintenance scheduled');
      }

      setDialogOpen(false);
      resetForm();
      fetchMaintenances();
    } catch (error) {
      console.error('Error saving maintenance:', error);
      toast.error('Failed to save maintenance');
    }
  };

  const updateStatus = async (id: string, status: string) => {
    const { error } = await supabase
      .from('resource_maintenance')
      .update({ status })
      .eq('id', id);

    if (!error) {
      toast.success(`Maintenance marked as ${status}`);
      fetchMaintenances();
    }
  };

  const deleteMaintenance = async (id: string) => {
    if (!confirm('Delete this maintenance schedule?')) return;

    const { error } = await supabase
      .from('resource_maintenance')
      .delete()
      .eq('id', id);

    if (!error) {
      toast.success('Maintenance deleted');
      fetchMaintenances();
    }
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'emergency': return 'bg-red-100 text-red-800';
      case 'scheduled': return 'bg-blue-100 text-blue-800';
      case 'cleaning': return 'bg-green-100 text-green-800';
      case 'calibration': return 'bg-purple-100 text-purple-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'scheduled': return 'bg-yellow-100 text-yellow-800';
      case 'in_progress': return 'bg-blue-100 text-blue-800';
      case 'completed': return 'bg-green-100 text-green-800';
      case 'cancelled': return 'bg-gray-100 text-gray-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <div className="space-y-6">
      <Dialog open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (!open) resetForm(); }}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>
                {editingMaintenance ? 'Edit' : 'Schedule'} Maintenance
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label>Resource</Label>
                <Select 
                  value={formData.resource_id} 
                  onValueChange={(value) => setFormData({ ...formData, resource_id: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select resource" />
                  </SelectTrigger>
                  <SelectContent>
                    {resources.map((resource) => (
                      <SelectItem key={resource.id} value={resource.id}>
                        {resource.resource_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Type</Label>
                  <Select 
                    value={formData.maintenance_type} 
                    onValueChange={(value) => setFormData({ ...formData, maintenance_type: value })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {maintenanceTypes.map((type) => (
                        <SelectItem key={type.value_code} value={type.value_code}>
                          {type.value_label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Title</Label>
                  <Input
                    placeholder="Brief title"
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    required
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Description</Label>
                <Textarea
                  placeholder="Details about the maintenance..."
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Start Date</Label>
                  <Input
                    type="date"
                    value={formData.start_date}
                    onChange={(e) => setFormData({ ...formData, start_date: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label>Start Time</Label>
                  <Input
                    type="time"
                    value={formData.start_time}
                    onChange={(e) => setFormData({ ...formData, start_time: e.target.value })}
                    required
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>End Date</Label>
                  <Input
                    type="date"
                    value={formData.end_date}
                    onChange={(e) => setFormData({ ...formData, end_date: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label>End Time</Label>
                  <Input
                    type="time"
                    value={formData.end_time}
                    onChange={(e) => setFormData({ ...formData, end_time: e.target.value })}
                    required
                  />
                </div>
              </div>
              <div className="flex items-center justify-between">
                <Label>Recurring</Label>
                <Switch
                  checked={formData.is_recurring}
                  onCheckedChange={(checked) => setFormData({ ...formData, is_recurring: checked })}
                />
              </div>
              <Button type="submit" className="w-full">
                {editingMaintenance ? 'Update' : 'Schedule'} Maintenance
              </Button>
            </form>
          </DialogContent>
        </Dialog>

        {/* Filter Tabs */}
      <div className="flex gap-2">
        {['upcoming', 'all', 'completed'].map((f) => (
          <Button
            key={f}
            variant={filter === f ? 'default' : 'outline'}
            onClick={() => setFilter(f as any)}
            className="capitalize"
          >
            {f}
          </Button>
        ))}
      </div>

      {/* Maintenance List */}
      {loading ? (
        <div className="text-center py-12 text-muted-foreground">Loading...</div>
      ) : maintenances.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Wrench className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <p className="text-muted-foreground">No maintenance schedules</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {maintenances.map((maintenance) => {
            const startDate = new Date(maintenance.start_datetime);
            const endDate = new Date(maintenance.end_datetime);
            const isOverdue = startDate < new Date() && maintenance.status === 'scheduled';

            return (
              <Card key={maintenance.id} className={isOverdue ? 'border-red-300' : ''}>
                <CardContent className="py-4">
                  <div className="flex items-start justify-between">
                    <div className="flex gap-4">
                      <div className={`p-3 rounded-lg ${getTypeColor(maintenance.maintenance_type)}`}>
                        <Wrench className="h-5 w-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-semibold">{maintenance.title}</h3>
                          {isOverdue && (
                            <Badge variant="destructive" className="text-xs">
                              <AlertTriangle className="h-3 w-3 mr-1" />
                              Overdue
                            </Badge>
                          )}
                        </div>
                        <p className="text-sm text-muted-foreground">
                          {maintenance.resource?.resource_name}
                        </p>
                        <div className="flex items-center gap-4 mt-2 text-sm">
                          <span className="flex items-center gap-1">
                            <Calendar className="h-4 w-4" />
                            {format(startDate, 'MMM d, yyyy')}
                          </span>
                          <span className="flex items-center gap-1">
                            <Clock className="h-4 w-4" />
                            {format(startDate, 'HH:mm')} - {format(endDate, 'HH:mm')}
                          </span>
                        </div>
                        {maintenance.description && (
                          <p className="text-sm text-muted-foreground mt-2">
                            {maintenance.description}
                          </p>
                        )}
                        <div className="flex gap-2 mt-3">
                          <Badge className={getTypeColor(maintenance.maintenance_type)}>
                            {getLookupLabel(maintenanceTypes, maintenance.maintenance_type)}
                          </Badge>
                          <Badge className={getStatusColor(maintenance.status)}>
                            {maintenance.status}
                          </Badge>
                          {maintenance.is_recurring && (
                            <Badge variant="outline">Recurring</Badge>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-col gap-2">
                      {maintenance.status === 'scheduled' && (
                        <Button 
                          size="sm" 
                          onClick={() => updateStatus(maintenance.id, 'in_progress')}
                        >
                          Start
                        </Button>
                      )}
                      {maintenance.status === 'in_progress' && (
                        <Button 
                          size="sm" 
                          onClick={() => updateStatus(maintenance.id, 'completed')}
                        >
                          Complete
                        </Button>
                      )}
                      <div className="flex gap-1">
                        <Button 
                          variant="ghost" 
                          size="icon"
                          onClick={() => openEditDialog(maintenance)}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button 
                          variant="ghost" 
                          size="icon"
                          onClick={() => deleteMaintenance(maintenance.id)}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};
