
import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useDoctorAuth } from "@/doctor/hooks/useDoctorAuth";
import { useDoctorProductAnalysis } from "@/hooks/useDoctorProductAnalysis";
import { useToast } from "@/components/ui/use-toast";
import { ProductCategory } from "@/components/reports/types";
import { DoctorCameraInterface } from "@/components/doctor/DoctorCameraInterface";
import { DoctorScanHeader } from "@/components/doctor/DoctorScanHeader";
import { motion } from "framer-motion";

interface Patient {
  id: string;
  patient: {
    id: string;
    full_name: string;
    email: string;
    phone?: string;
    medical_conditions?: string[];
    allergies?: string[];
  };
  consent_given: boolean;
  created_at: string;
}

const DoctorScan = () => {
  const { category } = useParams<{ category: ProductCategory }>();
  const navigate = useNavigate();
  const { isDoctor, doctorProfile, loading, user } = useDoctorAuth();
  const { analyzeProduct, isProcessing: isAnalyzing } = useDoctorProductAnalysis();
  const { toast } = useToast();
  
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  useEffect(() => {
    if (loading) return;
    
    if (!isDoctor || !user) {
      navigate('/doctor/login', { replace: true });
      return;
    }

    // Get patient from session storage
    const patientData = sessionStorage.getItem('selectedPatient');
    const doctorId = sessionStorage.getItem('doctorId');
    
    if (!patientData || !doctorId || doctorId !== user.id) {
      toast({
        title: "❌ No Patient Selected",
        description: "Please select a patient before starting the scan",
        variant: "destructive",
      });
      navigate('/doctor/scan-with-patient', { replace: true });
      return;
    }

    try {
      const patient = JSON.parse(patientData);
      // Skin & hair use the full clinical analysis flow (doctor prompts);
      // Quick Scan stays for medicine/cosmetic products only.
      if ((category === 'skin' || category === 'hair') && patient?.patient?.id) {
        navigate(`/doctor/analysis/${patient.patient.id}`, { replace: true });
        return;
      }
      setSelectedPatient(patient);
    } catch (error) {
      console.error('Error parsing patient data:', error);
      navigate('/doctor/scan-with-patient', { replace: true });
    }
  }, [loading, isDoctor, user, navigate, toast]);

  const handleDoctorScanSuccess = async (scanId: string, imageUrl: string) => {
    if (!category || !selectedPatient || !user) {
      toast({
        title: "❌ Missing Information",
        description: "Required scan information is missing",
        variant: "destructive",
      });
      return;
    }

    setIsProcessing(true);
    try {
      console.log(`Starting doctor analysis for category: ${category}, patient: ${selectedPatient.patient.full_name}`);
      
      // Store doctor and patient context for the analysis
      sessionStorage.setItem('doctorScanContext', JSON.stringify({
        doctorId: user.id,
        patientId: selectedPatient.patient.id,
        scanType: 'doctor_scan'
      }));
      
      await analyzeProduct(scanId, imageUrl, category, selectedPatient.patient.id);
    } catch (error) {
      console.error('Doctor scan analysis error:', error);
      toast({
        title: "❌ Analysis failed",
        description: error instanceof Error ? error.message : "Failed to analyze. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleBack = () => {
    navigate('/doctor/scan-with-patient');
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!isDoctor || !user || !selectedPatient || !category) {
    return null;
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <DoctorScanHeader 
        category={category}
        patient={selectedPatient}
        onBack={handleBack}
      />
      
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative"
      >
        <DoctorCameraInterface
          onSuccess={handleDoctorScanSuccess}
          category={category}
          patient={selectedPatient}
          isProcessing={isProcessing || isAnalyzing}
        />
      </motion.div>
    </div>
  );
};

export default DoctorScan;
