import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Syringe, ChevronRight, Clock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { format } from 'date-fns';
import { Badge } from '@/components/ui/badge';

interface ProcedureSession {
  id: string;
  session_number: number;
  total_sessions: number;
  scheduled_date: string;
  status: string;
  patient_name: string;
  procedure_name: string;
  patient_id: string;
}

interface RecentProceduresWidgetProps {
  doctorId: string;
  selectedBranchId?: string;
}

export const RecentProceduresWidget: React.FC<RecentProceduresWidgetProps> = ({ 
  doctorId, 
  selectedBranchId = 'all' 
}) => {
  const [procedures, setProcedures] = useState<ProcedureSession[]>([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    loadRecentProcedures();
  }, [doctorId, selectedBranchId]);

  const loadRecentProcedures = async () => {
    try {
      // First get bookings for this doctor
      const { data: bookings } = await supabase
        .from('procedure_bookings')
        .select('id, patient_id, total_sessions, procedure_id, branch_id, doctor_id')
        .eq('doctor_id', doctorId);

      if (!bookings || bookings.length === 0) {
        setProcedures([]);
        setLoading(false);
        return;
      }

      // Apply branch filter to bookings
      const filteredBookings = selectedBranchId && selectedBranchId !== 'all'
        ? bookings.filter(b => b.branch_id === selectedBranchId)
        : bookings;

      const bookingIds = filteredBookings.map(b => b.id);

      // Get sessions for these bookings
      const { data: sessions, error } = await supabase
        .from('procedure_sessions')
        .select('id, session_number, scheduled_date, status, booking_id')
        .in('booking_id', bookingIds)
        .order('scheduled_date', { ascending: false })
        .limit(10);
      
      if (error) throw error;
      if (!sessions || sessions.length === 0) {
        setProcedures([]);
        setLoading(false);
        return;
      }

      // Fetch clinic procedures (not procedure_types)
      const procedureIds = [...new Set(filteredBookings.map(b => b.procedure_id).filter(Boolean))] as string[];
      const { data: clinicProcedures } = procedureIds.length > 0
        ? await supabase.from('clinic_procedures').select('id, procedure_name').in('id', procedureIds)
        : { data: [] };

      // Fetch patient names
      const patientIds = [...new Set(filteredBookings.map(b => b.patient_id).filter(Boolean))] as string[];
      const { data: patients } = patientIds.length > 0
        ? await supabase.from('profiles').select('id, full_name').in('id', patientIds)
        : { data: [] };

      const enriched: ProcedureSession[] = sessions.map(session => {
        const booking = filteredBookings.find(b => b.id === session.booking_id);
        const patientId = booking?.patient_id;
        const patient = patients?.find(p => p.id === patientId);
        const clinicProcedure = clinicProcedures?.find(cp => cp.id === booking?.procedure_id);
        
        return {
          id: session.id,
          session_number: session.session_number,
          total_sessions: booking?.total_sessions || 0,
          scheduled_date: session.scheduled_date,
          status: session.status,
          patient_name: patient?.full_name || 'Unknown Patient',
          procedure_name: clinicProcedure?.procedure_name || 'Unknown Procedure',
          patient_id: patientId || ''
        };
      });

      setProcedures(enriched);
    } catch (error) {
      console.error('Error loading procedures:', error);
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadge = (status: string) => {
    const statusConfig = {
      scheduled: { label: 'Scheduled', className: 'bg-category-cosmetic/10 text-category-cosmetic border-category-cosmetic/20' },
      completed: { label: 'Completed', className: 'bg-scoring-good/10 text-scoring-good border-scoring-good/20' },
      cancelled: { label: 'Cancelled', className: 'bg-scoring-poor/10 text-scoring-poor border-scoring-poor/20' },
      pending: { label: 'Pending', className: 'bg-scoring-average/10 text-scoring-average border-scoring-average/20' }
    };

    const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.pending;
    return (
      <Badge variant="outline" className={`text-[10px] ${config.className}`}>
        {config.label}
      </Badge>
    );
  };

  if (loading) {
    return (
      <div className="space-y-2">
        {[1, 2, 3].map(i => (
          <div key={i} className="h-16 bg-muted rounded-lg animate-pulse" />
        ))}
      </div>
    );
  }

  if (procedures.length === 0) {
    return (
      <div className="text-center py-6 text-muted-foreground">
        <Syringe className="w-10 h-10 mx-auto mb-2 opacity-30" />
        <p className="text-xs">No procedure sessions yet</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {procedures.map((procedure, index) => (
        <motion.div
          key={procedure.id}
          className="flex items-center gap-2 p-2 rounded-lg border border-border hover:border-primary/30 hover:bg-accent/5 transition-all duration-200 cursor-pointer group"
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: index * 0.05 }}
          onClick={() => navigate('/doctor/calendar')}
        >
          <div className="w-9 h-9 rounded-full bg-gradient-to-br from-category-medicine to-category-medicine/80 flex items-center justify-center flex-shrink-0">
            <Syringe className="w-4 h-4 text-white" />
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5 mb-0.5">
              <h3 className="text-sm font-semibold text-foreground truncate">
                {procedure.patient_name}
              </h3>
              {getStatusBadge(procedure.status)}
            </div>
            
            <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
              <span className="font-medium">{procedure.procedure_name}</span>
              <span className="text-muted-foreground/50">•</span>
              <span>Session {procedure.session_number}/{procedure.total_sessions}</span>
            </div>

            <div className="flex items-center gap-1 text-[10px] text-muted-foreground mt-0.5">
              <Clock className="w-2.5 h-2.5" />
              <span>{format(new Date(procedure.scheduled_date), 'MMM dd, yyyy')}</span>
            </div>
          </div>

          <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors" />
        </motion.div>
      ))}
    </div>
  );
};
