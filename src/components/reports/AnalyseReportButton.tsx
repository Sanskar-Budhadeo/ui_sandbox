import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Sparkles, Loader2 } from "lucide-react";
import { useReportAnalyzer } from "@/hooks/useReportAnalyzer";
import { ReportExplanationDialog } from "./ReportExplanationDialog";

interface AnalyseReportButtonProps {
  reportId: string;
  category: 'medicine' | 'cosmetic' | 'skin' | 'hair' | 'hair_product';
  reportName: string;
  analysisData?: any;
  variant?: "default" | "outline" | "ghost";
  size?: "sm" | "default" | "lg";
  className?: string;
}

export const AnalyseReportButton = ({ 
  reportId, 
  category, 
  reportName, 
  analysisData,
  variant = "outline",
  size = "sm",
  className = ""
}: AnalyseReportButtonProps) => {
  const [showExplanation, setShowExplanation] = useState(false);
  const { isAnalyzing, analysisResult, existingAnalysis, analyzeReport, clearResult } = useReportAnalyzer();

  const handleAnalyze = async () => {
    try {
      // Check if we already have analysis data to avoid re-analyzing
      if (analysisResult || existingAnalysis) {
        setShowExplanation(true);
        return;
      }

      // Prepare report data for analysis
      const reportData = {
        id: reportId,
        category,
        name: reportName,
        score: analysisData?.overall_health_score || analysisData?.safety_score || 75,
        createdAt: analysisData?.created_at || new Date().toISOString(),
        ...analysisData
      };

      await analyzeReport(reportData);
      setShowExplanation(true);
    } catch (error) {
      console.error('Error analyzing report:', error);
    }
  };

  const handleCloseDialog = () => {
    setShowExplanation(false);
  };

  const explanation = analysisResult?.explanation || existingAnalysis?.explanation_text;
  const hasExistingAnalysis = !!(analysisResult || existingAnalysis);

  return (
    <>
      <Button 
        onClick={handleAnalyze}
        variant={variant}
        size={size}
        disabled={isAnalyzing}
        className={`gap-1 ${className}`}
      >
        {isAnalyzing ? (
          <Loader2 className="h-3 w-3 animate-spin" />
        ) : (
          <Sparkles className="h-3 w-3" />
        )}
        <span>{isAnalyzing ? 'Analyzing...' : (hasExistingAnalysis ? 'View Analysis' : 'Analyze Report')}</span>
      </Button>

      {explanation && (
        <ReportExplanationDialog
          isOpen={showExplanation}
          onClose={handleCloseDialog}
          explanation={explanation}
          reportName={reportName}
        />
      )}
    </>
  );
};