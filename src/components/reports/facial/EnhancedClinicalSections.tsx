import React from 'react';
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { AlertTriangle, CheckCircle, XCircle, Info, TrendingUp, Activity, Shield, Eye, Clock, Users } from "lucide-react";
import { cn } from "@/lib/utils";

// Risk Profiling Dashboard Component
interface RiskProfilingProps {
  riskData: {
    pih_risk?: { score: number; assessment: string };
    keloid_risk?: { score: number; assessment: string };
    photosensitivity_risk?: { score: number; assessment: string };
    procedural_suitability?: {
      chemical_peels?: { score: number; contraindications: string[]; assessment: string };
      microneedling?: { score: number; contraindications: string[]; assessment: string };
      laser_therapies?: { score: number; contraindications: string[]; assessment: string };
      comedone_extraction?: { score: number; contraindications: string[]; assessment: string };
      isotretinoin?: { score: number; contraindications: string[]; assessment: string };
    };
  };
}

export const RiskProfilingDashboard: React.FC<RiskProfilingProps> = ({ riskData }) => {
  const getRiskLevel = (score: number) => {
    if (score <= 3) return { level: 'Low', color: 'text-green-600', bg: 'bg-green-50' };
    if (score <= 6) return { level: 'Moderate', color: 'text-yellow-600', bg: 'bg-yellow-50' };
    return { level: 'High', color: 'text-red-600', bg: 'bg-red-50' };
  };

  const getSuitabilityIcon = (score: number) => {
    if (score >= 8) return <CheckCircle className="w-4 h-4 text-green-600" />;
    if (score >= 5) return <Info className="w-4 h-4 text-yellow-600" />;
    return <XCircle className="w-4 h-4 text-red-600" />;
  };

  return (
    <Card className="p-6">
      <div className="flex items-center gap-2 mb-4">
        <Shield className="w-5 h-5 text-primary" />
        <h3 className="text-lg font-semibold">Risk Profiling & Procedural Suitability</h3>
      </div>
      
      {/* Risk Assessment Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        {[
          { key: 'pih_risk', label: 'PIH Risk', data: riskData.pih_risk },
          { key: 'keloid_risk', label: 'Keloid Risk', data: riskData.keloid_risk },
          { key: 'photosensitivity_risk', label: 'Photosensitivity Risk', data: riskData.photosensitivity_risk }
        ].map(({ key, label, data }) => {
          if (!data) return null;
          const risk = getRiskLevel(data.score);
          
          return (
            <div key={key} className={cn("p-3 rounded-lg border", risk.bg)}>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium">{label}</span>
                <Badge variant="outline" className={risk.color}>{risk.level}</Badge>
              </div>
              <div className="mb-2">
                <Progress value={data.score * 10} className="h-2" />
              </div>
              <p className="text-xs text-muted-foreground">{data.assessment}</p>
            </div>
          );
        })}
      </div>

      {/* Procedural Suitability */}
      {riskData.procedural_suitability && (
        <div>
          <h4 className="font-semibold mb-3 flex items-center gap-2">
            <Activity className="w-4 h-4" />
            Procedural Suitability Assessment
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {Object.entries(riskData.procedural_suitability).map(([procedure, data]) => (
              <div key={procedure} className="border rounded-lg p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-medium capitalize">{procedure.replace(/_/g, ' ')}</span>
                  {getSuitabilityIcon(data.score)}
                </div>
                <div className="mb-2">
                  <Progress value={data.score * 10} className="h-2" />
                  <span className="text-xs text-muted-foreground">{data.score}/10</span>
                </div>
                <p className="text-sm text-muted-foreground mb-2">{data.assessment}</p>
                {data.contraindications?.length > 0 && (
                  <div className="mt-2">
                    <p className="text-xs font-medium text-red-600 mb-1">Contraindications:</p>
                    <ul className="text-xs text-red-600 list-disc list-inside">
                      {data.contraindications.map((contra, i) => (
                        <li key={i}>{contra}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </Card>
  );
};

// Acne Classification Panel Component
interface AcneClassificationProps {
  acneData: {
    blackheads?: { score: number; assessment: string; confidence?: string };
    whiteheads?: { score: number; assessment: string; confidence?: string };
    papules?: { score: number; assessment: string; confidence?: string };
    pustules?: { score: number; assessment: string; confidence?: string };
    nodules_cysts?: { score: number; assessment: string; confidence?: string };
    scarring_risk?: { score: number; assessment: string; confidence?: string };
  };
}

export const AcneClassificationPanel: React.FC<AcneClassificationProps> = ({ acneData }) => {
  const getConfidenceColor = (confidence?: string) => {
    switch (confidence?.toLowerCase()) {
      case 'high': return 'text-green-600';
      case 'moderate': return 'text-yellow-600';
      case 'low': return 'text-red-600';
      default: return 'text-gray-600';
    }
  };

  const getSeverityColor = (score: number) => {
    if (score <= 2) return 'text-green-600';
    if (score <= 5) return 'text-yellow-600';
    if (score <= 8) return 'text-orange-600';
    return 'text-red-600';
  };

  const lesionTypes = [
    { key: 'blackheads', label: 'Blackheads (Open Comedones)', icon: '⚫' },
    { key: 'whiteheads', label: 'Whiteheads (Closed Comedones)', icon: '⚪' },
    { key: 'papules', label: 'Papules', icon: '🔴' },
    { key: 'pustules', label: 'Pustules', icon: '🟡' },
    { key: 'nodules_cysts', label: 'Nodules/Cysts', icon: '🔵' },
    { key: 'scarring_risk', label: 'Scarring Risk', icon: '⚠️' }
  ];

  return (
    <Card className="p-6">
      <div className="flex items-center gap-2 mb-4">
        <TrendingUp className="w-5 h-5 text-primary" />
        <h3 className="text-lg font-semibold">Acne Classification & Analysis</h3>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {lesionTypes.map(({ key, label, icon }) => {
          const data = acneData[key as keyof typeof acneData];
          if (!data) return null;

          return (
            <div key={key} className="border rounded-lg p-4">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-lg">{icon}</span>
                <span className="font-medium text-sm">{label}</span>
              </div>
              
              <div className="flex items-center justify-between mb-2">
                <span className={cn("text-lg font-bold", getSeverityColor(data.score))}>
                  {data.score}/10
                </span>
                <Badge variant="outline" className={getConfidenceColor(data.confidence)}>
                  {data.confidence || 'Unknown'} confidence
                </Badge>
              </div>
              
              <Progress value={data.score * 10} className="h-2 mb-2" />
              <p className="text-xs text-muted-foreground">{data.assessment}</p>
            </div>
          );
        })}
      </div>
    </Card>
  );
};

// AI Confidence Indicators Component
interface AIConfidenceProps {
  confidenceData: {
    overall_confidence?: string;
    image_quality_limitations?: string;
    section_confidence?: {
      texture_analysis?: string;
      pigmentation_assessment?: string;
      acne_classification?: string;
      aging_assessment?: string;
      conditions_screening?: string;
    };
  };
}

export const AIConfidenceIndicators: React.FC<AIConfidenceProps> = ({ confidenceData }) => {
  const getConfidenceIcon = (confidence: string) => {
    switch (confidence?.toLowerCase()) {
      case 'high': return <CheckCircle className="w-4 h-4 text-green-600" />;
      case 'moderate': return <Info className="w-4 h-4 text-yellow-600" />;
      case 'low': return <AlertTriangle className="w-4 h-4 text-red-600" />;
      default: return <Eye className="w-4 h-4 text-gray-600" />;
    }
  };

  const getConfidenceScore = (confidence: string) => {
    switch (confidence?.toLowerCase()) {
      case 'high': return 90;
      case 'moderate': return 60;
      case 'low': return 30;
      default: return 50;
    }
  };

  return (
    <Card className="p-6">
      <div className="flex items-center gap-2 mb-4">
        <Eye className="w-5 h-5 text-primary" />
        <h3 className="text-lg font-semibold">AI Confidence Assessment</h3>
      </div>
      
      {/* Overall Confidence */}
      <div className="mb-6 p-4 bg-muted/30 rounded-lg">
        <div className="flex items-center justify-between mb-2">
          <span className="font-medium">Overall Analysis Confidence</span>
          <div className="flex items-center gap-2">
            {getConfidenceIcon(confidenceData.overall_confidence || '')}
            <span className="font-bold">{confidenceData.overall_confidence || 'Moderate'}</span>
          </div>
        </div>
        <Progress value={getConfidenceScore(confidenceData.overall_confidence || 'moderate')} className="h-3" />
        {confidenceData.image_quality_limitations && (
          <p className="text-sm text-muted-foreground mt-2">
            <AlertTriangle className="w-4 h-4 inline mr-1" />
            {confidenceData.image_quality_limitations}
          </p>
        )}
      </div>

      {/* Section-wise Confidence */}
      {confidenceData.section_confidence && (
        <div>
          <h4 className="font-semibold mb-3">Section-wise Confidence</h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {Object.entries(confidenceData.section_confidence).map(([section, confidence]) => (
              <div key={section} className="flex items-center justify-between p-3 border rounded-lg">
                <span className="text-sm capitalize">{section.replace(/_/g, ' ')}</span>
                <div className="flex items-center gap-2">
                  {getConfidenceIcon(confidence)}
                  <span className="text-sm font-medium">{confidence}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </Card>
  );
};

// Adaptive Follow-up Timeline Component
interface AdaptiveFollowupProps {
  followupData: {
    immediate_followup?: {
      needed: boolean;
      timing: string;
      clinical_focus: string;
      escalation_triggers: string[];
    };
    short_term_followup?: {
      timing: string;
      clinical_focus: string;
      escalation_triggers: string[];
    };
    medium_term_followup?: {
      timing: string;
      clinical_focus: string;
      escalation_triggers: string[];
    };
    long_term_maintenance?: {
      timing: string;
      clinical_focus: string;
      escalation_triggers: string[];
    };
  };
}

export const AdaptiveFollowupTimeline: React.FC<AdaptiveFollowupProps> = ({ followupData }) => {
  const followupStages = [
    { key: 'immediate_followup', label: 'Immediate Follow-up', icon: <Clock className="w-4 h-4 text-red-500" /> },
    { key: 'short_term_followup', label: 'Short-term Follow-up', icon: <Clock className="w-4 h-4 text-orange-500" /> },
    { key: 'medium_term_followup', label: 'Medium-term Follow-up', icon: <Clock className="w-4 h-4 text-blue-500" /> },
    { key: 'long_term_maintenance', label: 'Long-term Maintenance', icon: <Clock className="w-4 h-4 text-green-500" /> }
  ];

  return (
    <Card className="p-6">
      <div className="flex items-center gap-2 mb-4">
        <Users className="w-5 h-5 text-primary" />
        <h3 className="text-lg font-semibold">Adaptive Follow-up Schedule</h3>
      </div>
      
      <div className="space-y-4">
        {followupStages.map(({ key, label, icon }) => {
          const data = followupData[key as keyof typeof followupData];
          if (!data) return null;

          // Skip immediate follow-up if not needed
          if (key === 'immediate_followup' && 'needed' in data && !data.needed) return null;

          return (
            <div key={key} className="border rounded-lg p-4">
              <div className="flex items-center gap-2 mb-2">
                {icon}
                <span className="font-medium">{label}</span>
                <Badge variant="outline">{data.timing}</Badge>
              </div>
              
              <div className="mb-3">
                <p className="text-sm text-muted-foreground">
                  <strong>Clinical Focus:</strong> {data.clinical_focus}
                </p>
              </div>
              
              {data.escalation_triggers?.length > 0 && (
                <div>
                  <p className="text-xs font-medium text-amber-600 mb-1">Escalation Triggers:</p>
                  <ul className="text-xs text-amber-600 list-disc list-inside">
                    {data.escalation_triggers.map((trigger, i) => (
                      <li key={i}>{trigger}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </Card>
  );
};

// Comparative Progress Tracker Component
interface ProgressTrackerProps {
  trackerData: {
    metrics_to_track?: {
      acne_count_type?: string;
      pigmentation_index?: string;
      hydration_level?: string;
      elasticity_score?: string;
      scar_severity?: string;
    };
  };
}

export const ComparativeProgressTracker: React.FC<ProgressTrackerProps> = ({ trackerData }) => {
  const metrics = [
    { key: 'acne_count_type', label: 'Acne Count & Type', icon: '🔴' },
    { key: 'pigmentation_index', label: 'Pigmentation Index', icon: '🟤' },
    { key: 'hydration_level', label: 'Hydration Level', icon: '💧' },
    { key: 'elasticity_score', label: 'Elasticity Score', icon: '🎯' },
    { key: 'scar_severity', label: 'Scar Severity', icon: '⚠️' }
  ];

  return (
    <Card className="p-6">
      <div className="flex items-center gap-2 mb-4">
        <TrendingUp className="w-5 h-5 text-primary" />
        <h3 className="text-lg font-semibold">Longitudinal Progress Tracking</h3>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {metrics.map(({ key, label, icon }) => {
          const timeline = trackerData.metrics_to_track?.[key as keyof typeof trackerData.metrics_to_track];
          if (!timeline) return null;

          return (
            <div key={key} className="border rounded-lg p-4">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-lg">{icon}</span>
                <span className="font-medium text-sm">{label}</span>
              </div>
              <p className="text-xs text-muted-foreground">
                <strong>Expected Timeline:</strong> {timeline}
              </p>
            </div>
          );
        })}
      </div>
      
      <div className="mt-4 p-3 bg-blue-50 rounded-lg">
        <p className="text-sm text-blue-800">
          <Info className="w-4 h-4 inline mr-2" />
          These metrics will be tracked during follow-up visits to assess treatment progress and make data-driven adjustments.
        </p>
      </div>
    </Card>
  );
};