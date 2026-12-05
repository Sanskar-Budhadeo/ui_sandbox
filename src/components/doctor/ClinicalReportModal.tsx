import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useDoctorAuth } from '@/doctor/hooks/useDoctorAuth';
import { UnifiedDoctorHairReport } from '@/components/reports/hair/UnifiedDoctorHairReport';
import { UnifiedDoctorFacialReport } from '@/components/reports/facial/UnifiedDoctorFacialReport';
import { TargetedSkinHtmlReport } from '@/components/reports/TargetedSkinHtmlReport';
import { TreatmentPlanModal } from '@/components/doctor/TreatmentPlanModal';
import { GenerateTreatmentButton } from '@/components/doctor/GenerateTreatmentButton';
import { Loader2, Eye, Scissors, Stethoscope } from 'lucide-react';

interface ClinicalReportModalProps {
  reportType: 'facial' | 'hair' | 'skin';
  reportId: string;
  patientId: string;
  sessionId?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const ClinicalReportModal: React.FC<ClinicalReportModalProps> = ({
  reportType,
  reportId,
  patientId,
  sessionId,
  open,
  onOpenChange
}) => {
  const [loading, setLoading] = useState(true);
  const [reportData, setReportData] = useState<any>(null);
  const [patientName, setPatientName] = useState<string>('');
  const [treatmentModalOpen, setTreatmentModalOpen] = useState(false);
  const [existingTreatmentPlan, setExistingTreatmentPlan] = useState<any>(null);
  const { toast } = useToast();
  const { user } = useDoctorAuth();

  useEffect(() => {
    if (open && reportId) {
      loadReportData();
    }
  }, [open, reportId, reportType]);

  const loadReportData = async () => {
    setLoading(true);
    try {
      let data = null;

      if (reportType === 'facial') {
        const { data: facialData, error } = await supabase
          .from('comprehensive_facial_analysis')
          .select('*')
          .eq('id', reportId)
          .maybeSingle();
        if (error) throw error;
        data = facialData;
      } else if (reportType === 'hair') {
        const { data: hairData, error } = await supabase
          .from('comprehensive_hair_analysis')
          .select('*')
          .eq('id', reportId)
          .maybeSingle();
        if (error) throw error;
        data = hairData;
      } else if (reportType === 'skin') {
        const { data: skinData, error } = await supabase
          .from('targeted_skin_analysis')
          .select('*')
          .eq('id', reportId)
          .maybeSingle();
        if (error) throw error;
        data = skinData;
      }

      if (!data) throw new Error('Report not found');
      setReportData(data);

      // Load patient name
      const pid = patientId || data.patient_id;
      if (pid) {
        const { data: patientData } = await supabase
          .from('profiles')
          .select('full_name')
          .eq('id', pid)
          .maybeSingle();
        setPatientName(patientData?.full_name || 'Unknown Patient');
      }

      // Load existing treatment plan
      const currentSessionId = sessionId || data.session_id;
      if (currentSessionId && pid) {
        const { data: treatment } = await supabase
          .from('treatment_suggestions')
          .select('*')
          .eq('patient_id', pid)
          .eq('session_id', currentSessionId)
          .in('approval_status', ['approved', 'pending'])
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        
        setExistingTreatmentPlan(treatment);
      }
    } catch (error) {
      console.error('Error loading report:', error);
      toast({
        title: "Error",
        description: "Failed to load report",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const getReportIcon = () => {
    switch (reportType) {
      case 'facial': return Eye;
      case 'hair': return Scissors;
      case 'skin': return Stethoscope;
    }
  };

  const getReportTitle = () => {
    switch (reportType) {
      case 'facial': return 'Comprehensive Facial Analysis';
      case 'hair': return 'Comprehensive Hair Analysis';
      case 'skin': return 'Targeted Skin Analysis';
    }
  };

  const ReportIcon = getReportIcon();

  const renderReport = () => {
    if (!reportData) return null;

    switch (reportType) {
      case 'facial':
        return (
          <UnifiedDoctorFacialReport 
            analysis={reportData} 
            patientName={patientName}
          />
        );
      case 'hair':
        return (
          <UnifiedDoctorHairReport 
            analysis={reportData} 
            patientName={patientName}
          />
        );
      case 'skin':
        return (
          <TargetedSkinHtmlReport 
            htmlReport={reportData.html_report || ''}
            analysisData={reportData}
            patientName={patientName}
            patientId={patientId || reportData.patient_id}
            sessionId={sessionId || reportData.session_id}
            doctorId={user?.id}
          />
        );
    }
  };

  const currentSessionId = sessionId || reportData?.session_id;
  const currentPatientId = patientId || reportData?.patient_id;

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-6xl max-h-[90vh] overflow-hidden flex flex-col p-0">
          <DialogHeader className="px-6 py-4 border-b flex-shrink-0">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-primary/10">
                  <ReportIcon className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <DialogTitle className="text-lg">{getReportTitle()}</DialogTitle>
                  <p className="text-sm text-muted-foreground">{patientName}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {currentSessionId && currentPatientId && user?.id && (
                  <GenerateTreatmentButton
                    reportId={reportId}
                    reportType={reportType}
                    patientId={currentPatientId}
                    doctorId={user.id}
                    sessionId={currentSessionId}
                  />
                )}
              </div>
            </div>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto px-6 py-4">
            {loading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
              </div>
            ) : (
              renderReport()
            )}
          </div>
        </DialogContent>
      </Dialog>

      {existingTreatmentPlan && (
        <TreatmentPlanModal
          open={treatmentModalOpen}
          onOpenChange={setTreatmentModalOpen}
          patientId={currentPatientId}
          sessionId={currentSessionId}
          analysisId={reportId}
          mode="view"
          existingTreatmentPlan={existingTreatmentPlan}
          onTreatmentSaved={() => {
            setTreatmentModalOpen(false);
            loadReportData();
          }}
        />
      )}
    </>
  );
};
