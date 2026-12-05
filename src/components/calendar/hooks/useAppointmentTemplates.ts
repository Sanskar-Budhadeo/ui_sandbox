import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

export interface AppointmentTemplate {
  id: string;
  template_name: string;
  template_description: string | null;
  procedure_id: string | null;
  default_doctor_id: string | null;
  room_id: string | null;
  duration_minutes: number;
  appointment_type: string;
  icon: string;
  color: string;
  usage_count: number;
  is_active: boolean;
  service_ids: string[] | null;
  doctor_id: string | null;
  clinic_id: string | null;
  branch_id: string | null;
  // Joined data
  procedure?: {
    id: string;
    procedure_name: string;
    procedure_category: string;
  } | null;
  doctor?: {
    id: string;
    full_name: string;
  } | null;
  room?: {
    id: string;
    resource_name: string;
  } | null;
}

interface UseAppointmentTemplatesProps {
  doctorId?: string;
  clinicId?: string;
  branchId?: string | null;
}

export function useAppointmentTemplates({ doctorId, clinicId, branchId }: UseAppointmentTemplatesProps) {
  const { toast } = useToast();
  const [templates, setTemplates] = useState<AppointmentTemplate[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchTemplates = useCallback(async () => {
    if (!doctorId && !clinicId) return;
    
    try {
      setLoading(true);
      let query = supabase
        .from('appointment_templates')
        .select(`
          id,
          template_name,
          template_description,
          procedure_id,
          default_doctor_id,
          room_id,
          duration_minutes,
          appointment_type,
          icon,
          color,
          usage_count,
          is_active,
          service_ids,
          doctor_id,
          clinic_id,
          branch_id,
          clinic_procedures!appointment_templates_procedure_id_fkey (
            id,
            procedure_name,
            procedure_category
          ),
          profiles!appointment_templates_default_doctor_id_fkey (
            id,
            full_name
          ),
          clinic_resources!appointment_templates_room_id_fkey (
            id,
            resource_name
          )
        `)
        .eq('is_active', true)
        .order('usage_count', { ascending: false })
        .limit(20);

      if (clinicId) {
        // Clinic admin view
        query = query.eq('clinic_id', clinicId).is('doctor_id', null);
        if (branchId) {
          query = query.or(`branch_id.eq.${branchId},branch_id.is.null`);
        }
      } else if (doctorId) {
        // Doctor view: own + inherited
        query = query.or(`doctor_id.eq.${doctorId},doctor_id.is.null`);
      }

      const { data, error } = await query;

      if (error) throw error;

      const mapped = (data || []).map((t: any) => ({
        id: t.id,
        template_name: t.template_name,
        template_description: t.template_description,
        procedure_id: t.procedure_id,
        default_doctor_id: t.default_doctor_id,
        room_id: t.room_id,
        duration_minutes: t.duration_minutes,
        appointment_type: t.appointment_type,
        icon: t.icon,
        color: t.color,
        usage_count: t.usage_count,
        is_active: t.is_active,
        service_ids: t.service_ids,
        doctor_id: t.doctor_id,
        clinic_id: t.clinic_id,
        branch_id: t.branch_id,
        procedure: t.clinic_procedures,
        doctor: t.profiles,
        room: t.clinic_resources,
      }));

      setTemplates(mapped);
    } catch (error) {
      console.error('Error fetching templates:', error);
    } finally {
      setLoading(false);
    }
  }, [doctorId, clinicId, branchId]);

  const incrementUsage = useCallback(async (templateId: string) => {
    try {
      const template = templates.find(t => t.id === templateId);
      if (!template) return;

      await supabase
        .from('appointment_templates')
        .update({ usage_count: template.usage_count + 1 })
        .eq('id', templateId);
    } catch (error) {
      console.error('Error incrementing template usage:', error);
    }
  }, [templates]);

  useEffect(() => {
    fetchTemplates();
  }, [fetchTemplates]);

  return {
    templates,
    loading,
    refetch: fetchTemplates,
    incrementUsage,
  };
}
