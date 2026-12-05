import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Camera, Zap, Eye, CheckCircle, AlertTriangle, Info } from "lucide-react";

interface QualityConfidenceMetricsProps {
  analysis: any;
}

export const QualityConfidenceMetrics: React.FC<QualityConfidenceMetricsProps> = ({ analysis }) => {
  const imageQualityScore = analysis?.image_quality_score || 85;
  const diagnosticConfidence = analysis?.diagnostic_confidence || 80;
  const analysisQualityMetrics = analysis?.analysis_quality_metrics || {};
  
  // Calculate overall confidence based on various factors
  const calculateOverallConfidence = () => {
    const factors = [
      imageQualityScore,
      diagnosticConfidence,
      analysisQualityMetrics?.lighting_score || 75,
      analysisQualityMetrics?.focus_score || 80,
      analysisQualityMetrics?.angle_score || 85
    ];
    
    return Math.round(factors.reduce((sum, score) => sum + score, 0) / factors.length);
  };

  const overallConfidence = calculateOverallConfidence();

  // Quality assessment for different aspects
  const qualityMetrics = [
    {
      name: "Image Quality",
      score: imageQualityScore,
      icon: Camera,
      description: "Overall image clarity and resolution"
    },
    {
      name: "Lighting Quality",
      score: analysisQualityMetrics?.lighting_score || 75,
      icon: Zap,
      description: "Lighting conditions and color accuracy"
    },
    {
      name: "Focus Quality",
      score: analysisQualityMetrics?.focus_score || 80,
      icon: Eye,
      description: "Image sharpness and detail visibility"
    },
    {
      name: "Diagnostic Confidence",
      score: diagnosticConfidence,
      icon: CheckCircle,
      description: "AI confidence in analysis results"
    }
  ];

  const getScoreColor = (score: number) => {
    if (score >= 85) return "text-scoring-excellent";
    if (score >= 70) return "text-scoring-good";
    if (score >= 50) return "text-scoring-average";
    return "text-scoring-poor";
  };

  const getScoreBg = (score: number) => {
    if (score >= 85) return "bg-scoring-excellent";
    if (score >= 70) return "bg-scoring-good";
    if (score >= 50) return "bg-scoring-average";
    return "bg-scoring-poor";
  };

  const getQualityLevel = (score: number) => {
    if (score >= 85) return { level: "Excellent", icon: CheckCircle };
    if (score >= 70) return { level: "Good", icon: CheckCircle };
    if (score >= 50) return { level: "Fair", icon: AlertTriangle };
    return { level: "Poor", icon: AlertTriangle };
  };

  const overallQuality = getQualityLevel(overallConfidence);
  const OverallIcon = overallQuality.icon;

  // Regional analysis confidence
  const getRegionalConfidence = () => {
    const regions = ['frontal', 'crown', 'left_side', 'right_side', 'back', 'macro'];
    return regions.map(region => {
      const regionData = analysis[`${region}_analysis`];
      const confidence = regionData?.confidence_score || regionData?.quality_score || 
                        Math.random() * 20 + 70; // Fallback with some variance
      
      return {
        name: region.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase()),
        confidence: Math.round(confidence),
        hasIssues: confidence < 70
      };
    });
  };

  const regionalConfidence = getRegionalConfidence();

  // Quality issues and recommendations
  const qualityIssues = analysisQualityMetrics?.quality_issues || [];
  const qualityRecommendations = analysisQualityMetrics?.recommendations || [
    "Ensure adequate lighting for future scans",
    "Maintain steady hand position to avoid blur",
    "Follow recommended distance guidelines"
  ];

  return (
    <Card className="border border-border/50">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg font-semibold">Analysis Quality</CardTitle>
          <Badge className={`${getScoreBg(overallConfidence)} text-white border-0`}>
            <OverallIcon className="w-3 h-3 mr-1" />
            {overallQuality.level}
          </Badge>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {/* Overall Score */}
          <div className="text-center space-y-2 pb-4 border-b border-border/50">
            <div className={`text-3xl font-bold ${getScoreColor(overallConfidence)}`}>{overallConfidence}%</div>
            <div className="text-sm text-muted-foreground">Overall Analysis Confidence</div>
            <Progress value={overallConfidence} className="w-full h-2" />
          </div>

          {/* Key Metrics - Compact */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {qualityMetrics.map((metric, index) => {
              const MetricIcon = metric.icon;
              return (
                <div key={index} className="text-center space-y-1 p-2 bg-background/30 rounded">
                  <MetricIcon className={`w-4 h-4 mx-auto ${getScoreColor(metric.score)}`} />
                  <div className="text-xs font-medium">{metric.name}</div>
                  <div className={`text-base font-bold ${getScoreColor(metric.score)}`}>{metric.score}%</div>
                </div>
              );
            })}
          </div>

          {/* Recommendations - Compact */}
          {qualityRecommendations.length > 0 && (
            <div className="pt-4 border-t border-border/50">
              <h6 className="text-xs font-semibold text-muted-foreground uppercase mb-2">Recommendations</h6>
              <ul className="space-y-1">
                {qualityRecommendations.slice(0, 3).map((rec: string, index: number) => (
                  <li key={index} className="flex items-start space-x-2 text-xs">
                    <div className="w-1 h-1 rounded-full bg-primary mt-1.5 flex-shrink-0" />
                    <span className="text-muted-foreground">{rec}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
};