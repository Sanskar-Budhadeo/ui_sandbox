import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/components/ui/use-toast";
import { useNavigate } from "react-router-dom";
import { ProductCategory } from "@/components/reports/types";

export const useDoctorProductAnalysis = () => {
  const [isProcessing, setIsProcessing] = useState(false);
  const { toast } = useToast();
  const navigate = useNavigate();

  const analyzeProduct = async (scanId: string, imageUrl: string, category: ProductCategory, patientId?: string) => {
    // Skip processing if neutral category is somehow selected
    if (category === 'neutral') {
      toast({
        title: "Invalid Category",
        description: "Please select a valid analysis category",
        variant: "destructive",
      });
      return;
    }
    
    try {
      setIsProcessing(true);
      console.log('Starting doctor analysis for:', { scanId, imageUrl, category, patientId });
      
      // Determine which function to call based on category
      const functionName = 
        category === 'hair' ? 'analyze-hair' : 
        category === 'skin' ? 'analyze-skin' :
        category === 'medicine' ? 'analyze-medicine' : 
        'analyze-cosmetic';

      console.log(`Invoking ${functionName} edge function with scan_id: ${scanId}`);
      
      const { data, error } = await supabase.functions.invoke(functionName, {
        body: {
          scan_id: scanId,
          image_url: imageUrl,
        },
      });
      

      if (error) {
        console.error(`Analysis error from ${functionName}:`, error);
        
        // Handle different types of errors with user-friendly messages
        let errorMessage = "Analysis failed. Please try again.";
        
        if (error.message?.includes("AI service temporarily unavailable")) {
          errorMessage = "Our analysis service is temporarily busy. Please try again in a moment.";
        } else if (error.message?.includes("Unable to process the image")) {
          errorMessage = "Unable to analyze this image. Please try taking a clearer photo with better lighting.";
        } else if (error.message?.includes("Network error")) {
          errorMessage = "Connection issue. Please check your internet and try again.";
        } else if (error.message?.includes("non-2xx status code")) {
          errorMessage = "Analysis service temporarily unavailable. Please try again shortly.";
        }
        
        throw new Error(errorMessage);
      }

      if (!data) {
        console.error(`Invalid response from ${functionName}: no data returned`);
        throw new Error('Invalid response from analysis function');
      }

      console.log(`Analysis successful for ${category}:`, data);

      toast({
        title: "✅ Analysis complete",
        description: "Your product has been analyzed successfully.",
      });

      // Navigate to the appropriate doctor report page based on category
      const baseParams = patientId ? `?patientId=${patientId}` : '';
      
      if (category === 'skin') {
        // For skin analysis, navigate to the doctor skin analysis report
        const analysisId = data.analysis?.id || data.skin_analysis?.id;
        if (!analysisId) {
          console.error('No skin analysis ID found in response:', data);
          throw new Error('No skin analysis ID found in response');
        }
        navigate(`/doctor/report/skin/${analysisId}${baseParams}`);
      } else if (category === 'hair') {
        // For hair analysis, navigate to the doctor hair analysis report
        const analysisId = data.analysis?.id || data.hair_analysis?.id;
        if (!analysisId) {
          console.error('No hair analysis ID found in response:', data);
          throw new Error('No hair analysis ID found in response');
        }
        navigate(`/doctor/report/hair/${analysisId}${baseParams}`);
      } else if (category === 'medicine') {
        // For medicine products, navigate to the doctor medicine analysis report
        if (!data.report || !data.report.id) {
          console.error('No medicine report ID found in response:', data);
          throw new Error('No medicine report ID found in response');
        }
        console.log('Navigating to doctor medicine report:', `/doctor/report/medicine/${data.report.id}${baseParams}`);
        navigate(`/doctor/report/medicine/${data.report.id}${baseParams}`);
      } else if (category === 'cosmetic') {
        // For cosmetic products, navigate to the doctor cosmetic report
        if (!data.report || !data.report.id) {
          console.error('No cosmetic report ID found in response:', data);
          throw new Error('No cosmetic report ID found in response');
        }
        console.log('Navigating to doctor cosmetic report:', `/doctor/report/cosmetic/${data.report.id}${baseParams}`);
        navigate(`/doctor/report/cosmetic/${data.report.id}${baseParams}`);
      }
    } catch (error) {
      console.error('Doctor analysis error:', error);
      toast({
        title: "❌ Analysis failed",
        description: error instanceof Error ? error.message : "Failed to analyze the product. Please try again.",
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