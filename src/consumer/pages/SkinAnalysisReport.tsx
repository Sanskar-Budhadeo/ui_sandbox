import { useParams, useNavigate } from "react-router-dom";
import { useSkinAnalysis } from "@/hooks/useSkinAnalysis";
import { useEffect, useState, useCallback } from "react";
import { useToast } from "@/components/ui/use-toast";
import { useAuth } from "../hooks/useAuth";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useMobileDetection } from "@/hooks/useMobileDetection";
import { StandardReportHeader } from "@/consumer/components/reports/shared/ReportHeader";
import { MobilePageTemplate } from "@/components/mobile/MobilePageTemplate";
import { ReportActionBar } from "@/consumer/components/reports/shared/ReportActionBar";
import { ConsumerSkinReport } from "@/components/reports/consumer/ConsumerSkinReport";
import { SkinReportDashboard } from "@/consumer/components/reports/self-analysis/SkinReportDashboard";
import { buildSkinMeta } from "@/consumer/components/reports/self-analysis/skin-helpers";
import { SkinSelfAnalysisReportPrint } from "@/consumer/components/reports/self-analysis/print/SkinSelfAnalysisReportPrint";
import { renderPrintElement } from "@/utils/renderPrintElement";
import { usePdfDownload } from "@/hooks/usePdfDownload";
import { ListenButton } from '@/components/consumer-voice/ListenButton';
import { reportVoiceSummary } from '@/lib/consumerVoice';

const SkinAnalysisReportPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { reportId } = useParams();
  const { isMobile } = useMobileDetection();
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [clinicMeta, setClinicMeta] = useState<{ name?: string; logoUrl?: string | null }>({});
  const { downloadPdf } = usePdfDownload();

  const { data: analysis, isLoading, error } = useSkinAnalysis(
    user?.id || "",
    !reportId,
    reportId
  );

  useEffect(() => {
    if (!analysis?.id) return;
    const fetchScanDetails = async () => {
      try {
        // 1) Direct: analysis.scan_id (when present on the analysis row)
        const directScanId = (analysis as any)?.scan_id;
        if (directScanId) {
          const { data: scanData } = await supabase
            .from("scans")
            .select("image_url")
            .eq("id", directScanId)
            .maybeSingle();
          if (scanData?.image_url) {
            setImageUrl(scanData.image_url);
            console.debug("[SkinReport] imageUrl (direct)", scanData.image_url);
            return;
          }
        }

        // 2) Lookup via analysis_scans link table
        const { data: analysisScans } = await supabase
          .from("analysis_scans")
          .select("scan_id")
          .eq("analysis_id", analysis.id)
          .eq("analysis_type", "skin")
          .maybeSingle();

        if (analysisScans?.scan_id) {
          const { data: scanData } = await supabase
            .from("scans")
            .select("image_url")
            .eq("id", analysisScans.scan_id)
            .maybeSingle();
          if (scanData?.image_url) {
            setImageUrl(scanData.image_url);
            console.debug("[SkinReport] imageUrl (linked)", scanData.image_url);
            return;
          }
        }

        // 3) Fallback: most recent skin scan for this user
        if (user?.id) {
          const { data: recentScan } = await supabase
            .from("scans")
            .select("image_url")
            .eq("user_id", user.id)
            .eq("product_category", "skin")
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle();
          if (recentScan?.image_url) {
            setImageUrl(recentScan.image_url);
            console.debug("[SkinReport] imageUrl (recent fallback)", recentScan.image_url);
            return;
          }
        }

        console.debug("[SkinReport] imageUrl could not be resolved");
      } catch (err) {
        console.error("Error fetching scan image:", err);
      }
    };
    fetchScanDetails();
  }, [analysis, user?.id]);


  useEffect(() => {
    if (error) {
      toast({
        title: "Error loading skin analysis",
        description: "We couldn't load your skin analysis data. Please try again.",
        variant: "destructive",
      });
    }
  }, [error, toast]);

  useEffect(() => {
    if (reportId && !isLoading && !analysis) {
      toast({
        title: "Skin Analysis Not Found",
        description: `We couldn't find the skin analysis with ID: ${reportId}`,
        variant: "destructive",
      });
    }
  }, [reportId, analysis, isLoading, toast]);

  // Resolve clinic meta (name + logo) for the print/PDF letterhead.
  useEffect(() => {
    const sessionId = (analysis as any)?.session_id;
    if (!sessionId) return;
    (async () => {
      try {
        const { data: sessionData } = await supabase
          .from("patient_scan_sessions")
          .select("doctor_id")
          .eq("id", sessionId)
          .maybeSingle();
        if (!sessionData?.doctor_id) return;
        const { data: doctorData } = await supabase
          .from("doctor_profiles")
          .select("clinic_name, clinic_logo_url")
          .eq("user_id", sessionData.doctor_id)
          .maybeSingle();
        if (doctorData) {
          setClinicMeta({
            name: doctorData.clinic_name || undefined,
            logoUrl: doctorData.clinic_logo_url || undefined,
          });
        }
      } catch (err) {
        console.warn("Could not load clinic meta for PDF:", err);
      }
    })();
  }, [analysis]);

  // Build a print element for mobile WhatsApp/PDF. Re-created when analysis changes.
  const printElement = analysis ? (
    <SkinSelfAnalysisReportPrint
      analysis={analysis}
      patientName="Skin Health Analysis"
      clinicName={clinicMeta.name}
      clinicLogoUrl={clinicMeta.logoUrl}
    />
  ) : null;

  const handleMobileDownloadPDF = useCallback(async () => {
    if (!analysis) return;
    try {
      const { container, cleanup } = await renderPrintElement(
        <SkinSelfAnalysisReportPrint
          analysis={analysis}
          patientName="Skin Health Analysis"
          clinicName={clinicMeta.name}
          clinicLogoUrl={clinicMeta.logoUrl}
        />
      );
      await downloadPdf(container, "Skin Health Analysis", "Targeted_Skin");
      cleanup();
    } catch (err) {
      console.error("PDF generation failed:", err);
      toast({
        title: "Download failed",
        description: "Could not generate your PDF. Please try again.",
        variant: "destructive",
      });
    }
  }, [analysis, clinicMeta, downloadPdf, toast]);

  // ---------- Desktop ----------
  if (!isMobile) {
    if (isLoading) {
      return (
        <div className="w-full bg-background">
          <div className="max-w-6xl mx-auto px-5 py-6 animate-pulse space-y-3">
            <div className="grid grid-cols-8 gap-2.5">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="h-14 bg-muted rounded-lg" />
              ))}
            </div>
            <div className="grid grid-cols-12 gap-2.5">
              <div className="col-span-7 h-48 bg-muted rounded-lg" />
              <div className="col-span-5 h-48 bg-muted rounded-lg" />
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-24 bg-muted rounded-lg" />
              ))}
            </div>
          </div>
        </div>
      );
    }

    if (!analysis) {
      return (
        <div className="w-full bg-background">
          <div className="text-center py-16">
            <h2 className="text-2xl font-semibold text-foreground mb-2">No Analysis Found</h2>
            <p className="text-muted-foreground mb-4">Please complete a skin analysis first.</p>
            <Button onClick={() => navigate('/scan')}>Get Skin Analysis</Button>
          </div>
        </div>
      );
    }

    return (
      <div className="w-full bg-background print:bg-white">
        <div className="print:hidden">
          <StandardReportHeader
            title="Skin Health Analysis"
            category="skin"
            analysisDate={analysis.created_at}
            reportId={analysis.id}
            imageUrl={imageUrl}
            analysisData={analysis}
            patientId={user?.id}
            meta={buildSkinMeta(analysis)}
          />
        </div>

        <div id="analysis-report">
          <div className="px-5 py-3 print:hidden"><ListenButton text={reportVoiceSummary('skin', analysis)} label="Listen to report summary" selectLanguage /></div>
          <SkinReportDashboard analysis={analysis} imageUrl={imageUrl} />
        </div>

        <footer className="max-w-6xl mx-auto px-5 pb-10 pt-4">
          <div className="rounded-lg bg-muted/40 ring-1 ring-border p-3 text-center text-[11px] text-muted-foreground">
            <p className="font-semibold text-foreground mb-1">Disclaimer</p>
            <p className="leading-relaxed">
              This report is generated by MediKno AI for informational purposes only. It is not a substitute for
              professional medical advice, diagnosis, or treatment.
            </p>
            <p className="mt-1 opacity-70">© {new Date().getFullYear()} MediKno. All rights reserved.</p>
          </div>
        </footer>
      </div>
    );
  }

  // ---------- Mobile ----------
  if (!analysis && !isLoading) {
    return (
      <MobilePageTemplate>
        <div className="text-center py-12">
          <h2 className="text-xl font-semibold text-foreground mb-2">No Analysis Found</h2>
          <p className="text-muted-foreground mb-4">Please complete a skin analysis first.</p>
          <Button onClick={() => navigate('/scan')}>Get Skin Analysis</Button>
        </div>
      </MobilePageTemplate>
    );
  }

  return (
    <MobilePageTemplate loading={isLoading} noPadding animateContent={false}>
      {analysis && (
        <>
          <StandardReportHeader
            title="Skin Health Analysis"
            category="skin"
            analysisDate={analysis.created_at}
            reportId={analysis.id}
            imageUrl={imageUrl}
            analysisData={analysis}
            patientId={user?.id}
            meta={buildSkinMeta(analysis)}
          />

          <div className="pb-20 overflow-x-hidden break-words min-w-0 print:pb-0">
            <div id="analysis-report">
              <div className="px-4 py-3 print:hidden"><ListenButton text={reportVoiceSummary('skin', analysis)} label="Listen to report summary" selectLanguage /></div>
              <ConsumerSkinReport analysis={analysis} imageUrl={imageUrl} />
            </div>

            <footer className="px-4 pt-4 pb-2">
              <div className="rounded-lg bg-muted/40 ring-1 ring-border p-3 text-center text-[11px] text-muted-foreground">
                <p className="font-semibold text-foreground mb-1">Disclaimer</p>
                <p className="leading-relaxed">
                  This report is generated by MediKno AI for informational purposes only. It is not a substitute for
                  professional medical advice, diagnosis, or treatment.
                </p>
                <p className="mt-1 opacity-70">© {new Date().getFullYear()} MediKno</p>
              </div>
            </footer>
          </div>

          <ReportActionBar
            reportId={analysis.id}
            category="skin"
            reportName="Skin Health Analysis"
            analysisData={analysis}
            patientId={user?.id}
            showAskMedikno={true}
            skinAnalysisId={analysis.id}
            skinContext={{
              overallHealthScore: analysis.overall_health_score,
              skinType: analysis.skin_type,
              hydrationLevel: analysis.hydration_level,
              concerns: analysis.skin_concerns?.map((c: any) => c.concern),
              biologicalAge: analysis.anti_aging_analysis?.biological_age
            }}
            printElement={printElement}
            onDownloadPDF={handleMobileDownloadPDF}
          />
        </>
      )}
    </MobilePageTemplate>
  );
};

export default SkinAnalysisReportPage;
