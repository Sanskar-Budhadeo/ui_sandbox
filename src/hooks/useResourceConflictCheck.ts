import { useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { addMinutes, areIntervalsOverlapping } from 'date-fns';

export interface ResourceConflict {
  resourceType: 'doctor' | 'room' | 'equipment';
  resourceId: string;
  resourceName: string;
  conflictingAppointment: {
    id: string;
    patientName: string;
    serviceName: string;
    startTime: Date;
    endTime: Date;
  };
}

export interface ConflictCheckResult {
  hasConflicts: boolean;
  conflicts: ResourceConflict[];
  suggestions: { startTime: Date; endTime: Date }[];
}

interface AppointmentSlot {
  doctorId?: string;
  roomId?: string;
  equipmentIds?: string[];
  startTime: Date;
  durationMinutes: number;
  excludeAppointmentId?: string;
}

export const useResourceConflictCheck = (clinicId?: string, branchId?: string) => {
  // Fetch all appointments for the day
  const fetchAppointments = useCallback(async (date: Date) => {
    const startOfDay = new Date(date);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 59, 999);

    let query = supabase
      .from('appointments')
      .select(`
        id,
        appointment_date,
        duration_minutes,
        doctor_id,
        resource_id,
        status,
        appointment_type,
        patient:profiles!appointments_patient_id_fkey(full_name),
        doctor:profiles!appointments_doctor_id_fkey(full_name),
        resource:clinic_resources(id, resource_name, resource_type)
      `)
      .gte('appointment_date', startOfDay.toISOString())
      .lte('appointment_date', endOfDay.toISOString())
      .not('status', 'in', '("cancelled","no_show")');

    if (!clinicId) return [];
    query = query.eq('clinic_id', clinicId);

    const { data, error } = await query;
    if (error) throw error;
    return data;
  }, [clinicId, branchId]);

  // Check for conflicts across all resources
  const checkConflicts = useCallback(async (
    slot: AppointmentSlot,
    date: Date
  ): Promise<ConflictCheckResult> => {
    const appointments = await fetchAppointments(date);
    const conflicts: ResourceConflict[] = [];
    const slotEnd = addMinutes(slot.startTime, slot.durationMinutes);

    for (const apt of appointments || []) {
      if (slot.excludeAppointmentId && apt.id === slot.excludeAppointmentId) continue;

      const aptStart = new Date(apt.appointment_date);
      const aptEnd = addMinutes(aptStart, apt.duration_minutes || 30);

      const overlaps = areIntervalsOverlapping(
        { start: slot.startTime, end: slotEnd },
        { start: aptStart, end: aptEnd }
      );

      if (!overlaps) continue;

      // Check doctor conflict
      if (slot.doctorId && apt.doctor_id === slot.doctorId) {
        conflicts.push({
          resourceType: 'doctor',
          resourceId: apt.doctor_id,
          resourceName: (apt.doctor as { full_name?: string })?.full_name || 'Doctor',
          conflictingAppointment: {
            id: apt.id,
            patientName: (apt.patient as { full_name?: string })?.full_name || 'Patient',
            serviceName: apt.appointment_type,
            startTime: aptStart,
            endTime: aptEnd,
          },
        });
      }

      // Check room conflict
      if (slot.roomId && apt.resource_id === slot.roomId) {
        const resource = apt.resource as { id?: string; resource_name?: string; resource_type?: string } | null;
        if (resource?.resource_type === 'room') {
          conflicts.push({
            resourceType: 'room',
            resourceId: slot.roomId,
            resourceName: resource.resource_name || 'Room',
            conflictingAppointment: {
              id: apt.id,
              patientName: (apt.patient as { full_name?: string })?.full_name || 'Patient',
              serviceName: apt.appointment_type,
              startTime: aptStart,
              endTime: aptEnd,
            },
          });
        }
      }

      // Check equipment conflicts
      if (slot.equipmentIds?.includes(apt.resource_id || '')) {
        const resource = apt.resource as { id?: string; resource_name?: string; resource_type?: string } | null;
        if (resource?.resource_type === 'machine' || resource?.resource_type === 'equipment') {
          conflicts.push({
            resourceType: 'equipment',
            resourceId: resource.id ?? '',
            resourceName: resource.resource_name || 'Equipment',
            conflictingAppointment: {
              id: apt.id,
              patientName: (apt.patient as { full_name?: string })?.full_name || 'Patient',
              serviceName: apt.appointment_type,
              startTime: aptStart,
              endTime: aptEnd,
            },
          });
        }
      }
    }

    // Generate alternative time suggestions if there are conflicts
    const suggestions: { startTime: Date; endTime: Date }[] = [];
    if (conflicts.length > 0) {
      // Find gaps in the schedule
      const sortedApts = [...(appointments || [])]
        .map(a => ({
          start: new Date(a.appointment_date),
          end: addMinutes(new Date(a.appointment_date), a.duration_minutes || 30),
        }))
        .sort((a, b) => a.start.getTime() - b.start.getTime());

      // Check slots from 9 AM to 6 PM
      const dayStart = new Date(date);
      dayStart.setHours(9, 0, 0, 0);
      const dayEnd = new Date(date);
      dayEnd.setHours(18, 0, 0, 0);

      let checkTime = new Date(dayStart);
      while (checkTime < dayEnd && suggestions.length < 3) {
        const potentialEnd = addMinutes(checkTime, slot.durationMinutes);
        const hasConflict = sortedApts.some(apt =>
          areIntervalsOverlapping(
            { start: checkTime, end: potentialEnd },
            { start: apt.start, end: apt.end }
          )
        );

        if (!hasConflict && checkTime.getTime() !== slot.startTime.getTime()) {
          suggestions.push({ startTime: new Date(checkTime), endTime: potentialEnd });
        }

        checkTime = addMinutes(checkTime, 30);
      }
    }

    return {
      hasConflicts: conflicts.length > 0,
      conflicts,
      suggestions,
    };
  }, [fetchAppointments]);

  return {
    checkConflicts,
  };
};
