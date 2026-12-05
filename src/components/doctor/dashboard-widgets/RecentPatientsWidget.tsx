import { useClinic } from '@/hooks/useClinic';
import React, { useEffect, useState, useRef } from 'react';
import { motion } from 'framer-motion';
import { User, ChevronRight, Clock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { format } from 'date-fns';

interface Patient {
  id: string;
  full_name: string;
  last_session?: string;
  total_sessions: number;
}

export const RecentPatientsWidget: React.FC<{ doctorId: string }> = ({ doctorId }) => {
  const { clinic } = useClinic();
  const clinicId = clinic?.id;
  const currentClinic = useRef(clinicId);
  currentClinic.current = clinicId;
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    loadRecentPatients();
  }, [doctorId, clinicId]);

  const loadRecentPatients = async () => {
    if (!clinicId) { setPatients([]); setLoading(false); return; }
    try {
      console.log('[RecentPatients] Loading patients for doctor:', doctorId);
      setError(null);
      
      // First, get the relationships
      const { data: relationships, error: relError } = await supabase
        .from('clinic_patient_relationships')
        .select('patient_id, created_at')
        .eq('registered_by_doctor_id', doctorId).eq('clinic_id', clinicId)
        .eq('relationship_status', 'active')
        .order('created_at', { ascending: false })
        .limit(5);

      console.log('[RecentPatients] Relationships query result:', { relationships, error: relError });

      if (relError) {
        console.error('[RecentPatients] Error fetching relationships:', relError);
        setError('Failed to load patient relationships');
        throw relError;
      }
      
      if (!relationships || relationships.length === 0) {
        console.log('[RecentPatients] No relationships found');
        if (currentClinic.current !== clinicId) return;
      setPatients([]);
        setLoading(false);
        return;
      }

      const patientIds = relationships.map(r => r.patient_id);
      console.log('[RecentPatients] Patient IDs:', patientIds);

      // Get profiles - with error handling
      const { data: profiles, error: profilesError } = await supabase
        .from('profiles')
        .select('id, full_name')
        .in('id', patientIds);

      console.log('[RecentPatients] Profiles query result:', { profiles, error: profilesError });

      if (profilesError) {
        console.error('[RecentPatients] Error fetching profiles:', profilesError);
        setError('Failed to load patient profiles');
      }

      // Get session counts - with error handling
      const { data: sessions, error: sessionsError } = await supabase
        .from('patient_scan_sessions')
        .select('patient_id, created_at')
        .in('patient_id', patientIds).eq('clinic_id', clinicId);

      console.log('[RecentPatients] Sessions query result:', { sessions, error: sessionsError });

      if (sessionsError) {
        console.error('[RecentPatients] Error fetching sessions:', sessionsError);
        // Don't fail completely if sessions query fails, just continue without session data
      }

      const patientsWithStats: Patient[] = relationships.map(rel => {
        const profile = profiles?.find(p => p.id === rel.patient_id);
        const patientSessions = sessions?.filter(s => s.patient_id === rel.patient_id) || [];
        const lastSession = patientSessions.length > 0
          ? patientSessions.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())[0].created_at
          : undefined;

        return {
          id: rel.patient_id,
          full_name: profile?.full_name || 'Unknown Patient',
          last_session: lastSession,
          total_sessions: patientSessions.length
        };
      });

      console.log('[RecentPatients] Final patients with stats:', patientsWithStats);
      if (currentClinic.current !== clinicId) return;
      setPatients(patientsWithStats);
    } catch (error) {
      console.error('[RecentPatients] Error loading patients:', error);
      setError('Failed to load recent patients');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-card rounded-lg border border-border p-3">
        <div className="animate-pulse space-y-2">
          <div className="h-4 bg-muted rounded w-1/3" />
          {[1, 2, 3].map(i => (
            <div key={i} className="h-12 bg-muted rounded-lg" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-card rounded-lg border border-border p-3">
      <div className="flex items-center justify-between mb-2">
        <h2 className="text-base font-bold text-foreground">Recent Patients</h2>
        <button
          onClick={() => navigate('/doctor/patients')}
          className="text-xs text-primary hover:text-primary/80 font-semibold flex items-center gap-0.5"
        >
          View All
          <ChevronRight className="w-3 h-3" />
        </button>
      </div>

      <div className="space-y-2">
        {error ? (
          <div className="text-center py-6 text-destructive">
            <User className="w-10 h-10 mx-auto mb-2 opacity-30" />
            <p className="text-xs font-semibold">{error}</p>
            <button 
              onClick={loadRecentPatients}
              className="mt-2 text-[10px] text-primary hover:underline"
            >
              Try Again
            </button>
          </div>
        ) : patients.length === 0 ? (
          <div className="text-center py-6 text-muted-foreground">
            <User className="w-10 h-10 mx-auto mb-2 opacity-30" />
            <p className="text-xs">No patients yet</p>
          </div>
        ) : (
          patients.map((patient, index) => (
            <motion.div
              key={patient.id}
              className="flex items-center gap-2 p-2 rounded-lg border border-border hover:border-primary/30 hover:bg-accent/5 transition-all duration-200 cursor-pointer group"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.05 }}
              onClick={() => navigate(`/doctor/patient/${patient.id}`)}
            >
              <div className="w-9 h-9 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center flex-shrink-0">
                <span className="text-white font-bold text-sm">
                  {patient.full_name.charAt(0).toUpperCase()}
                </span>
              </div>

              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-semibold text-foreground truncate">{patient.full_name}</h3>
                <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
                  <Clock className="w-2.5 h-2.5" />
                  {patient.last_session ? (
                    <span>Last: {format(new Date(patient.last_session), 'MMM dd')}</span>
                  ) : (
                    <span>No sessions</span>
                  )}
                  <span className="text-muted-foreground/50">•</span>
                  <span>{patient.total_sessions} sessions</span>
                </div>
              </div>

              <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors" />
            </motion.div>
          ))
        )}
      </div>
    </div>
  );
};
