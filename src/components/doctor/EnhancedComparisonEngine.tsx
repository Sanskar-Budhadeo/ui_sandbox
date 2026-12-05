import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { 
  Calendar, 
  Image as ImageIcon, 
  TrendingUp, 
  TrendingDown, 
  Users, 
  Activity,
  Target,
  Zap,
  RefreshCw,
  FileText,
  Eye,
  Camera,
  ChevronDown
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { motion } from 'framer-motion';
import { format } from 'date-fns';
import { DermatologistComparisonView } from './DermatologistComparisonView';
import { ComprehensiveFacialComparisonView } from './ComprehensiveFacialComparisonView';
import { ComprehensiveHairComparisonView } from './ComprehensiveHairComparisonView';
import { TargetedSkinComparisonView } from './TargetedSkinComparisonView';

interface EnhancedComparisonEngineProps {
  patientId: string;
  doctorId: string;
  currentSessionId: string;
  autoStart?: boolean;
}

interface ScanSession {
  id: string;
  session_date: string;
  session_type: string;
  analysis_completion_status: any;
  session_notes?: string;
  baseline_session_id?: string;
}

interface TreatmentPlan {
  id: string;
  plan_name: string;
  treatment_type: string;
  plan_status: string;
  created_at: string;
  start_date?: string;
  end_date?: string;
  plan_details: any;
  session_id?: string;
}

export const EnhancedComparisonEngine: React.FC<EnhancedComparisonEngineProps> = ({
  patientId,
  doctorId,
  currentSessionId,
  autoStart = false
}) => {
  const [selectedScanType, setSelectedScanType] = useState<string>('facial');
  const [baselineSessionId, setBaselineSessionId] = useState<string>('');
  const [followUpSessionId, setFollowUpSessionId] = useState<string>(currentSessionId);
  const [comparisonData, setComparisonData] = useState<any>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [showComparison, setShowComparison] = useState(false);
  const { toast } = useToast();

  // Fetch available sessions for the patient
  const { data: sessions, isLoading: sessionsLoading } = useQuery({
    queryKey: ['patient-sessions', patientId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('patient_scan_sessions')
        .select('*')
        .eq('patient_id', patientId)
        .order('session_date', { ascending: false });
      
      if (error) throw error;
      return data as ScanSession[];
    }
  });

  // Treatment type mapping function
  const getScanTypeToTreatmentTypes = (scanType: string): string[] => {
    const mapping: Record<string, string[]> = {
      'facial': ['skin'], // Only show skin treatments for facial scans
      'hair': ['hair'],
      'targeted_skin': ['skin']
    };
    return mapping[scanType] || [scanType];
  };

  // Fetch treatment plans for context
  const { data: treatmentPlans } = useQuery({
    queryKey: ['treatment-plans', patientId, selectedScanType, followUpSessionId, baselineSessionId],
    queryFn: async () => {
      const validTreatmentTypes = getScanTypeToTreatmentTypes(selectedScanType);
      
      console.log(`Fetching treatments for scan type: ${selectedScanType}, types: ${validTreatmentTypes.join(', ')}`);
      console.log(`Session IDs - baseline: ${baselineSessionId}, followUp: ${followUpSessionId}`);
      
      const { data, error } = await supabase
        .from('treatment_suggestions')
        .select('*')
        .eq('patient_id', patientId)
        .in('treatment_type', validTreatmentTypes)
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      
      console.log(`Found ${data.length} treatments, filtering for sessions...`);
      
      // For facial scans, prioritize treatments linked to the current sessions
      if (selectedScanType === 'facial') {
        // Log all treatments to understand what's available
        data.forEach(plan => {
          console.log(`Treatment plan: ${plan.id}, type: ${plan.treatment_type}, status: ${plan.plan_status}, session: ${plan.session_id || 'none'}`);
        });
      }
      
      return data as TreatmentPlan[];
    }
  });

  // Auto-select baseline session
  useEffect(() => {
    if (sessions && sessions.length >= 2) {
      // Find the current session
      const currentSession = sessions.find(s => s.id === currentSessionId);
      if (currentSession) {
        // If current session has a baseline_session_id, use that
        if (currentSession.baseline_session_id) {
          setBaselineSessionId(currentSession.baseline_session_id);
        } else {
          // Otherwise, find the most recent baseline session
          const baselineSession = sessions.find(s => s.session_type === 'baseline');
          if (baselineSession) {
            setBaselineSessionId(baselineSession.id);
          }
        }
      }
    }
  }, [sessions, currentSessionId]);

  // Automatically fetch existing comparison data when sessions are available
  useEffect(() => {
    const fetchExistingComparison = async () => {
      if (followUpSessionId && patientId && selectedScanType && !comparisonData && !isGenerating) {
        try {
          const { data, error } = await supabase
            .from('ai_analysis_comparisons')
            .select('*')
            .eq('followup_session_id', followUpSessionId)
            .eq('patient_id', patientId)
            .eq('analysis_type', selectedScanType)
            .maybeSingle();

          if (error) {
            console.error('Error fetching existing comparison:', error);
            return;
          }

          if (data) {
            console.log('Found existing comparison data:', data);
            setComparisonData(data);
            setShowComparison(true);
          }
        } catch (error) {
          console.error('Error fetching comparison:', error);
        }
      }
    };

    fetchExistingComparison();
  }, [followUpSessionId, patientId, selectedScanType, comparisonData, isGenerating]);

  const generateComparison = async () => {
    if (!baselineSessionId || !followUpSessionId) {
      toast({
        title: "Missing Session",
        description: "Please select both baseline and follow-up sessions",
        variant: "destructive"
      });
      return;
    }

    setIsGenerating(true);
    try {
      // Get the appropriate treatment types for this scan
      const validTreatmentTypes = getScanTypeToTreatmentTypes(selectedScanType);
      
      console.log('Generating comparison with params:', {
        patientId,
        doctorId,
        baselineSessionId,
        followUpSessionId,
        analysisType: selectedScanType,
        treatmentTypes: validTreatmentTypes
      });
      
      const { data, error } = await supabase.functions.invoke('generate-progress-comparison', {
        body: {
          patientId,
          doctorId,
          baselineSessionId,
          followUpSessionId,
          analysisType: selectedScanType,
          treatmentTypes: validTreatmentTypes // Send the mapped treatment types
        }
      });

      if (error) throw error;

      if (data.success) {
        setComparisonData(data.comparisonData);
        setShowComparison(true);
        toast({
          title: "Comparison Generated",
          description: "AI comparison analysis completed successfully"
        });
      } else {
        throw new Error(data.error || 'Failed to generate comparison');
      }
    } catch (error: any) {
      console.error('Comparison generation error:', error);
      toast({
        title: "Generation Failed",
        description: error.message || "Failed to generate comparison",
        variant: "destructive"
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const getSessionDisplayName = (session: ScanSession) => {
    const date = format(new Date(session.session_date), 'MMM dd, yyyy');
    const sessionType = session.session_type ? ` (${session.session_type})` : '';
    const notes = session.session_notes ? ` - ${session.session_notes}` : '';
    return `${date}${sessionType}${notes}`;
  };

  const getActiveTreatmentPlan = () => {
    return treatmentPlans?.find(plan => 
      plan.plan_status === 'active' || plan.plan_status === 'ongoing'
    );
  };

  // Filter sessions by type
  const baselineSessions = sessions?.filter(session => session.session_type === 'baseline') || [];
  const followUpSessions = sessions?.filter(session => session.session_type === 'follow_up') || [];
  
  // Get follow-up sessions for selected baseline
  const getLinkedFollowUpSessions = () => {
    if (!baselineSessionId) return followUpSessions;
    return followUpSessions.filter(session => session.baseline_session_id === baselineSessionId);
  };

  const renderScanTypeSelector = () => (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Target className="h-5 w-5" />
          Scan Type Selection
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Select value={selectedScanType} onValueChange={setSelectedScanType}>
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Select scan type to compare" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="facial">
              <div className="flex items-center gap-2">
                <Eye className="h-4 w-4" />
                Facial Analysis (5 areas)
              </div>
            </SelectItem>
            <SelectItem value="hair">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4" />
                Hair Analysis (6 views)
              </div>
            </SelectItem>
            <SelectItem value="targeted_skin">
              <div className="flex items-center gap-2">
                <Target className="h-4 w-4" />
                Targeted Skin Analysis
              </div>
            </SelectItem>
          </SelectContent>
        </Select>
        
        {sessions && (
          <div className="mt-4 text-sm text-muted-foreground">
            {sessions.length} {selectedScanType} scans available for comparison
          </div>
        )}
      </CardContent>
    </Card>
  );

  const renderSessionSelector = () => (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Calendar className="h-5 w-5" />
          Session Selection
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <label className="text-sm font-medium text-muted-foreground">Baseline Scan</label>
          <Select value={baselineSessionId} onValueChange={(value) => {
            setBaselineSessionId(value);
            setFollowUpSessionId(''); // Reset follow-up when baseline changes
          }}>
            <SelectTrigger className="w-full mt-1">
              <SelectValue placeholder="Select baseline session" />
            </SelectTrigger>
            <SelectContent className="bg-background border border-border">
              {baselineSessions.map((session) => (
                <SelectItem key={session.id} value={session.id}>
                  <div className="flex items-center justify-between w-full">
                    <span>{getSessionDisplayName(session)}</span>
                    {session.id === currentSessionId && (
                      <Badge variant="outline" className="ml-2">Current</Badge>
                    )}
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div>
          <label className="text-sm font-medium text-muted-foreground">Follow-up Scan</label>
          <Select value={followUpSessionId} onValueChange={setFollowUpSessionId}>
            <SelectTrigger className="w-full mt-1">
              <SelectValue placeholder="Select follow-up session" />
            </SelectTrigger>
            <SelectContent className="bg-background border border-border">
              {getLinkedFollowUpSessions().map((session) => (
                <SelectItem key={session.id} value={session.id}>
                  <div className="flex items-center justify-between w-full">
                    <span>{getSessionDisplayName(session)}</span>
                    {session.id === currentSessionId && (
                      <Badge variant="outline" className="ml-2">Current</Badge>
                    )}
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </CardContent>
    </Card>
  );

  const renderTreatmentContext = () => {
    const activePlans = treatmentPlans?.filter(plan => 
      plan.plan_status === 'active' || plan.plan_status === 'ongoing'
    ) || [];

    // Correctly filter treatments for each session
    const baselineSession = sessions?.find(s => s.id === baselineSessionId);
    const followUpSession = sessions?.find(s => s.id === followUpSessionId);
    
    const baselineTreatments = treatmentPlans?.filter(plan => {
      // First, ensure it's the right treatment type for facial scans
      if (selectedScanType === 'facial' && plan.treatment_type !== 'skin') return false;
      
      // Check if directly linked to baseline session
      if (plan.session_id === baselineSessionId) return true;
      
      // If no baseline session found, don't show any treatments
      if (!baselineSession) return false;
      
      // Check if treatment was active during baseline session
      if (plan.start_date) {
        const planStart = new Date(plan.start_date);
        const sessionDate = new Date(baselineSession.session_date);
        const planEnd = plan.end_date ? new Date(plan.end_date) : new Date();
        
        return planStart <= sessionDate && planEnd >= sessionDate;
      }
      
      return false;
    }) || [];

    // For current treatments, focus on the specific session and the latest active plan
    const currentTreatments = treatmentPlans?.filter(plan => {
      // First, ensure it's the right treatment type for facial scans
      if (selectedScanType === 'facial' && plan.treatment_type !== 'skin') return false;
      
      // Check if directly linked to follow-up session
      if (plan.session_id === followUpSessionId) return true;
      
      // Otherwise only show active plans
      return plan.plan_status === 'active';
    }) || [];
    
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5" />
            Treatment Context ({selectedScanType})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Baseline Treatment Section */}
          {baselineTreatments.length > 0 && (
            <div>
              <h4 className="font-medium text-sm mb-3 text-muted-foreground">
                Baseline Treatment ({baselineSession ? format(new Date(baselineSession.session_date), 'MMM dd, yyyy') : 'N/A'})
              </h4>
              <div className="space-y-3">
                {baselineTreatments.map((plan) => (
                  <div key={`baseline-${plan.id}`} className="space-y-2 p-3 rounded-lg bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-sm">{plan.plan_name}</span>
                      <Badge variant="outline" className="text-blue-700 border-blue-300">
                        {plan.plan_status}
                      </Badge>
                    </div>
                    <div className="text-xs text-muted-foreground">
                      Type: {plan.treatment_type} | Started: {plan.start_date ? format(new Date(plan.start_date), 'MMM dd, yyyy') : 'Not specified'}
                    </div>
                    {plan.plan_details?.medications && Object.keys(plan.plan_details.medications).length > 0 && (
                      <div className="text-xs">
                        <span className="font-medium">Medications: </span>
                        {Object.keys(plan.plan_details.medications).join(', ')}
                      </div>
                    )}
                    {plan.plan_details?.procedures && Array.isArray(plan.plan_details.procedures) && plan.plan_details.procedures.length > 0 && (
                      <div className="text-xs">
                        <span className="font-medium">Procedures: </span>
                        {plan.plan_details.procedures.join(', ')}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Current/Follow-up Treatment Section */}
          {currentTreatments.length > 0 && (
            <div>
              <h4 className="font-medium text-sm mb-3 text-muted-foreground">
                Current Treatment {followUpSession ? `(${format(new Date(followUpSession.session_date), 'MMM dd, yyyy')})` : ''}
              </h4>
              <div className="space-y-3">
                {currentTreatments.map((plan) => (
                  <div key={`current-${plan.id}`} className="space-y-2 p-3 rounded-lg bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-sm">{plan.plan_name}</span>
                      <Badge variant="outline" className="text-green-700 border-green-300">
                        {plan.plan_status}
                      </Badge>
                    </div>
                    <div className="text-xs text-muted-foreground">
                      Type: {plan.treatment_type} | Started: {plan.start_date ? format(new Date(plan.start_date), 'MMM dd, yyyy') : 'Not specified'}
                    </div>
                    {plan.plan_details?.medications && Object.keys(plan.plan_details.medications).length > 0 && (
                      <div className="text-xs">
                        <span className="font-medium">Medications: </span>
                        {Object.keys(plan.plan_details.medications).join(', ')}
                      </div>
                    )}
                    {plan.plan_details?.procedures && Array.isArray(plan.plan_details.procedures) && plan.plan_details.procedures.length > 0 && (
                      <div className="text-xs">
                        <span className="font-medium">Procedures: </span>
                        {plan.plan_details.procedures.join(', ')}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* No Treatment Found */}
          {baselineTreatments.length === 0 && currentTreatments.length === 0 && (
            <div className="space-y-2">
              <div className="text-sm text-muted-foreground">
                No treatment plans found for {selectedScanType} analysis
              </div>
              <div className="text-xs text-muted-foreground">
                Looking for treatment types: {getScanTypeToTreatmentTypes(selectedScanType).join(', ')}
              </div>
            </div>
          )}

          {/* Treatment Mapping Info */}
          <div className="text-xs text-muted-foreground pt-2 border-t">
            Treatment types mapped: {getScanTypeToTreatmentTypes(selectedScanType).join(', ')}
          </div>
        </CardContent>
      </Card>
    );
  };

  const renderComparisonView = () => {
    if (!comparisonData) return null;

    // Get the specific treatment plan relevant to the selected sessions
    const getSessionTreatmentPlan = () => {
      // For facial scans, find session-specific skin treatment
      if (selectedScanType === 'facial') {
        const sessionTreatment = treatmentPlans?.find(plan => 
          plan.treatment_type === 'skin' && 
          (plan.session_id === followUpSessionId || plan.session_id === baselineSessionId)
        );
        return sessionTreatment || getActiveTreatmentPlan();
      } else {
        return getActiveTreatmentPlan();
      }
    };

    switch (selectedScanType) {
      case 'facial':
        return <ComprehensiveFacialComparisonView 
          comparisonData={comparisonData} 
          treatmentContext={getSessionTreatmentPlan()}
          sessionId={followUpSessionId}
          baselineSessionId={baselineSessionId}
          patientId={patientId}
          doctorId={doctorId}
        />;
      case 'hair':
        return <ComprehensiveHairComparisonView 
          comparisonData={comparisonData}
          treatmentContext={getSessionTreatmentPlan()}
        />;
      case 'targeted_skin':
        return <TargetedSkinComparisonView 
          comparisonData={comparisonData}
          treatmentContext={getSessionTreatmentPlan()}
        />;
      default:
        return <DermatologistComparisonView 
          comparisonData={comparisonData} 
        />;
    }
  };

  if (showComparison && comparisonData) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <Button 
            variant="outline" 
            onClick={() => setShowComparison(false)}
            className="flex items-center gap-2"
          >
            <ChevronDown className="h-4 w-4" />
            Back to Selection
          </Button>
          <Button 
            variant="outline" 
            onClick={generateComparison}
            disabled={isGenerating}
            className="flex items-center gap-2"
          >
            <RefreshCw className={`h-4 w-4 ${isGenerating ? 'animate-spin' : ''}`} />
            Regenerate
          </Button>
        </div>
        
        {renderComparisonView()}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {renderScanTypeSelector()}
        {renderSessionSelector()}
        {renderTreatmentContext()}
      </div>

      <Card>
        <CardContent className="pt-6">
          <div className="text-center space-y-4">
            <div className="flex items-center justify-center gap-4">
              <Button
                onClick={generateComparison}
                disabled={!baselineSessionId || !followUpSessionId || isGenerating}
                size="lg"
                className="flex items-center gap-2"
              >
                {isGenerating ? (
                  <>
                    <RefreshCw className="h-5 w-5 animate-spin" />
                    Generating Comparison...
                  </>
                ) : (
                  <>
                    <Zap className="h-5 w-5" />
                    Generate AI Comparison
                  </>
                )}
              </Button>
            </div>
            
            {(!baselineSessionId || !followUpSessionId) && (
              <p className="text-sm text-muted-foreground">
                Please select both baseline and follow-up sessions to generate comparison
              </p>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};