
import { useState, useEffect, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/components/ui/use-toast';
import { withRequestDeadline } from '@/lib/requestDeadline';

interface ClinicalReport {
  id: string;
  session_id: string;
  analysis_id: string;
  patient_id: string;
  doctor_id: string | null;
  report_html: string;
  report_metadata: any;
  generated_at: string;
  is_active: boolean;
}

interface ClinicalReportJob {
  id: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  progress_message: string;
  error_message?: string;
  report_id?: string;
  created_at: string;
  updated_at: string;
}

export const useClinicalReport = (sessionId?: string, analysisId?: string, patientId?: string) => {
  const [clinicalReport, setClinicalReport] = useState<ClinicalReport | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [currentJobId, setCurrentJobId] = useState<string | null>(null);
  const [jobStatus, setJobStatus] = useState<ClinicalReportJob | null>(null);
  const [progressMessage, setProgressMessage] = useState<string>('');
  const { toast } = useToast();
  const pollingIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const pollingStartedRef = useRef(0);
  const activeJobRef = useRef<string | null>(null);
  const pollingBusyRef = useRef(false);

  // Check for existing clinical report on mount
  useEffect(() => {
    if (analysisId) {
      checkExistingReport();
    }
  }, [sessionId, analysisId]);

  const checkExistingReport = async () => {
    if (!analysisId) return;
    
    setIsLoading(true);
    try {
      const validSessionId = sessionId && sessionId.trim() !== '' ? sessionId : null;
      
      let query = supabase
        .from('clinical_reports')
        .select('*')
        .eq('analysis_id', analysisId)
        .eq('is_active', true);
      
      // If we have a valid sessionId, filter by it, otherwise look for reports without sessionId
      if (validSessionId) {
        query = query.eq('session_id', validSessionId);
      } else {
        query = query.is('session_id', null);
      }
      
      const { data, error } = await query
        .order('generated_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error) {
        console.error('Error checking existing clinical report:', error);
        return;
      }

      if (data) {
        setClinicalReport(data);
      }
    } catch (error) {
      console.error('Error checking clinical report:', error);
    } finally {
      setIsLoading(false);
    }
  };

  // Cleanup polling on unmount or when job completes
  useEffect(() => {
    return () => {
      activeJobRef.current = null;
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current);
      }
    };
  }, []);

  // Stop polling when job is completed or failed
  useEffect(() => {
    if (jobStatus && ['completed', 'failed'].includes(jobStatus.status)) {
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current);
        pollingIntervalRef.current = null;
      }
      setIsGenerating(false);
    }
  }, [jobStatus]);

  const checkJobStatus = async (jobId: string) => {
    if (activeJobRef.current !== jobId || pollingBusyRef.current) return;
    if (Date.now() - pollingStartedRef.current >= 240000) {
      activeJobRef.current = null;
      if (pollingIntervalRef.current) clearInterval(pollingIntervalRef.current);
      pollingIntervalRef.current = null;
      setIsGenerating(false);
      setProgressMessage('Report status could not be confirmed. Check again before starting another report.');
      toast({ title: 'Report delayed', description: 'Report status could not be confirmed. Check again before retrying.', variant: 'destructive' });
      return;
    }
    pollingBusyRef.current = true;
    try {
      const { data, error } = await withRequestDeadline(signal => supabase.functions.invoke('check-clinical-report-status', {
        body: { jobId }, signal,
      }), 15000);
      if (activeJobRef.current !== jobId) return;

      if (error) {
        console.error('Error checking job status:', error);
        return;
      }

      if (!data?.job) throw new Error('Report status unavailable');
      const { job, clinicalReport: report } = data;
      setJobStatus(job);
      setProgressMessage(job.progress_message || '');

      if (job.status === 'completed' && report) {
        activeJobRef.current = null;
        setClinicalReport(report);
        setCurrentJobId(null);
        toast({
          title: "Success",
          description: "Clinical report generated successfully",
        });
      } else if (job.status === 'failed') {
        activeJobRef.current = null;
        setCurrentJobId(null);
        toast({
          title: "Error",
          description: job.error_message || "Report generation failed",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error('Error checking job status:', error);
    } finally {
      pollingBusyRef.current = false;
    }
  };

  const startPolling = (jobId: string) => {
    if (pollingIntervalRef.current) clearInterval(pollingIntervalRef.current);
    activeJobRef.current = jobId;
    pollingStartedRef.current = Date.now();
    setCurrentJobId(jobId);
    setIsGenerating(true);
    
    // Initial check
    checkJobStatus(jobId);
    
    // Poll every 3 seconds
    pollingIntervalRef.current = setInterval(() => {
      checkJobStatus(jobId);
    }, 3000);
  };

  const generateClinicalReport = async (analysisData: any, patientName: string) => {
    // An uncertain job is not a failed job: recheck it instead of submitting another report.
    if (currentJobId) {
      startPolling(currentJobId);
      return { jobId: currentJobId };
    }
    const validSessionId = sessionId && sessionId.trim() !== '' ? sessionId : null;
    
    console.log('generateClinicalReport called with:', {
      sessionId,
      validSessionId,
      analysisId,
      patientId,
      hasAnalysisData: !!analysisData,
      doctorId: analysisData?.doctor_id
    });
    
    if (!analysisId || !patientId) {
      toast({
        title: "Error",
        description: "Missing required parameters for report generation (analysisId and patientId required)",
        variant: "destructive",
      });
      return null;
    }

    setIsGenerating(true);
    setProgressMessage('Initiating report generation...');
    
    try {
      console.log('Starting background clinical report generation:', {
        analysisData: !!analysisData,
        patientName,
        sessionId: validSessionId,
        analysisId,
        patientId
      });

      // Call the edge function to start background processing
      const { data, error } = await withRequestDeadline(signal => supabase.functions.invoke('generate-clinical-report', {
        signal,
        body: {
          analysisData,
          patientName,
          sessionId: validSessionId,
          analysisId,
          patientId
        }
      }), 30000);

      if (error) {
        console.error('Error starting clinical report generation:', error);
        toast({
          title: "Error",
          description: "Failed to start report generation",
          variant: "destructive",
        });
        setIsGenerating(false);
        return null;
      }

      // Check if we got a cached report
      if (data?.cached && data?.report) {
        setClinicalReport(data.report);
        setIsGenerating(false);
        toast({
          title: "Success",
          description: "Clinical report retrieved from cache",
        });
        return data;
      }

      // Check if we got a job ID for background processing
      if (data?.jobId) {
        toast({
          title: "Processing",
          description: "Clinical report generation started in background",
        });
        startPolling(data.jobId);
        return data;
      }

      // Fallback for old response format
      if (data?.reportId) {
        await checkExistingReport();
        setIsGenerating(false);
        toast({
          title: "Success",
          description: "Clinical report generated successfully",
        });
        return data;
      }

      setIsGenerating(false);
      return data;
    } catch (error) {
      console.error('Error generating clinical report:', error);
      toast({
        title: "Error",
        description: "Failed to generate clinical report",
        variant: "destructive",
      });
      setIsGenerating(false);
      return null;
    }
  };

  // Return a function that triggers showing the report in modal instead of opening new tab
  const viewClinicalReport = () => {
    return clinicalReport;
  };

  return {
    clinicalReport,
    isLoading,
    isGenerating,
    generateClinicalReport,
    viewClinicalReport,
    checkExistingReport,
    progressMessage,
    jobStatus,
    currentJobId
  };
};
