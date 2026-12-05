import { useClinic } from '@/hooks/useClinic';
import React, { useEffect, useState, useRef } from 'react';
import { motion } from 'framer-motion';
import { FileText, ChevronRight, Clock, MapPin, Monitor } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import type { Json } from '@/integrations/supabase/types';
import { format } from 'date-fns';
import { Badge } from '@/components/ui/badge';

interface SessionData {
  id: string;
  session_type: string;
  required_analyses: Json;
  session_status: string;
  created_at: string;
  patient_id: string;
  patient_name: string;
  branch_name: string;
  kiosk_name?: string;
}

export interface RecentSessionsWidgetProps {
  doctorId: string;
  selectedBranchId?: string;
}

export const RecentSessionsWidget: React.FC<RecentSessionsWidgetProps> = ({ 
  doctorId, 
  selectedBranchId = 'all' 
}) => {
  const { clinic } = useClinic();
  const clinicId = clinic?.id;
  const currentClinic = useRef(clinicId);
  currentClinic.current = clinicId;
  const [sessions, setSessions] = useState<SessionData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    loadRecentSessions();
  }, [doctorId, selectedBranchId, clinicId]);

  const loadRecentSessions = async () => {
    if (!clinicId) { setSessions([]); setLoading(false); return; }
    try {
      console.log('[RecentSessions] Loading sessions for doctor:', doctorId, 'branch:', selectedBranchId);
      setError(null);
      
      let query = supabase
        .from('patient_scan_sessions')
        .select(`
          id,
          session_type,
          required_analyses,
          session_status,
          created_at,
          patient_id,
          branch_id,
          kiosk_id
        `)
        .eq('doctor_id', doctorId).eq('clinic_id', clinicId)
        .order('created_at', { ascending: false })
        .limit(10);

      // Apply branch filter if not "all"
      if (selectedBranchId && selectedBranchId !== 'all') {
        query = query.eq('branch_id', selectedBranchId);
      }

      const { data: sessionsData, error: sessionsError } = await query;

      if (sessionsError) {
        console.error('[RecentSessions] Error fetching sessions:', sessionsError);
        setError('Failed to load recent sessions');
        throw sessionsError;
      }

      if (!sessionsData || sessionsData.length === 0) {
        console.log('[RecentSessions] No sessions found');
        if (currentClinic.current !== clinicId) return;
      setSessions([]);
        setLoading(false);
        return;
      }

      // Get unique patient IDs, branch IDs, and kiosk IDs
      const patientIds = [...new Set(sessionsData.map(s => s.patient_id))];
      const branchIds = [...new Set(sessionsData.map(s => s.branch_id).filter(Boolean))];
      const kioskIds = [...new Set(sessionsData.map(s => s.kiosk_id).filter(Boolean))];

      // Fetch profiles
      const { data: profiles } = await supabase
        .from('profiles')
        .select('id, full_name')
        .in('id', patientIds);

      // Fetch branches
      const { data: branches } = await supabase
        .from('clinic_branches')
        .select('id, branch_name')
        .in('id', branchIds);

      // Fetch kiosks
      const { data: kiosks } = kioskIds.length > 0 
        ? await supabase
            .from('kiosk_devices')
            .select('id, device_name')
            .in('id', kioskIds)
        : { data: [] };

      // Map data
      const enrichedSessions: SessionData[] = sessionsData.map(session => {
        const profile = profiles?.find(p => p.id === session.patient_id);
        const branch = branches?.find(b => b.id === session.branch_id);
        const kiosk = kiosks?.find(k => k.id === session.kiosk_id);

        return {
          id: session.id,
          session_type: session.session_type,
          required_analyses: session.required_analyses,
          session_status: session.session_status,
          created_at: session.created_at,
          patient_id: session.patient_id,
          patient_name: profile?.full_name || 'Unknown Patient',
          branch_name: branch?.branch_name || 'Unknown Branch',
          kiosk_name: kiosk?.device_name
        };
      });

      console.log('[RecentSessions] Enriched sessions:', enrichedSessions);
      if (currentClinic.current !== clinicId) return;
      setSessions(enrichedSessions);
    } catch (error) {
      console.error('[RecentSessions] Error loading sessions:', error);
      setError('Failed to load recent sessions');
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadge = (status: string) => {
    const statusConfig = {
      active: { label: 'Active', className: 'bg-scoring-good/10 text-scoring-good border-scoring-good/20' },
      pending_review: { label: 'Pending Review', className: 'bg-scoring-average/10 text-scoring-average border-scoring-average/20' },
      completed: { label: 'Completed', className: 'bg-muted text-muted-foreground border-border' }
    };

    const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.active;
    return (
      <Badge variant="outline" className={`text-[10px] ${config.className}`}>
        {config.label}
      </Badge>
    );
  };

  const getAnalysisType = (analyses: Json) => {
    if (!analyses || !Array.isArray(analyses) || analyses.length === 0) return 'No Analysis';
    return analyses.map((a: string) => {
      if (a === 'facial') return 'Facial';
      if (a === 'hair') return 'Hair';
      if (a === 'skin_targeted') return 'Skin';
      return a;
    }).join(', ');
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
        <h2 className="text-base font-bold text-foreground">Recent Sessions</h2>
        <button
          onClick={() => navigate('/doctor/sessions')}
          className="text-xs text-primary hover:text-primary/80 font-semibold flex items-center gap-0.5"
        >
          View All
          <ChevronRight className="w-3 h-3" />
        </button>
      </div>

      <div className="space-y-2">
        {error ? (
          <div className="text-center py-6 text-destructive">
            <FileText className="w-10 h-10 mx-auto mb-2 opacity-30" />
            <p className="text-xs font-semibold">{error}</p>
            <button 
              onClick={loadRecentSessions}
              className="mt-2 text-[10px] text-primary hover:underline"
            >
              Try Again
            </button>
          </div>
        ) : sessions.length === 0 ? (
          <div className="text-center py-6 text-muted-foreground">
            <FileText className="w-10 h-10 mx-auto mb-2 opacity-30" />
            <p className="text-xs">No sessions yet</p>
          </div>
        ) : (
          sessions.map((session, index) => (
            <motion.div
              key={session.id}
              className="flex items-center gap-2 p-2 rounded-lg border border-border hover:border-primary/30 hover:bg-accent/5 transition-all duration-200 cursor-pointer group"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.05 }}
              onClick={() => navigate(`/doctor/patient/${session.patient_id}`)}
            >
              <div className="w-9 h-9 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center flex-shrink-0">
                <FileText className="w-4 h-4 text-white" />
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5 mb-0.5">
                  <h3 className="text-sm font-semibold text-foreground truncate">
                    {session.patient_name}
                  </h3>
                  {getStatusBadge(session.session_status)}
                </div>
                
                <div className="flex items-center gap-2 text-[10px] text-muted-foreground flex-wrap">
                  <div className="flex items-center gap-1">
                    <Clock className="w-2.5 h-2.5" />
                    <span>{format(new Date(session.created_at), 'MMM dd, HH:mm')}</span>
                  </div>
                  <span className="text-muted-foreground/50">•</span>
                  <span className="font-medium">{session.session_type}</span>
                  <span className="text-muted-foreground/50">•</span>
                  <span>{getAnalysisType(session.required_analyses)}</span>
                </div>

                <div className="flex items-center gap-2 text-[10px] text-muted-foreground mt-0.5">
                  <div className="flex items-center gap-1">
                    <MapPin className="w-2.5 h-2.5" />
                    <span>{session.branch_name}</span>
                  </div>
                  {session.kiosk_name && (
                    <>
                      <span className="text-muted-foreground/50">•</span>
                      <div className="flex items-center gap-1">
                        <Monitor className="w-2.5 h-2.5" />
                        <span>{session.kiosk_name}</span>
                      </div>
                    </>
                  )}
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
