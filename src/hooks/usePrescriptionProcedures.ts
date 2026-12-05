import { useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

export interface PrescribedProcedure {
  name: string;
  type?: string;
  frequency?: string;
  sessions?: number;
  instructions?: string;
}

export interface MatchedProcedure extends PrescribedProcedure {
  index: number;
  matchedProcedureId?: string;
  matchedProcedureName?: string;
  matchedPackageId?: string;
  matchedPackageName?: string;
  bookingId?: string;
  bookingStatus?: 'scheduled' | 'in_progress' | 'completed' | 'cancelled';
  completedSessions?: number;
  totalSessions?: number;
}

export interface PrescriptionWithProcedures {
  id: string;
  prescription_number: string;
  patient_id: string;
  doctor_id: string;
  procedures: PrescribedProcedure[];
  linkedBookings: Array<{
    id: string;
    procedure_id: string;
    booking_status: string;
    total_sessions: number;
    completed_sessions: number;
    procedure_name?: string;
  }>;
}

export const usePrescriptionProcedures = () => {
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  // Fetch prescription with procedures and linked bookings
  const getPrescriptionWithProcedures = useCallback(async (prescriptionId: string): Promise<PrescriptionWithProcedures | null> => {
    try {
      setIsLoading(true);

      // Fetch prescription
      const { data: prescription, error: rxError } = await supabase
        .from('prescriptions')
        .select('id, prescription_number, patient_id, doctor_id, procedures')
        .eq('id', prescriptionId)
        .single();

      if (rxError || !prescription) {
        console.error('Error fetching prescription:', rxError);
        return null;
      }

      // Fetch linked bookings for this prescription
      const { data: bookings, error: bookingsError } = await supabase
        .from('procedure_bookings')
        .select(`
          id,
          procedure_id,
          booking_status,
          total_sessions,
          completed_sessions,
          clinic_procedures(procedure_name)
        `)
        .eq('source_prescription_id', prescriptionId);

      if (bookingsError) {
        console.error('Error fetching linked bookings:', bookingsError);
      }

      const procedures = Array.isArray(prescription.procedures) 
        ? (prescription.procedures as unknown as PrescribedProcedure[])
        : [];

      const linkedBookings = (bookings || []).map((b: any) => ({
        id: b.id,
        procedure_id: b.procedure_id,
        booking_status: b.booking_status,
        total_sessions: b.total_sessions,
        completed_sessions: b.completed_sessions,
        procedure_name: b.clinic_procedures?.procedure_name
      }));

      return {
        id: prescription.id,
        prescription_number: prescription.prescription_number,
        patient_id: prescription.patient_id,
        doctor_id: prescription.doctor_id,
        procedures,
        linkedBookings
      };
    } catch (error) {
      console.error('Error in getPrescriptionWithProcedures:', error);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Match procedure name to clinic_procedures catalog
  const matchProcedureToCatalog = useCallback(async (
    procedureName: string, 
    doctorId: string
  ): Promise<{ id: string; name: string; duration: number; price: number } | null> => {
    try {
      // First try exact match (case-insensitive)
      let { data: exactMatch } = await supabase
        .from('clinic_procedures')
        .select('id, procedure_name, duration_minutes, base_price')
        .eq('doctor_id', doctorId)
        .ilike('procedure_name', procedureName)
        .limit(1);

      if (exactMatch && exactMatch.length > 0) {
        return {
          id: exactMatch[0].id,
          name: exactMatch[0].procedure_name,
          duration: exactMatch[0].duration_minutes || 30,
          price: exactMatch[0].base_price || 0
        };
      }

      // Try fuzzy match (contains)
      const { data: fuzzyMatch } = await supabase
        .from('clinic_procedures')
        .select('id, procedure_name, duration_minutes, base_price')
        .eq('doctor_id', doctorId)
        .ilike('procedure_name', `%${procedureName}%`)
        .limit(1);

      if (fuzzyMatch && fuzzyMatch.length > 0) {
        return {
          id: fuzzyMatch[0].id,
          name: fuzzyMatch[0].procedure_name,
          duration: fuzzyMatch[0].duration_minutes || 30,
          price: fuzzyMatch[0].base_price || 0
        };
      }

      // Try reverse fuzzy match
      const { data: allProcedures } = await supabase
        .from('clinic_procedures')
        .select('id, procedure_name, duration_minutes, base_price')
        .eq('doctor_id', doctorId);

      if (allProcedures) {
        const normalizedName = procedureName.toLowerCase();
        const reverseMatch = allProcedures.find(p => 
          normalizedName.includes(p.procedure_name.toLowerCase())
        );
        
        if (reverseMatch) {
          return {
            id: reverseMatch.id,
            name: reverseMatch.procedure_name,
            duration: reverseMatch.duration_minutes || 30,
            price: reverseMatch.base_price || 0
          };
        }
      }

      return null;
    } catch (error) {
      console.error('Error matching procedure:', error);
      return null;
    }
  }, []);

  // Get all clinic procedures for manual selection
  const getClinicProcedures = useCallback(async (doctorId: string) => {
    try {
      const { data, error } = await supabase
        .from('clinic_procedures')
        .select('id, procedure_name, procedure_category, duration_minutes, base_price')
        .eq('doctor_id', doctorId)
        .order('procedure_name');

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error('Error fetching clinic procedures:', error);
      return [];
    }
  }, []);

  // Create booking from prescription procedure
  const createBookingFromPrescription = useCallback(async (params: {
    prescriptionId: string;
    patientId: string;
    doctorId: string;
    procedureId: string;
    branchId?: string;
    startDate: string;
    startTime?: string;
    totalSessions: number;
    sessionFrequency: 'daily' | 'every_2_days' | 'weekly' | 'biweekly' | 'custom';
    customIntervalDays?: number;
    notes?: string;
  }) => {
    try {
      setIsLoading(true);

      // Calculate interval days
      const intervalDays = 
        params.sessionFrequency === 'daily' ? 1 :
        params.sessionFrequency === 'every_2_days' ? 2 :
        params.sessionFrequency === 'weekly' ? 7 :
        params.sessionFrequency === 'biweekly' ? 14 :
        params.customIntervalDays || 7;

      // Calculate end date
      const startDate = new Date(params.startDate);
      const endDate = new Date(startDate);
      endDate.setDate(endDate.getDate() + intervalDays * (params.totalSessions - 1));

      // Create booking
      const { data: booking, error: bookingError } = await supabase
        .from('procedure_bookings')
        .insert({
          doctor_id: params.doctorId,
          patient_id: params.patientId,
          procedure_id: params.procedureId,
          branch_id: params.branchId || null,
          source_prescription_id: params.prescriptionId,
          start_date: params.startDate,
          end_date: endDate.toISOString().split('T')[0],
          total_sessions: params.totalSessions,
          completed_sessions: 0,
          notes: params.notes || null,
          booking_status: 'scheduled'
        })
        .select()
        .single();

      if (bookingError) throw bookingError;

      // Create sessions
      const sessions = [];
      const [hours, minutes] = (params.startTime || '10:00').split(':').map(Number);
      let sessionDate = new Date(params.startDate);
      sessionDate.setHours(hours, minutes, 0, 0);

      for (let i = 1; i <= params.totalSessions; i++) {
        sessions.push({
          booking_id: booking.id,
          session_number: i,
          scheduled_date: sessionDate.toISOString(),
          status: 'scheduled'
        });

        sessionDate = new Date(sessionDate);
        sessionDate.setDate(sessionDate.getDate() + intervalDays);
      }

      const { error: sessionsError } = await supabase
        .from('procedure_sessions')
        .insert(sessions);

      if (sessionsError) {
        console.error('Error creating sessions:', sessionsError);
        // Don't throw - booking is created, sessions can be fixed later
      }

      toast({
        title: 'Booking Created',
        description: `Procedure booking created with ${params.totalSessions} sessions`,
      });

      return booking;
    } catch (error) {
      console.error('Error creating booking from prescription:', error);
      toast({
        title: 'Error',
        description: 'Failed to create procedure booking',
        variant: 'destructive',
      });
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  // Match procedures with booking status
  const getMatchedProcedures = useCallback(async (
    prescriptionId: string,
    doctorId: string
  ): Promise<MatchedProcedure[]> => {
    const rxData = await getPrescriptionWithProcedures(prescriptionId);
    if (!rxData) return [];

    const matched: MatchedProcedure[] = [];

    for (let i = 0; i < rxData.procedures.length; i++) {
      const proc = rxData.procedures[i];
      const catalogMatch = await matchProcedureToCatalog(proc.name, doctorId);

      // Check if there's a linked booking for this procedure
      const linkedBooking = rxData.linkedBookings.find(b => 
        catalogMatch && b.procedure_id === catalogMatch.id
      );

      matched.push({
        ...proc,
        index: i,
        matchedProcedureId: catalogMatch?.id,
        matchedProcedureName: catalogMatch?.name,
        bookingId: linkedBooking?.id,
        bookingStatus: linkedBooking?.booking_status as any,
        completedSessions: linkedBooking?.completed_sessions,
        totalSessions: linkedBooking?.total_sessions
      });
    }

    return matched;
  }, [getPrescriptionWithProcedures, matchProcedureToCatalog]);

  return {
    isLoading,
    getPrescriptionWithProcedures,
    matchProcedureToCatalog,
    getClinicProcedures,
    createBookingFromPrescription,
    getMatchedProcedures
  };
};
