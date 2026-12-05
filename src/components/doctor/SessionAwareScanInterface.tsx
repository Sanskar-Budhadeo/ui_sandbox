
import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { MedicalFaceScanInterface } from './MedicalFaceScanInterface';
import { MedicalHairScanInterface } from './MedicalHairScanInterface';
import { MedicalSkinAreaScanInterface } from './MedicalSkinAreaScanInterface';
import { ArrowLeft, CheckCircle, ArrowRight, Loader2 } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import { supabase } from '@/integrations/supabase/client';

import { useMobileDetection } from '@/hooks/useMobileDetection';

interface SessionAwareScanInterfaceProps {
  patientId: string;
  sessionId: string;
  doctorId: string;
}

export const SessionAwareScanInterface: React.FC<SessionAwareScanInterfaceProps> = ({
  patientId,
  sessionId,
  doctorId
}) => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { isMobile } = useMobileDetection();
  
  const [patientData, setPatientData] = useState<{ id: string; full_name: string; email: string; phone?: string } | null>(null);
  const [isLoadingPatient, setIsLoadingPatient] = useState(true);
  
  const analysisType = searchParams.get('analysisType') || 'face-analysis';
  const isCompact = isMobile;

  // Fetch real patient data
  useEffect(() => {
    const loadPatientData = async () => {
      if (!patientId) {
        setIsLoadingPatient(false);
        return;
      }
      
      try {
        const { data, error } = await supabase
          .from('profiles')
          .select('id, full_name, email, phone')
          .eq('id', patientId)
          .single();
        
        if (error) throw error;
        
        setPatientData(data);
      } catch (error) {
        console.error('Error loading patient data:', error);
        // Fallback to basic info
        setPatientData({
          id: patientId,
          full_name: 'Patient',
          email: ''
        });
      } finally {
        setIsLoadingPatient(false);
      }
    };
    
    loadPatientData();
  }, [patientId]);

  const handleScanSuccess = (scanId: string, imageUrl: string) => {
    console.log('=== SESSION AWARE SCAN SUCCESS ===');
    console.log('scanId:', scanId);
    console.log('analysisType:', analysisType);
    console.log('patientId:', patientId);
    
    toast({
      title: "Analysis Complete",
      description: "Scan completed successfully!",
    });

    // Navigate to appropriate report page based on analysis type
    let reportUrl = '';
    
    switch (analysisType) {
      case 'face-analysis':
        reportUrl = `/doctor/report/facial/${scanId}?patientId=${patientId}&sessionId=${sessionId}`;
        break;
      case 'hair-analysis':
        reportUrl = `/doctor/report/hair/${scanId}?patientId=${patientId}&sessionId=${sessionId}`;
        break;
      case 'skin-area-analysis':
        reportUrl = `/doctor/report/skin/${scanId}?patientId=${patientId}&sessionId=${sessionId}`;
        break;
      default:
        // Fallback to session selection for unknown types
        reportUrl = `/doctor/scan?patientId=${patientId}&sessionId=${sessionId}&sessionType=continue&categories=facial`;
        break;
    }
    
    console.log('Navigating to:', reportUrl);
    navigate(reportUrl);
  };

  const handleBackToSelection = () => {
    navigate(`/doctor/scan?patientId=${patientId}&sessionId=${sessionId}&sessionType=continue&categories=facial`);
  };

  const renderCurrentInterface = () => {
    if (isLoadingPatient) {
      return (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      );
    }
    
    const patient = {
      id: patientId,
      patient: {
        id: patientId,
        full_name: patientData?.full_name || 'Patient',
        email: patientData?.email || '',
        phone: patientData?.phone
      }
    };

    switch (analysisType) {
      case 'face-analysis':
        return (
          <MedicalFaceScanInterface
            patient={patient}
            onSuccess={handleScanSuccess}
            isProcessing={false}
          />
        );
      case 'hair-analysis':
        return (
          <MedicalHairScanInterface
            patient={patient}
            onSuccess={handleScanSuccess}
            isProcessing={false}
          />
        );
      case 'skin-area-analysis':
        return (
          <MedicalSkinAreaScanInterface
            patient={patient}
            onSuccess={handleScanSuccess}
            isProcessing={false}
          />
        );
      default:
        return (
          <Card className="max-w-2xl mx-auto">
            <CardHeader>
              <CardTitle>Invalid Analysis Type</CardTitle>
            </CardHeader>
            <CardContent>
              <p>The requested analysis type is not supported.</p>
              <Button onClick={handleBackToSelection} className="mt-4">
                Back to Selection
              </Button>
            </CardContent>
          </Card>
        );
    }
  };

  const getAnalysisTitle = () => {
    switch (analysisType) {
      case 'face-analysis':
        return 'Facial Analysis';
      case 'hair-analysis':
        return 'Hair Analysis';
      case 'skin-area-analysis':
        return 'Skin Area Analysis';
      default:
        return 'Analysis';
    }
  };

  return (
    <div className={isCompact ? "p-2" : "max-w-6xl mx-auto p-6"}>
      {/* Header */}
      <div className={isCompact ? "mb-2" : "mb-6"}>
        <Button variant="outline" onClick={handleBackToSelection} className={isCompact ? "mb-1" : "mb-4"} size={isCompact ? "sm" : "default"}>
          <ArrowLeft className="w-4 h-4 mr-2" />
          {isCompact ? "Back" : "Back to Analysis Selection"}
        </Button>
        
        <h1 className={isCompact ? "text-lg font-bold text-gray-900 mb-1" : "text-2xl font-bold text-gray-900 mb-2"}>
          {isCompact ? getAnalysisTitle() : `${getAnalysisTitle()} - Session Analysis`}
        </h1>
        {!isCompact && <p className="text-gray-600">Session ID: {sessionId}</p>}
      </div>

      {/* Session Info */}
      {!isCompact && (
        <Card className="mb-6">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-medium">Baseline Session</h3>
                <p className="text-sm text-gray-600">Patient ID: {patientId}</p>
              </div>
              <Badge variant="secondary">Active Session</Badge>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Current Analysis Interface */}
      {renderCurrentInterface()}
    </div>
  );
};
