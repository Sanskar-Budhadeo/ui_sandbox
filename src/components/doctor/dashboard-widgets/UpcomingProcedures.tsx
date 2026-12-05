import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Clock, Syringe, User, ChevronRight, Calendar } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { format, formatDistanceToNow } from 'date-fns';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';

interface UpcomingProcedure {
  id: string;
  scheduledDate: string;
  patientName: string;
  procedureName: string;
  sessionNumber: number;
  status: string;
}

interface UpcomingProceduresProps {
  doctorId: string;
  selectedBranchId?: string;
}

export const UpcomingProcedures: React.FC<UpcomingProceduresProps> = ({
  doctorId,
  selectedBranchId = 'all'
}) => {
  const [procedures, setProcedures] = useState<UpcomingProcedure[]>([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    loadUpcomingProcedures();
  }, [doctorId, selectedBranchId]);

  const loadUpcomingProcedures = async () => {
    try {
      const today = new Date().toISOString().split('T')[0];
      const nextWeek = new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0];

      // Build query with branch filter
      let bookingsQuery = supabase
        .from('procedure_bookings')
        .select('id, patient_id, procedure_id, branch_id')
        .eq('doctor_id', doctorId);

      if (selectedBranchId && selectedBranchId !== 'all') {
        bookingsQuery = bookingsQuery.eq('branch_id', selectedBranchId);
      }

      const { data: bookings } = await bookingsQuery;
      const bookingIds = bookings?.map(b => b.id) || [];

      if (bookingIds.length === 0) {
        setProcedures([]);
        setLoading(false);
        return;
      }

      // Get upcoming procedure sessions
      const { data: sessions } = await supabase
        .from('procedure_sessions')
        .select('id, scheduled_date, session_number, status, booking_id')
        .in('booking_id', bookingIds)
        .gte('scheduled_date', today)
        .lte('scheduled_date', nextWeek)
        .order('scheduled_date', { ascending: true })
        .limit(5);

      if (!sessions?.length) {
        setProcedures([]);
        setLoading(false);
        return;
      }

      // Get procedure types
      const procedureIds = [...new Set(bookings?.map(b => b.procedure_id).filter(Boolean))] as string[];
      const { data: procedureTypes } = procedureIds.length > 0
        ? await supabase.from('procedure_types').select('id, type_name').in('id', procedureIds)
        : { data: [] };

      // Get patient names
      const patientIds = [...new Set(bookings?.map(b => b.patient_id).filter(Boolean))] as string[];
      const { data: patients } = patientIds.length > 0
        ? await supabase.from('profiles').select('id, full_name').in('id', patientIds)
        : { data: [] };

      // Map sessions to procedures
      const upcomingProcedures: UpcomingProcedure[] = sessions.map(session => {
        const booking = bookings?.find(b => b.id === session.booking_id);
        const patient = patients?.find(p => p.id === booking?.patient_id);
        const procedureType = procedureTypes?.find(pt => pt.id === booking?.procedure_id);

        return {
          id: session.id,
          scheduledDate: session.scheduled_date,
          patientName: patient?.full_name || 'Unknown',
          procedureName: procedureType?.type_name || 'Procedure',
          sessionNumber: session.session_number,
          status: session.status
        };
      });

      setProcedures(upcomingProcedures);
    } catch (error) {
      console.error('Error loading upcoming procedures:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-gradient-to-br from-card to-card/50 rounded-xl border border-border/50 p-5 shadow-sm">
        <div className="animate-pulse space-y-3">
          <div className="h-5 bg-muted rounded w-2/3" />
          {[1, 2, 3].map(i => (
            <div key={i} className="h-14 bg-muted rounded-lg" />
          ))}
        </div>
      </div>
    );
  }

  if (procedures.length === 0) {
    return (
      <div className="bg-gradient-to-br from-card to-card/50 rounded-xl border border-border/50 p-5 shadow-sm">
        <h2 className="text-lg font-bold text-foreground mb-4 flex items-center gap-2">
          <Syringe className="w-5 h-5 text-category-medicine" />
          Upcoming Procedures
        </h2>
        <div className="text-center py-8 text-muted-foreground">
          <Syringe className="w-10 h-10 mx-auto mb-2 opacity-20" />
          <p className="text-sm font-medium">No upcoming procedures</p>
          <p className="text-xs mt-1">Schedule procedures in the calendar</p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-gradient-to-br from-card to-card/50 rounded-xl border border-border/50 p-5 shadow-sm">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
          <Syringe className="w-5 h-5 text-category-medicine" />
          Upcoming Procedures
        </h2>
        <Button
          variant="ghost"
          size="sm"
          className="text-xs text-muted-foreground hover:text-foreground"
          onClick={() => navigate('/doctor/calendar')}
        >
          View All
          <ChevronRight className="w-4 h-4 ml-1" />
        </Button>
      </div>

      {/* Visual Timeline */}
      <div className="relative space-y-3">
        {/* Timeline line */}
        <div className="absolute left-[19px] top-3 bottom-3 w-0.5 bg-gradient-to-b from-category-medicine/50 via-category-medicine/20 to-transparent" />

        {procedures.map((procedure, index) => (
          <motion.div
            key={procedure.id}
            className="relative flex items-start gap-3 pl-1"
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: index * 0.1 }}
          >
            {/* Timeline dot */}
            <div className="relative z-10 w-8 h-8 rounded-full bg-category-medicine/10 border-2 border-category-medicine flex items-center justify-center flex-shrink-0">
              <Clock className="w-3.5 h-3.5 text-category-medicine" />
            </div>

            {/* Content */}
            <div 
              className="flex-1 p-3 rounded-lg border border-border/50 bg-card hover:border-category-medicine/30 hover:shadow-sm transition-all cursor-pointer group"
              onClick={() => navigate('/doctor/calendar')}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-bold text-category-medicine bg-category-medicine/10 px-2 py-0.5 rounded-full">
                  {format(new Date(procedure.scheduledDate), 'MMM d, HH:mm')}
                </span>
                <span className="text-[10px] text-muted-foreground">
                  {formatDistanceToNow(new Date(procedure.scheduledDate), { addSuffix: true })}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center">
                  <User className="w-3 h-3 text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-foreground truncate group-hover:text-primary transition-colors">
                    {procedure.patientName}
                  </p>
                  <p className="text-xs text-muted-foreground truncate">
                    {procedure.procedureName} • Session {procedure.sessionNumber}
                  </p>
                </div>
              </div>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
};
