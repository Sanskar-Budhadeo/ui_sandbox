import { getReportLanguage } from '@/lib/reportLanguage';
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/components/ui/use-toast";
import { useNavigate } from "react-router-dom";
import { ProductCategory } from "@/components/reports/types";

// Poll the DB for an analysis row keyed by scan_id. Resolves with the route
// to navigate to once the row appears, or null if the timeout elapses.
// This is a Capacitor-safe fallback: even if the edge-function HTTP response
// is dropped by the WebView/network, the moment the backend writes the row
// the app navigates to the report.
const pollForAnalysisRoute = async (
  scanId: string,
  category: ProductCategory,
  abortSignal: { aborted: boolean },
  intervalMs = 3000,
  timeoutMs = 90000,
): Promise<string | null> => {
  const deadline = Date.now() + timeoutMs;

  const checkOnce = async (): Promise<string | null> => {
    try {
      if (category === 'skin' || category === 'hair') {
        const analysisType = category;
        const { data } = await supabase
          .from('analysis_scans')
          .select('analysis_id')
          .eq('scan_id', scanId)
          .eq('analysis_type', analysisType)
          .maybeSingle();
        if (data?.analysis_id) {
          return `/${category}-analysis/${data.analysis_id}`;
        }
      } else {
        // medicine / cosmetic / hair_product → reports table keyed by scan_id
        const { data } = await supabase
          .from('reports')
          .select('id')
          .eq('scan_id', scanId)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        if (data?.id) {
          const routePrefix =
            category === 'medicine' ? '/medicine-analysis' :
            category === 'cosmetic' ? '/cosmetic-analysis' :
            category === 'hair_product' ? '/hair-product-analysis' :
            null;
          if (routePrefix) return `${routePrefix}/${data.id}`;
        }
      }
    } catch (err) {
      console.warn('Polling check failed (will retry):', err);
    }
    return null;
  };

  // Immediate check, then poll
  while (!abortSignal.aborted && Date.now() < deadline) {
    const route = await checkOnce();
    if (route) return route;
    await new Promise((r) => setTimeout(r, intervalMs));
  }
  return null;
};

