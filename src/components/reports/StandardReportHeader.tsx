
import React from "react";
import { motion } from "framer-motion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Calendar, Printer, Save, ArrowLeft } from "lucide-react";
import { format } from "date-fns";
import { ShareReportButton } from "@/components/mobile/ShareReportButton";
import { AnalyseReportButton } from "./AnalyseReportButton";
import { useToast } from "@/hooks/use-toast";
import { useNavigate } from "react-router-dom";
import { useMobileDetection } from "@/hooks/useMobileDetection";
import { supabase } from "@/integrations/supabase/client";
import { FacialReportPrint } from "./facial/FacialReportPrint";
import { HairReportPrint } from "./hair/HairReportPrint";
import { TargetedSkinReportPrint } from "./skin/TargetedSkinReportPrint";




interface StandardReportHeaderProps {
  title: string;
  category: 'medicine' | 'cosmetic' | 'skin' | 'hair' | 'hair_product';
  analysisDate?: string;
  reportId?: string;
  imageUrl?: string | null;
  analysisData?: any;
}

export const StandardReportHeader = ({ 
  title, 
  category, 
  analysisDate, 
  reportId,
  imageUrl,
  analysisData
}: StandardReportHeaderProps) => {
  const { toast } = useToast();
  const navigate = useNavigate();
  const { isMobile } = useMobileDetection();
  const [isGenerating, setIsGenerating] = React.useState(false);

  const formattedDate = analysisDate
    ? format(new Date(analysisDate), "MMMM d, yyyy")
    : "";

  const handleDownloadPDF = async (skinVariant: 'patient' | 'doctor' = 'doctor') => {
    if (!analysisData) {
      toast({
        title: "Error",
        description: "No analysis data available to generate PDF",
        variant: "destructive",
      });
      return;
    }

    try {
      // Fetch clinic branding through session data
      const sessionId = analysisData.session_id;
      let clinicName = undefined;
      let clinicLogoUrl = undefined;

      console.log('[StandardReportHeader] PDF Generation - Session ID:', sessionId);

      if (sessionId) {
        const { data: sessionData } = await supabase
          .from('patient_scan_sessions')
          .select('doctor_id')
          .eq('id', sessionId)
          .maybeSingle();

        console.log('[StandardReportHeader] Session data:', sessionData);

        if (sessionData?.doctor_id) {
          const { data: doctorData } = await supabase
            .from('doctor_profiles')
            .select('clinic_name, clinic_logo_url')
            .eq('user_id', sessionData.doctor_id)
            .maybeSingle();

          console.log('[StandardReportHeader] Doctor data:', doctorData);

          clinicName = doctorData?.clinic_name || undefined;
          clinicLogoUrl = doctorData?.clinic_logo_url || undefined;
          
          console.log('[StandardReportHeader] Final clinic info:', { clinicName, clinicLogoUrl });
        }
      }

      // Determine report type
      const getReportType = (): 'Facial' | 'Hair' | 'Targeted_Skin' => {
        if (category === 'skin') return 'Targeted_Skin';
        if (category === 'hair' || category === 'hair_product') return 'Hair';
        return 'Facial';
      };

      const reportType = getReportType();

      // Normalize data for different report types
      let dataForPrint = analysisData;
      
      // Facial reports: extract from unified_analysis_data or clinical_report
      if (reportType === 'Facial') {
        if (analysisData?.unified_analysis_data) {
          dataForPrint = {
            ...analysisData,
            ...analysisData.unified_analysis_data,
            created_at: analysisData.created_at,
            patient_id: analysisData.patient_id,
            id: analysisData.id,
          };
        } else if (analysisData?.clinical_report) {
          dataForPrint = {
            ...analysisData,
            ...analysisData.clinical_report,
            created_at: analysisData.created_at,
            patient_id: analysisData.patient_id,
            id: analysisData.id,
          };
        }
      }
      
      // Hair reports: extract from unified_analysis_data
      if (reportType === 'Hair' && analysisData?.unified_analysis_data) {
        dataForPrint = {
          ...analysisData.unified_analysis_data,
          created_at: analysisData.created_at,
          patient_id: analysisData.patient_id,
          id: analysisData.id,
        };
      }

      // Use browser print window approach
      const { printWindowPdf } = await import('@/utils/printWindowPdf');

      const filename = `${title}_${reportType}_Report`;
      let element: React.ReactElement;

      if (reportType === 'Facial') {
        element = (
          <FacialReportPrint
            data={dataForPrint}
            patientName={title}
            clinicName={clinicName}
            clinicLogoUrl={clinicLogoUrl}
          />
        );
      } else if (reportType === 'Hair') {
        element = (
          <HairReportPrint
            analysis={dataForPrint}
            patientName={title}
            clinicName={clinicName}
            clinicLogoUrl={clinicLogoUrl}
          />
        );
      } else {
        element = (
          <TargetedSkinReportPrint
            analysisData={dataForPrint}
            patientName={title}
            clinicName={clinicName}
            clinicLogoUrl={clinicLogoUrl}
            variant={skinVariant}
          />
        );
      }

      const success = await printWindowPdf(element, filename);
      if (!success) {
        toast({
          title: "Pop-up Blocked",
          description: "Please allow pop-ups for this site and try again.",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error('PDF generation error:', error);
      toast({
        title: "Download Failed",
        description: "There was an error generating your PDF. Please try again.",
        variant: "destructive",
      });
    }
  };

  const handleSave = () => {
    toast({
      title: "Report Saved",
      description: `Your ${category} analysis has been saved to your profile.`,
    });
  };

  const handleBackToReports = () => {
    navigate('/reports');
  };

  const reportDataForSharing = {
    title: `My ${category.charAt(0).toUpperCase() + category.slice(1)} Health Analysis`,
    summary: `Here is my ${category} health report from MediKno.`,
    url: typeof window !== 'undefined' ? window.location.href : '',
  };

  const getCategoryIcon = () => {
    switch (category) {
      case 'medicine': return '💊';
      case 'cosmetic': return '✨';
      case 'skin': return '🧴';
      case 'hair': return '💇';
      case 'hair_product': return '🧴';
      default: return '📊';
    }
  };

  // Render header for both mobile and desktop
  return (
    <div className="bg-white border-b border-gray-200 print:border-none mt-16">
      <div className="w-full px-4 py-4">
        {isMobile ? (
          // Mobile variant
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <div className="flex flex-col gap-4">
              <div className="flex items-start gap-3">
                {/* Report Image */}
                {imageUrl && (
                  <motion.div 
                    className="relative overflow-hidden rounded-2xl shadow-sm"
                    whileHover={{ scale: 1.05 }}
                    transition={{ duration: 0.3 }}
                  >
                    <img 
                      src={imageUrl} 
                      alt={title}
                      className="w-16 h-16 object-cover"
                    />
                  </motion.div>
                )}

                <div className="flex-1">
                  <h1 className="text-xl font-bold text-gray-800 mb-1">
                    {title}
                  </h1>
                  <p className="text-gray-500 text-sm mb-2">
                    A comprehensive {category} analysis report powered by AI.
                  </p>
                  
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge variant="outline" className="text-xs bg-gray-100 border-gray-200 text-gray-700">
                      <span className="mr-1">{getCategoryIcon()}</span>
                      {category.charAt(0).toUpperCase() + category.slice(1)} Analysis
                    </Badge>
                    
                    {formattedDate && (
                      <div className="flex items-center gap-1 text-xs text-gray-600">
                        <Calendar className="h-3 w-3" />
                        <span>{formattedDate}</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Mobile Action Buttons */}
              <div className="flex items-center gap-2 flex-wrap">
                {reportId && (
                  <AnalyseReportButton
                    reportId={reportId}
                    category={category}
                    reportName={title}
                    analysisData={analysisData}
                    variant="outline"
                    size="sm"
                    className="flex-1 min-w-0"
                  />
                )}
                <ShareReportButton 
                  reportData={reportDataForSharing} 
                  size="sm" 
                  variant="outline" 
                  className="px-3" 
                />
                {category === 'skin' ? (
                  <>
                    <Button
                      onClick={() => handleDownloadPDF('patient')}
                      size="sm"
                      variant="outline"
                      disabled={isGenerating}
                      className="px-3"
                      title="Patient copy (A4)"
                    >
                      <Printer className="w-4 h-4 mr-1" /> Patient
                    </Button>
                    <Button
                      onClick={() => handleDownloadPDF('doctor')}
                      size="sm"
                      disabled={isGenerating}
                      className="bg-gray-900 text-white hover:bg-gray-800 px-3"
                      title="Doctor copy (A4)"
                    >
                      <Printer className="w-4 h-4 mr-1" /> Doctor
                    </Button>
                  </>
                ) : (
                  <Button
                    onClick={() => handleDownloadPDF()}
                    size="sm"
                    disabled={isGenerating}
                    className="bg-gray-900 text-white hover:bg-gray-800 px-3"
                  >
                    <Printer className="w-4 h-4" />
                  </Button>
                )}
              </div>
            </div>
          </motion.div>
        ) : (
          // Desktop variant
          <div className="flex items-center justify-between">
            <div className="flex items-start gap-4">
              {imageUrl && (
                <img 
                  src={imageUrl} 
                  alt={title} 
                  className="w-16 h-16 rounded-xl object-cover border border-gray-200"
                />
              )}
              <div>
                <h1 className="text-2xl font-bold text-gray-800">
                  {title}
                </h1>
                <div className="flex items-center gap-3 mt-1">
                  <Badge variant="outline" className="text-xs bg-gray-100 border-gray-200 text-gray-700">
                    <span className="mr-1">{getCategoryIcon()}</span>
                    {category.charAt(0).toUpperCase() + category.slice(1)} Analysis
                  </Badge>
                  {formattedDate && (
                    <div className="flex items-center gap-1 text-xs text-gray-600">
                      <Calendar className="h-3 w-3" />
                      <span>{formattedDate}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
            
            {/* Desktop Action Buttons */}
            <div className="flex items-center gap-3">
              {reportId && (
                <AnalyseReportButton
                  reportId={reportId}
                  category={category}
                  reportName={title}
                  analysisData={analysisData}
                  variant="outline"
                  size="sm"
                />
              )}
              <Button 
                variant="outline" 
                size="sm" 
                onClick={handleSave} 
                className="gap-1"
              >
                <Save className="h-3 w-3" />
                <span>Save</span>
              </Button>
              <ShareReportButton 
                reportData={reportDataForSharing} 
                size="sm" 
                variant="outline" 
              />
              {category === 'skin' ? (
                <>
                  <Button
                    onClick={() => handleDownloadPDF('patient')}
                    size="sm"
                    variant="outline"
                    disabled={isGenerating}
                  >
                    <Printer className="w-3 h-3 mr-1" />
                    Patient PDF
                  </Button>
                  <Button
                    onClick={() => handleDownloadPDF('doctor')}
                    size="sm"
                    disabled={isGenerating}
                    className="bg-gray-900 text-white hover:bg-gray-800"
                  >
                    <Printer className="w-3 h-3 mr-1" />
                    {isGenerating ? 'Generating...' : 'Doctor PDF'}
                  </Button>
                </>
              ) : (
                <Button
                  onClick={() => handleDownloadPDF()}
                  size="sm"
                  disabled={isGenerating}
                  className="bg-gray-900 text-white hover:bg-gray-800"
                >
                  <Printer className="w-3 h-3 mr-1" />
                  {isGenerating ? 'Generating...' : 'PDF'}
                </Button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};