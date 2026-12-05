import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { motion } from 'framer-motion';
import { UserCircle, Plus, RefreshCw, Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

interface Patient {
  id: string;
  full_name: string;
}

interface BaselineSession {
  id: string;
  created_at: string;
  session_type: string;
  required_analyses: string[] | null;
}

interface KioskSessionTypeSelectorProps {
  patient: Patient;
  doctorId: string;
  onSessionTypeSelected: (sessionType: 'baseline' | 'follow_up', baselineSessionId?: string, analysisType?: string) => void;
}

export const KioskSessionTypeSelector = ({ 
  patient, 
  doctorId,
  onSessionTypeSelected 
}: KioskSessionTypeSelectorProps) => {
  const [loading, setLoading] = useState(false);
  const [baselineSessions, setBaselineSessions] = useState<BaselineSession[]>([]);
  const [selectedBaseline, setSelectedBaseline] = useState<string | null>(null);
  const [showBaselineSelector, setShowBaselineSelector] = useState(false);
  const [showScanTypeSelector, setShowScanTypeSelector] = useState(false);
  const [isFollowUpMode, setIsFollowUpMode] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    loadBaselineSessions();
  }, [patient.id]);

  const loadBaselineSessions = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('patient_scan_sessions')
        .select('id, created_at, session_type, required_analyses')
        .eq('patient_id', patient.id)
        .eq('session_type', 'baseline')
        .order('created_at', { ascending: false });

      if (error) throw error;
      
      // Transform the data to ensure required_analyses is an array
      const sessions: BaselineSession[] = (data || []).map(session => ({
        ...session,
        required_analyses: Array.isArray(session.required_analyses) 
          ? (session.required_analyses as string[])
          : session.required_analyses 
            ? [session.required_analyses as string]
            : null
      }));
      
      setBaselineSessions(sessions);
    } catch (error) {
      console.error('Error loading baseline sessions:', error);
      toast({
        title: 'Error',
        description: 'Failed to load baseline sessions',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleNewBaseline = () => {
    setIsFollowUpMode(false);
    setShowScanTypeSelector(true);
  };

  const handleFollowUp = () => {
    if (baselineSessions.length === 0) {
      toast({
        title: 'No Baseline Session',
        description: 'Please complete a baseline session first',
        variant: 'destructive',
      });
      return;
    }

    setIsFollowUpMode(true);
    
    if (baselineSessions.length > 1) {
      setShowBaselineSelector(true);
    } else {
      // Only one baseline, select it and go to scan type selector
      setSelectedBaseline(baselineSessions[0].id);
      setShowScanTypeSelector(true);
      setShowBaselineSelector(true);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-col items-center justify-center min-h-[600px] p-8"
    >
      <UserCircle className="w-24 h-24 mb-6 text-primary" />
      <h2 className="text-4xl font-bold mb-4">Welcome Back!</h2>
      <p className="text-3xl text-muted-foreground mb-12">{patient.full_name}</p>

      {loading ? (
        <div className="flex items-center gap-3">
          <Loader2 className="w-8 h-8 animate-spin" />
          <span className="text-xl">Loading sessions...</span>
        </div>
      ) : showScanTypeSelector ? (
        <div className="w-full max-w-4xl space-y-6">
          <p className="text-2xl text-center mb-8">Select scan type:</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            <Button
              size="lg"
              onClick={() => {
                if (isFollowUpMode) {
                  onSessionTypeSelected('follow_up', selectedBaseline!, 'facial');
                } else {
                  onSessionTypeSelected('baseline', undefined, 'facial');
                }
              }}
              className="h-48 flex flex-col items-center justify-center gap-4 text-xl"
            >
              <UserCircle className="w-16 h-16" />
              <span className="font-bold">Facial Scan</span>
            </Button>
            
            <Button
              size="lg"
              onClick={() => {
                if (isFollowUpMode) {
                  onSessionTypeSelected('follow_up', selectedBaseline!, 'hair');
                } else {
                  onSessionTypeSelected('baseline', undefined, 'hair');
                }
              }}
              className="h-48 flex flex-col items-center justify-center gap-4 text-xl"
            >
              <UserCircle className="w-16 h-16" />
              <span className="font-bold">Hair Scan</span>
            </Button>
            
            <Button
              size="lg"
              onClick={() => {
                if (isFollowUpMode) {
                  onSessionTypeSelected('follow_up', selectedBaseline!, 'targeted');
                } else {
                  onSessionTypeSelected('baseline', undefined, 'targeted');
                }
              }}
              className="h-48 flex flex-col items-center justify-center gap-4 text-xl"
            >
              <UserCircle className="w-16 h-16" />
              <span className="font-bold">Targeted Scan</span>
            </Button>
          </div>
          <Button
            variant="outline"
            onClick={() => {
              setShowScanTypeSelector(false);
              setShowBaselineSelector(false);
            }}
            className="w-full text-lg py-6"
          >
            Back
          </Button>
        </div>
      ) : showBaselineSelector ? (
        <div className="w-full max-w-4xl space-y-6">
          <p className="text-2xl text-center mb-8">Select baseline session for comparison:</p>
          <div className="space-y-2">
            {baselineSessions.map((session) => (
              <Button
                key={session.id}
                variant={selectedBaseline === session.id ? 'default' : 'outline'}
                onClick={() => {
                  setSelectedBaseline(session.id);
                  setShowScanTypeSelector(true);
                }}
                className="w-full justify-start text-lg py-6"
              >
                {new Date(session.created_at).toLocaleDateString()} - {session.required_analyses?.[0] || 'Unknown'}
              </Button>
            ))}
          </div>
          <Button
            variant="outline"
            onClick={() => setShowBaselineSelector(false)}
            className="w-full text-lg py-6"
          >
            Back
          </Button>
        </div>
      ) : (
        <div className="w-full max-w-4xl space-y-6">
          <p className="text-2xl text-center mb-8">What would you like to do today?</p>

          <div className="grid grid-cols-2 gap-8">
            <Button
              size="lg"
              onClick={handleNewBaseline}
              className="h-56 flex flex-col items-center justify-center gap-6 text-2xl"
            >
              <Plus className="w-20 h-20" />
              <div className="text-center">
                <div className="font-bold">New Session</div>
                <div className="text-lg opacity-90">(Baseline)</div>
              </div>
            </Button>

            <Button
              size="lg"
              onClick={handleFollowUp}
              disabled={baselineSessions.length === 0}
              className="h-56 flex flex-col items-center justify-center gap-6 text-2xl"
            >
              <RefreshCw className="w-20 h-20" />
              <div className="text-center">
                <div className="font-bold">Follow-up</div>
                <div className="text-lg opacity-90">
                  {baselineSessions.length > 0 
                    ? `${baselineSessions.length} baseline session${baselineSessions.length > 1 ? 's' : ''} available`
                    : 'No baseline sessions'
                  }
                </div>
              </div>
            </Button>
          </div>
        </div>
      )}
    </motion.div>
  );
};