export const useProductAnalysis = () => {
  const [isProcessing, setIsProcessing] = useState(false);
  const { toast } = useToast();
  const navigate = useNavigate();

  const analyzeProduct = async (scanId: string, imageUrl: string, category: ProductCategory) => {
    if (category === 'neutral') {
      toast({
        title: "Invalid Category",
        description: "Please select a valid analysis category",
        variant: "destructive",
      });
      return;
    }

    if (typeof imageUrl !== 'string' || !imageUrl || imageUrl === 'undefined' || !/^https?:\/\//.test(imageUrl)) {
      console.warn('analyzeProduct: Invalid imageUrl provided', { scanId, imageUrl, category });
      toast({
        title: "Image missing",
        description: "We couldn't read the photo. Please retake or reselect the image.",
        variant: "destructive",
      });
      return;
    }

    // Shared abort flag so whichever branch wins can cancel the other
    const abortFlag = { aborted: false };

    try {
      setIsProcessing(true);
      console.log('Starting analysis for:', { scanId, imageUrl, category });

      // ---- Scan quota gate (free: 1 lifetime per type; paid: monthly pooled) ----
      try {
        const { data: quota, error: quotaErr } = await supabase.functions.invoke(
          'consume-scan-quota',
          { body: { scan_type: category, mode: 'consume' } }
        );
        if (quotaErr) {
          console.warn('Quota check failed, allowing scan to proceed:', quotaErr);
        } else if (quota && quota.consumed === false) {
          toast({
            title: "Scan limit reached",
            description: quota.is_free
              ? "Your free scan for this type is used. Upgrade to continue."
              : "You've used all scans in this billing period. Upgrade your plan.",
            variant: "destructive",
          });
          navigate('/subscription');
          setIsProcessing(false);
          return;
        }
      } catch (qe) {
        console.warn('Quota gate error, allowing scan:', qe);
      }


      const functionName =
        category === 'hair' ? 'analyze-hair' :
        category === 'skin' ? 'analyze-skin' :
        category === 'medicine' ? 'analyze-medicine' :
        category === 'hair_product' ? 'analyze-hair-product' :
        'analyze-cosmetic';

      // Keep the account's report language in sync with this device's choice.
      try {
        const { data: u } = await supabase.auth.getUser();
        if (u?.user) {
          await supabase.from('profiles').update({ preferred_language: getReportLanguage() } as any).eq('id', u.user.id);
        }
      } catch { /* non-blocking */ }

      console.log(`Invoking ${functionName} edge function with scan_id: ${scanId}`);

      // Branch 1: regular edge-function invoke → returns the route to navigate to
      const invokePromise: Promise<{ route: string | null; error?: Error }> = (async () => {
        try {
          const { data, error } = await supabase.functions.invoke(functionName, {
            body: { scan_id: scanId, image_url: imageUrl },
          });

          if (error) {
            console.error(`Analysis error from ${functionName}:`, error);
            return { route: null, error: new Error(error.message || 'Edge function error') };
          }
          if (!data) {
            return { route: null, error: new Error('Invalid response from analysis function') };
          }
          console.log(`Analysis successful for ${category}:`, data);

          if (category === 'skin') {
            const id = data.analysis?.id || data.skin_analysis?.id;
            return id ? { route: `/skin-analysis/${id}` } : { route: null, error: new Error('No skin analysis id') };
          }
          if (category === 'hair') {
            const id = data.analysis?.id || data.hair_analysis?.id;
            return id ? { route: `/hair-analysis/${id}` } : { route: null, error: new Error('No hair analysis id') };
          }
          if (category === 'medicine' && data.report?.id) return { route: `/medicine-analysis/${data.report.id}` };
          if (category === 'cosmetic' && data.report?.id) return { route: `/cosmetic-analysis/${data.report.id}` };
          if (category === 'hair_product' && data.report?.id) return { route: `/hair-product-analysis/${data.report.id}` };
          return { route: null, error: new Error('No report id in response') };
        } catch (err) {
          console.error('Invoke branch threw:', err);
          return { route: null, error: err instanceof Error ? err : new Error(String(err)) };
        }
      })();

      // Branch 2: DB polling fallback — wins if invoke response is lost
      // (common on Capacitor when the WebView drops the long-running fetch).
      const pollPromise: Promise<{ route: string | null }> = (async () => {
        const route = await pollForAnalysisRoute(scanId, category, abortFlag);
        return { route };
      })();

      // Race them: first one with a usable route wins
      const winner = await new Promise<{ route: string | null; error?: Error }>((resolve) => {
        let settled = false;
        const settle = (value: { route: string | null; error?: Error }) => {
          if (settled) return;
          settled = true;
          resolve(value);
        };

        invokePromise.then((r) => {
          if (r.route) settle(r);
          // If invoke errored but poll is still running, give poll a chance
          else if (r.error) {
            // wait for poll to finish; if poll also gives nothing, settle with invoke error
            pollPromise.then((p) => settle(p.route ? p : r));
          }
        });
        pollPromise.then((p) => {
          if (p.route) settle(p);
          // If poll timed out but invoke is still running, wait for invoke
          else {
            invokePromise.then((r) => settle(r.route ? r : (r.error ? r : { route: null, error: new Error('Analysis timed out') })));
          }
        });
      });

      abortFlag.aborted = true; // stop the loser

      if (winner.route) {
        toast({
          title: "✅ Analysis complete",
          description: "Your report is ready.",
        });
        console.log('Navigating to:', winner.route);
        navigate(winner.route);
        return;
      }

      // Neither branch produced a route
      const err = winner.error || new Error('Analysis failed. Please try again.');
      let errorMessage = err.message || "Analysis failed. Please try again.";
      if (errorMessage.includes("AI service temporarily unavailable")) {
        errorMessage = "Our analysis service is temporarily busy. Please try again in a moment.";
      } else if (errorMessage.includes("Unable to process the image")) {
        errorMessage = "Unable to analyze this image. Please try a clearer photo with better lighting.";
      } else if (errorMessage.includes("Network error")) {
        errorMessage = "Connection issue. Please check your internet and try again.";
      } else if (errorMessage.includes("non-2xx status code")) {
        errorMessage = "Analysis service temporarily unavailable. Please try again shortly.";
      }
      throw new Error(errorMessage);
    } catch (error) {
      abortFlag.aborted = true;
      console.error('Analysis error:', error);
      toast({
        title: "❌ Analysis failed",
        description: error instanceof Error ? error.message : "Failed to analyze. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsProcessing(false);
    }
  };

  return {
    isProcessing,
    analyzeProduct,
  };
};
