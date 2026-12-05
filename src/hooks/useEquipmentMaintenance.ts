import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

export interface EquipmentMaintenance {
  id: string;
  resource_id: string;
  clinic_id: string;
  branch_id: string | null;
  maintenance_type: 'routine' | 'repair' | 'calibration' | 'emergency' | 'inspection';
  description: string | null;
  scheduled_at: string | null;
  completed_at: string | null;
  performed_by: string | null;
  vendor_name: string | null;
  vendor_contact: string | null;
  cost: number | null;
  next_maintenance_date: string | null;
  status: 'scheduled' | 'in_progress' | 'completed' | 'cancelled' | 'overdue';
  notes: string | null;
  attachments: string[];
  created_by: string | null;
  created_at: string;
}

export interface EquipmentCalibration {
  id: string;
  resource_id: string;
  clinic_id: string;
  calibration_date: string;
  parameters: Record<string, any>;
  certified_by: string | null;
  certification_expires: string | null;
  passed: boolean;
  failure_reason: string | null;
  notes: string | null;
  calibration_report_url: string | null;
  created_by: string | null;
  created_at: string;
}

export interface CreateMaintenance {
  resource_id: string;
  clinic_id: string;
  branch_id?: string;
  maintenance_type: EquipmentMaintenance['maintenance_type'];
  description?: string;
  scheduled_at?: string;
  vendor_name?: string;
  vendor_contact?: string;
  cost?: number;
  notes?: string;
  created_by?: string;
}

export interface CreateCalibration {
  resource_id: string;
  clinic_id: string;
  calibration_date: string;
  parameters?: Record<string, any>;
  certified_by?: string;
  certification_expires?: string;
  passed?: boolean;
  failure_reason?: string;
  notes?: string;
  calibration_report_url?: string;
  created_by?: string;
}

export const MAINTENANCE_TYPES = [
  { value: 'routine', label: 'Routine Maintenance', icon: '🔧' },
  { value: 'repair', label: 'Repair', icon: '🛠️' },
  { value: 'calibration', label: 'Calibration', icon: '📐' },
  { value: 'emergency', label: 'Emergency', icon: '🚨' },
  { value: 'inspection', label: 'Inspection', icon: '🔍' },
] as const;

export const MAINTENANCE_STATUS = [
  { value: 'scheduled', label: 'Scheduled', color: 'text-category-cosmetic' },
  { value: 'in_progress', label: 'In Progress', color: 'text-category-amber' },
  { value: 'completed', label: 'Completed', color: 'text-scoring-excellent' },
  { value: 'cancelled', label: 'Cancelled', color: 'text-muted-foreground' },
  { value: 'overdue', label: 'Overdue', color: 'text-scoring-critical' },
] as const;

export const useEquipmentMaintenance = (clinicId?: string, resourceId?: string) => {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch maintenance records
  const { data: maintenanceRecords, isLoading: maintenanceLoading } = useQuery({
    queryKey: ['equipment-maintenance', clinicId, resourceId],
    queryFn: async () => {
      let query = supabase.from('equipment_maintenance').select('*');
      
      if (clinicId) query = query.eq('clinic_id', clinicId);
      if (resourceId) query = query.eq('resource_id', resourceId);
      
      const { data, error } = await query.order('scheduled_at', { ascending: false });
      
      if (error) throw error;
      return data as EquipmentMaintenance[];
    },
    enabled: !!clinicId,
  });

  // Fetch calibration records
  const { data: calibrationRecords, isLoading: calibrationLoading } = useQuery({
    queryKey: ['equipment-calibration', clinicId, resourceId],
    queryFn: async () => {
      let query = supabase.from('equipment_calibration').select('*');
      
      if (clinicId) query = query.eq('clinic_id', clinicId);
      if (resourceId) query = query.eq('resource_id', resourceId);
      
      const { data, error } = await query.order('calibration_date', { ascending: false });
      
      if (error) throw error;
      return data as EquipmentCalibration[];
    },
    enabled: !!clinicId,
  });

  // Create maintenance record
  const createMaintenance = useMutation({
    mutationFn: async (newMaintenance: CreateMaintenance) => {
      const { data, error } = await supabase
        .from('equipment_maintenance')
        .insert([{
          ...newMaintenance,
          status: 'scheduled',
          attachments: [],
        }])
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['equipment-maintenance'] });
      toast({
        title: 'Maintenance Scheduled',
        description: 'The maintenance record has been created.',
      });
    },
    onError: (error) => {
      toast({
        title: 'Error',
        description: `Failed to create maintenance: ${error.message}`,
        variant: 'destructive',
      });
    },
  });

  // Complete maintenance
  const completeMaintenance = useMutation({
    mutationFn: async ({ 
      id, 
      performed_by, 
      notes, 
      next_maintenance_date 
    }: { 
      id: string; 
      performed_by?: string; 
      notes?: string;
      next_maintenance_date?: string;
    }) => {
      const { data, error } = await supabase
        .from('equipment_maintenance')
        .update({
          status: 'completed',
          completed_at: new Date().toISOString(),
          performed_by,
          notes,
          next_maintenance_date,
        })
        .eq('id', id)
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['equipment-maintenance'] });
      toast({
        title: 'Maintenance Completed',
        description: 'The maintenance has been marked as complete.',
      });
    },
    onError: (error) => {
      toast({
        title: 'Error',
        description: `Failed to complete maintenance: ${error.message}`,
        variant: 'destructive',
      });
    },
  });

  // Create calibration record
  const createCalibration = useMutation({
    mutationFn: async (newCalibration: CreateCalibration) => {
      const { data, error } = await supabase
        .from('equipment_calibration')
        .insert([{
          ...newCalibration,
          parameters: newCalibration.parameters || {},
          passed: newCalibration.passed ?? true,
        }])
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['equipment-calibration'] });
      toast({
        title: 'Calibration Logged',
        description: 'The calibration record has been saved.',
      });
    },
    onError: (error) => {
      toast({
        title: 'Error',
        description: `Failed to log calibration: ${error.message}`,
        variant: 'destructive',
      });
    },
  });

  // Statistics
  const now = new Date();
  const stats = {
    totalMaintenance: maintenanceRecords?.length || 0,
    scheduled: maintenanceRecords?.filter(m => m.status === 'scheduled').length || 0,
    overdue: maintenanceRecords?.filter(m => 
      m.status === 'scheduled' && 
      m.scheduled_at && 
      new Date(m.scheduled_at) < now
    ).length || 0,
    completed: maintenanceRecords?.filter(m => m.status === 'completed').length || 0,
    totalCalibrations: calibrationRecords?.length || 0,
    expiringCalibrations: calibrationRecords?.filter(c => 
      c.certification_expires && 
      new Date(c.certification_expires) < new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000)
    ).length || 0,
  };

  return {
    maintenanceRecords,
    calibrationRecords,
    stats,
    isLoading: maintenanceLoading || calibrationLoading,
    createMaintenance,
    completeMaintenance,
    createCalibration,
  };
};

export const getMaintenanceTypeLabel = (type: string): string => {
  return MAINTENANCE_TYPES.find(t => t.value === type)?.label || type;
};

export const getMaintenanceStatusColor = (status: string): string => {
  return MAINTENANCE_STATUS.find(s => s.value === status)?.color || 'text-muted-foreground';
};
