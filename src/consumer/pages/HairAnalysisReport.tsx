import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useHairAnalysis } from "@/hooks/useHairAnalysis";
import { useToast } from "@/components/ui/use-toast";
import { useAuth } from "../hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Navigation } from "@/components/Navigation";
import { useMobileDetection } from "@/hooks/useMobileDetection";
import { HairAnalysisSection } from "@/components/analysis/HairAnalysisSection";
import { StandardReportHeader } from "@/consumer/components/reports/shared/ReportHeader";
import { Button } from "@/components/ui/button";
import { MobilePageTemplate } from "@/components/mobile/MobilePageTemplate";
import { ReportActionBar } from "@/consumer/components/reports/shared/ReportActionBar";
import { ListenButton } from '@/components/consumer-voice/ListenButton';
import { reportVoiceSummary } from '@/lib/consumerVoice';

const HairAnalysisReportPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { reportId } = useParams();
  const { isMobile } = useMobileDetection();
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  
  const { data: analysis, isLoading, error } = useHairAnalysis(
    user?.id || "", 
    !reportId,
    reportId
  );

  useEffect(() => {
    if (analysis || reportId) {
      const fetchScanDetails = async () => {
        try {
          const scanId = analysis?.scan_id || reportId;
          
          if (scanId) {
            const { data, error } = await supabase
              .from("scans")
              .select("image_url")
              .eq("id", scanId)
              .single();
              
            if (!error && data) {
              setImageUrl(data.image_url);
            } else if (!analysis?.scan_id && reportId) {
              const { data: fallbackData, error: fallbackError } = await supabase
                .from("scans")
                .select("image_url")
                .eq("id", reportId)
                .single();
                
              if (!fallbackError && fallbackData) {
                setImageUrl(fallbackData.image_url);
              }
            }
          }
        } catch (err) {
          console.error("Error fetching scan image:", err);
        }
      };
      
      fetchScanDetails();
    }
  }, [analysis, reportId]);

  useEffect(() => {
    if (error) {
      toast({
        title: "Error loading hair analysis",
        description: "There was a problem loading your hair analysis data.",
        variant: "destructive",
      });
    }
  }, [error, toast]);

  // Desktop layout
  if (!isMobile) {
    if (isLoading) {
      return (
        <div className="w-full bg-background">
          <Navigation />
          <div className="flex items-center justify-center min-h-[calc(100vh-4rem)]">
            <div className="animate-pulse space-y-4 p-8 w-full max-w-4xl">
              <div className="h-12 bg-muted rounded w-1/2 mx-auto"></div>
              <div className="h-48 bg-muted rounded"></div>
              <div className="grid grid-cols-2 gap-4">
                <div className="h-32 bg-muted rounded"></div>
                <div className="h-32 bg-muted rounded"></div>
              </div>
            </div>
          </div>
        </div>
      );
    }

    if (!analysis) {
      return (
        <div className="w-full bg-background">
          <Navigation />
          <div className="text-center py-12">
            <h2 className="text-2xl font-semibold text-foreground mb-2">No Analysis Found</h2>
            <p className="text-muted-foreground mb-4">Please complete a hair analysis first.</p>
            <Button onClick={() => navigate('/scan')}>
              Get Hair Analysis
            </Button>
          </div>
        </div>
      );
    }

    return (
      <div className="w-full bg-background print:bg-white">
        <div className="print:hidden">
          <Navigation />
        </div>
        
        <div className="print:pt-0 mt-16">
          <StandardReportHeader
            title="Hair Health Analysis"
            category="hair"
            analysisDate={analysis.created_at}
            reportId={analysis.id}
            imageUrl={imageUrl}
            analysisData={analysis}
            patientId={user?.id}
          />
          
          <div className="pb-8 print:pb-0">
            <div id="analysis-report">
              <div className="max-w-7xl mx-auto px-2 sm:px-4 lg:px-6 pt-6">
                <div className="py-3 print:hidden"><ListenButton text={reportVoiceSummary('hair', analysis)} label="Listen to report summary" selectLanguage /></div>
                <HairAnalysisSection analysis={analysis} />
              </div>
            </div>
            
            <footer className="mt-8 pt-4 border-t border-border text-center text-xs text-muted-foreground max-w-7xl mx-auto px-2 sm:px-4 lg:px-6 print:mt-6">
              <p className="font-bold mb-1">Disclaimer</p>
              <p className="mb-2 max-w-4xl mx-auto leading-relaxed">
                This report is generated by MediKno AI and is intended for informational purposes only. It is not a substitute for professional medical advice, diagnosis, or treatment.
              </p>
              <p>&copy; {new Date().getFullYear()} MediKno. All rights reserved.</p>
            </footer>
          </div>
        </div>
      </div>
    );
  }

  // Mobile layout with MobilePageTemplate
  if (!analysis && !isLoading) {
    return (
      <MobilePageTemplate>
        <div className="text-center py-12">
          <h2 className="text-xl font-semibold text-foreground mb-2">No Analysis Found</h2>
          <p className="text-muted-foreground mb-4">Please complete a hair analysis first.</p>
          <Button onClick={() => navigate('/scan')}>
            Get Hair Analysis
          </Button>
        </div>
      </MobilePageTemplate>
    );
  }

  return (
    <MobilePageTemplate loading={isLoading} noPadding animateContent={false}>
      {analysis && (
        <>
          <StandardReportHeader
            title="Hair Health Analysis"
            category="hair"
            analysisDate={analysis.created_at}
            reportId={analysis.id}
            imageUrl={imageUrl}
            analysisData={analysis}
            patientId={user?.id}
          />
          
          <div className="pb-20 overflow-x-hidden break-words min-w-0 print:pb-0">
            <div id="analysis-report">
              <div className="px-3 pt-0 min-w-0 break-words [&_.grid>*]:min-w-0 [&_p]:break-words [&_span]:break-words">
                <div className="py-3 print:hidden"><ListenButton text={reportVoiceSummary('hair', analysis)} label="Listen to report summary" selectLanguage /></div>
                <HairAnalysisSection analysis={analysis} />
              </div>
            </div>
            
            <footer className="mt-4 pt-3 border-t border-border text-center text-xs text-muted-foreground px-4 print:mt-6">
              <p className="font-bold mb-1">Disclaimer</p>
              <p className="mb-2 leading-relaxed">
                This report is generated by MediKno AI and is intended for informational purposes only. It is not a substitute for professional medical advice, diagnosis, or treatment.
              </p>
              <p>&copy; {new Date().getFullYear()} MediKno. All rights reserved.</p>
            </footer>
          </div>
          
          <ReportActionBar
            reportId={analysis.id}
            category="hair"
            reportName="Hair Health Analysis"
            analysisData={analysis}
            patientId={user?.id}
            showAskMedikno={true}
            hairAnalysisId={analysis.id}
            hairContext={{
              overallHealthScore: analysis.overall_health_score,
              hairType: analysis.hair_type,
              scalpCondition: analysis.scalp_condition,
              concerns: analysis.section_rationales?.improvement_areas || analysis.care_tips?.slice(0, 3)
            }}
            captureTargetId="analysis-report"
          />
        </>
      )}
    </MobilePageTemplate>
  );
};

export default HairAnalysisReportPage;
