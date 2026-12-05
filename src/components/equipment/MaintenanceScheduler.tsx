import { useState } from 'react';
import { motion } from 'framer-motion';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { MasterBulkImportButton } from '@/components/bulk-upload';
import { useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { 
  useEquipmentMaintenance, 
  MAINTENANCE_TYPES, 
  MAINTENANCE_STATUS,
  CreateMaintenance,
  getMaintenanceTypeLabel,
  getMaintenanceStatusColor,
} from '@/hooks/useEquipmentMaintenance';
import { 
  Wrench, 
  Plus, 
  Calendar, 
  AlertTriangle, 
  CheckCircle2,
  Clock,
  DollarSign
} from 'lucide-react';
import { format, isPast, isWithinInterval, addDays } from 'date-fns';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { AiGenerateButton } from '@/components/ui/AiGenerateButton';

interface MaintenanceSchedulerProps {
  clinicId: string;
  branchId?: string;
}

export const MaintenanceScheduler = ({ clinicId, branchId }: MaintenanceSchedulerProps) => {
  const queryClient = useQueryClient();
  const { 
    maintenanceRecords, 
    stats, 
    createMaintenance, 
    completeMaintenance,
    isLoading 
  } = useEquipmentMaintenance(clinicId);

  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [formData, setFormData] = useState<Partial<CreateMaintenance>>({
    maintenance_type: 'routine',
    scheduled_at: '',
    description: '',
    vendor_name: '',
    cost: undefined,
    notes: '',
  });
  const [selectedResourceId, setSelectedResourceId] = useState('');

  // Fetch clinic resources (equipment)
  const { data: resources } = useQuery({
    queryKey: ['clinic-resources', clinicId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('clinic_resources')
        .select('*')
        .eq('clinic_id', clinicId)
        .eq('resource_type', 'equipment')
        .order('resource_name');
      
      if (error) throw error;
      return data;
    },
    enabled: !!clinicId,
  });

  const handleSubmit = async () => {
    if (!selectedResourceId || !formData.maintenance_type) return;

    const newMaintenance: CreateMaintenance = {
      resource_id: selectedResourceId,
      clinic_id: clinicId,
      branch_id: branchId,
      maintenance_type: formData.maintenance_type as CreateMaintenance['maintenance_type'],
      description: formData.description,
      scheduled_at: formData.scheduled_at,
      vendor_name: formData.vendor_name,
      cost: formData.cost,
      notes: formData.notes,
    };

    await createMaintenance.mutateAsync(newMaintenance);
    setIsAddDialogOpen(false);
    setFormData({
      maintenance_type: 'routine',
      scheduled_at: '',
      description: '',
      vendor_name: '',
      cost: undefined,
      notes: '',
    });
    setSelectedResourceId('');
  };

  const handleComplete = async (id: string) => {
    await completeMaintenance.mutateAsync({ id });
  };

  const getStatusBadge = (record: any) => {
    const isOverdue = record.scheduled_at && isPast(new Date(record.scheduled_at)) && record.status === 'scheduled';
    const status = isOverdue ? 'overdue' : record.status;
    
    return (
      <Badge 
        variant="outline" 
        className={cn(getMaintenanceStatusColor(status))}
      >
        {status}
      </Badge>
    );
  };

  const upcomingMaintenance = maintenanceRecords?.filter(m => 
    m.status === 'scheduled' && 
    m.scheduled_at && 
    isWithinInterval(new Date(m.scheduled_at), {
      start: new Date(),
      end: addDays(new Date(), 7)
    })
  ) || [];

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <Wrench className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats.totalMaintenance}</p>
                <p className="text-sm text-muted-foreground">Total Records</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-category-cosmetic/10">
                <Calendar className="h-5 w-5 text-category-cosmetic" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats.scheduled}</p>
                <p className="text-sm text-muted-foreground">Scheduled</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-scoring-critical/10">
                <AlertTriangle className="h-5 w-5 text-scoring-critical" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats.overdue}</p>
                <p className="text-sm text-muted-foreground">Overdue</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-scoring-excellent/10">
                <CheckCircle2 className="h-5 w-5 text-scoring-excellent" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats.completed}</p>
                <p className="text-sm text-muted-foreground">Completed</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Upcoming Maintenance Alert */}
      {upcomingMaintenance.length > 0 && (
        <Card className="border-scoring-average/50 bg-scoring-average/5">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <Clock className="h-4 w-4 text-scoring-average" />
              Upcoming This Week
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {upcomingMaintenance.map((m) => {
                const resource = resources?.find(r => r.id === m.resource_id);
                return (
                  <div key={m.id} className="flex items-center justify-between text-sm">
                    <span>{resource?.resource_name || 'Unknown Equipment'}</span>
                    <span className="text-muted-foreground">
                      {m.scheduled_at && format(new Date(m.scheduled_at), 'MMM d')}
                    </span>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Main Content */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Equipment Maintenance</CardTitle>
              <CardDescription>Schedule and track equipment maintenance</CardDescription>
            </div>
            <div className="flex items-center gap-2">
            <MasterBulkImportButton
              entity="equipment_maintenance"
              clinicId={clinicId}
              branchId={branchId ?? null}
              onComplete={() => queryClient.invalidateQueries({ queryKey: ['equipment-maintenance'] })}
              label="Import Schedules"
            />
            <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="h-4 w-4 mr-2" />
                  Schedule Maintenance
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Schedule Maintenance</DialogTitle>
                  <DialogDescription>
                    Create a new maintenance record for equipment
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 mt-4">
                  <AiGenerateButton
                    masterType="equipment_maintenance"
                    placeholder="e.g., Fractional CO2 Laser quarterly service"
                    onGenerated={(data) => setFormData(prev => ({
                      ...prev,
                      maintenance_type: data.maintenance_type || prev.maintenance_type,
                      description: data.description || prev.description,
                      vendor_name: data.vendor_name || prev.vendor_name,
                      cost: data.cost ?? prev.cost,
                      notes: data.notes || prev.notes,
                    }))}
                  />
                  <div className="space-y-2">
                    <Label>Equipment *</Label>
                    <Select value={selectedResourceId} onValueChange={setSelectedResourceId}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select equipment..." />
                      </SelectTrigger>
                      <SelectContent>
                        {resources?.map((resource) => (
                          <SelectItem key={resource.id} value={resource.id}>
                            {resource.resource_name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Maintenance Type *</Label>
                      <Select 
                        value={formData.maintenance_type}
                        onValueChange={(v) => setFormData({ ...formData, maintenance_type: v as any })}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {MAINTENANCE_TYPES.map((type) => (
                            <SelectItem key={type.value} value={type.value}>
                              {type.icon} {type.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-2">
                      <Label>Scheduled Date</Label>
                      <Input
                        type="datetime-local"
                        value={formData.scheduled_at}
                        onChange={(e) => setFormData({ ...formData, scheduled_at: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label>Description</Label>
                    <Textarea
                      value={formData.description}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                      placeholder="Describe the maintenance work..."
                      rows={2}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Vendor Name</Label>
                      <Input
                        value={formData.vendor_name}
                        onChange={(e) => setFormData({ ...formData, vendor_name: e.target.value })}
                        placeholder="Service provider..."
                      />
                    </div>

                    <div className="space-y-2">
                      <Label>Estimated Cost</Label>
                      <Input
                        type="number"
                        value={formData.cost || ''}
                        onChange={(e) => setFormData({ ...formData, cost: parseFloat(e.target.value) || undefined })}
                        placeholder="0.00"
                      />
                    </div>
                  </div>

                  <div className="flex gap-2 pt-4">
                    <Button 
                      onClick={handleSubmit}
                      disabled={!selectedResourceId || createMaintenance.isPending}
                      className="flex-1"
                    >
                      {createMaintenance.isPending ? 'Saving...' : 'Schedule'}
                    </Button>
                    <Button variant="outline" onClick={() => setIsAddDialogOpen(false)}>
                      Cancel
                    </Button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {maintenanceRecords?.length === 0 && (
              <div className="text-center py-8 text-muted-foreground">
                <Wrench className="h-8 w-8 mx-auto mb-2" />
                <p>No maintenance records yet</p>
              </div>
            )}

            {maintenanceRecords?.map((record) => {
              const resource = resources?.find(r => r.id === record.resource_id);
              const isOverdue = record.scheduled_at && isPast(new Date(record.scheduled_at)) && record.status === 'scheduled';
              
              return (
                <motion.div
                  key={record.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={cn(
                    'p-4 rounded-lg border',
                    isOverdue ? 'border-scoring-critical/50 bg-scoring-critical/5' : 'border-border bg-card'
                  )}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-medium">{resource?.resource_name || 'Unknown Equipment'}</span>
                        <Badge variant="secondary">
                          {getMaintenanceTypeLabel(record.maintenance_type)}
                        </Badge>
                        {getStatusBadge(record)}
                      </div>
                      
                      {record.description && (
                        <p className="text-sm text-muted-foreground mb-2">{record.description}</p>
                      )}
                      
                      <div className="flex items-center gap-4 text-xs text-muted-foreground">
                        {record.scheduled_at && (
                          <span className="flex items-center gap-1">
                            <Calendar className="h-3 w-3" />
                            {format(new Date(record.scheduled_at), 'MMM d, yyyy h:mm a')}
                          </span>
                        )}
                        {record.vendor_name && (
                          <span>Vendor: {record.vendor_name}</span>
                        )}
                        {record.cost && (
                          <span className="flex items-center gap-1">
                            <DollarSign className="h-3 w-3" />
                            {record.cost.toFixed(2)}
                          </span>
                        )}
                      </div>
                    </div>

                    {record.status === 'scheduled' && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleComplete(record.id)}
                        disabled={completeMaintenance.isPending}
                      >
                        <CheckCircle2 className="h-4 w-4 mr-1" />
                        Complete
                      </Button>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default MaintenanceScheduler;
