import React from "react";
import { motion } from "framer-motion";
import { AlertTriangle, Droplets, Thermometer, Shield, Zap, Target } from "lucide-react";
import { HairAnalysis } from "@/types/hair-analysis";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";

interface DandruffAnalysisSectionProps {
  analysis: HairAnalysis;
}

const DandruffAnalysisSection: React.FC<DandruffAnalysisSectionProps> = ({ analysis }) => {
  const dandruffData = analysis.dandruff_analysis;
  const scalpMetrics = analysis.enhanced_scalp_metrics;

  if (!dandruffData) {
    return null;
  }

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'mild': return 'bg-scoring-good text-white';
      case 'moderate': return 'bg-scoring-average text-white';
      case 'severe': return 'bg-scoring-poor text-white';
      case 'critical': return 'bg-scoring-critical text-white';
      default: return 'bg-neutral-500 text-white';
    }
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'seborrheic_dermatitis': return <Droplets className="h-5 w-5" />;
      case 'dry_scalp': return <Thermometer className="h-5 w-5" />;
      case 'psoriasis_related': return <Shield className="h-5 w-5" />;
      case 'contact_dermatitis': return <AlertTriangle className="h-5 w-5" />;
      case 'fungal': return <Zap className="h-5 w-5" />;
      case 'seasonal': return <Target className="h-5 w-5" />;
      default: return <Shield className="h-5 w-5" />;
    }
  };

  const getTypeLabel = (type: string) => {
    switch (type) {
      case 'seborrheic_dermatitis': return 'Seborrheic Dermatitis';
      case 'dry_scalp': return 'Dry Scalp Dandruff';
      case 'psoriasis_related': return 'Psoriasis-Related';
      case 'contact_dermatitis': return 'Contact Dermatitis';
      case 'fungal': return 'Fungal Dandruff';
      case 'seasonal': return 'Seasonal Dandruff';
      case 'none': return 'No Dandruff Detected';
      default: return type.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase());
    }
  };

  if (dandruffData.type === 'none') {
    return (
      <Card className="card-elevated">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-scoring-excellent">
            <Shield className="h-5 w-5" />
            Scalp Health Assessment
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-6">
            <div className="text-4xl mb-3">✨</div>
            <h3 className="text-lg font-semibold text-scoring-excellent mb-2">Healthy Scalp Detected</h3>
            <p className="text-muted-foreground">
              No signs of dandruff or significant scalp issues detected. Continue with your current scalp care routine.
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Dandruff Type and Severity */}
      <Card className="card-elevated">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            {getTypeIcon(dandruffData.type)}
            Dandruff Analysis
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-semibold">{getTypeLabel(dandruffData.type)}</h3>
              <p className="text-sm text-muted-foreground">Primary condition identified</p>
            </div>
            <Badge className={getSeverityColor(dandruffData.severity)}>
              {dandruffData.severity.charAt(0).toUpperCase() + dandruffData.severity.slice(1)}
            </Badge>
          </div>

          {/* Flake Characteristics */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 p-4 bg-muted/30 rounded-lg">
            <div className="text-center">
              <div className="text-sm font-medium">Size</div>
              <div className="text-lg capitalize">{dandruffData.flake_characteristics.size}</div>
            </div>
            <div className="text-center">
              <div className="text-sm font-medium">Color</div>
              <div className="text-lg capitalize">{dandruffData.flake_characteristics.color}</div>
            </div>
            <div className="text-center">
              <div className="text-sm font-medium">Texture</div>
              <div className="text-lg capitalize">{dandruffData.flake_characteristics.texture}</div>
            </div>
            <div className="text-center">
              <div className="text-sm font-medium">Coverage</div>
              <div className="text-lg">{dandruffData.affected_zones.overall_coverage}%</div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Affected Areas Map */}
      <Card className="card-elevated">
        <CardHeader>
          <CardTitle>Scalp Zone Analysis</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-4">
            {Object.entries(dandruffData.affected_zones).filter(([key]) => key !== 'overall_coverage').map(([zone, coverage]) => (
              <div key={zone} className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="capitalize">{zone.replace('_', ' ')}</span>
                  <span>{coverage}%</span>
                </div>
                <Progress value={coverage as number} className="h-2" />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Enhanced Scalp Metrics */}
      {scalpMetrics && (
        <Card className="card-elevated">
          <CardHeader>
            <CardTitle>Comprehensive Scalp Health</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {Object.entries(scalpMetrics).filter(([key]) => key !== 'overall_scalp_score').map(([metric, value]) => (
                <div key={metric} className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="capitalize">{metric.replace(/_/g, ' ')}</span>
                    <span>{value}/100</span>
                  </div>
                  <Progress 
                    value={value as number} 
                    className="h-2"
                  />
                </div>
              ))}
            </div>
            <div className="mt-6 p-4 bg-muted/30 rounded-lg">
              <div className="text-center">
                <div className="text-2xl font-bold text-scoring-good">{scalpMetrics.overall_scalp_score}/100</div>
                <div className="text-sm text-muted-foreground">Overall Scalp Health Score</div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Symptoms Assessment */}
      <Card className="card-elevated">
        <CardHeader>
          <CardTitle>Symptom Assessment</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span>Itching Level</span>
                <span>{dandruffData.symptoms.itching_level}/10</span>
              </div>
              <Progress value={dandruffData.symptoms.itching_level * 10} className="h-2" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              {Object.entries(dandruffData.symptoms).filter(([key]) => key !== 'itching_level').map(([symptom, present]) => (
                <div key={symptom} className="flex items-center gap-2">
                  <div className={`w-3 h-3 rounded-full ${present ? 'bg-scoring-poor' : 'bg-scoring-good'}`} />
                  <span className="text-sm capitalize">{symptom.replace(/_/g, ' ')}</span>
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Treatment Recommendations */}
      <Card className="card-elevated">
        <CardHeader>
          <CardTitle>Treatment Plan</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <h4 className="font-semibold mb-3 text-category-medicine">Recommended Treatments</h4>
            <div className="space-y-2">
              {dandruffData.treatment_recommendations.map((treatment, index) => (
                <motion.div
                  key={index}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.1 }}
                  className="flex items-start gap-3 p-3 bg-category-medicine-light rounded-lg"
                >
                  <div className="w-6 h-6 bg-category-medicine text-white rounded-full flex items-center justify-center text-sm font-semibold flex-shrink-0">
                    {index + 1}
                  </div>
                  <span className="text-sm">{treatment}</span>
                </motion.div>
              ))}
            </div>
          </div>

          <div>
            <h4 className="font-semibold mb-3 text-category-skin">Prevention Strategies</h4>
            <div className="space-y-2">
              {dandruffData.prevention_strategies.map((strategy, index) => (
                <div key={index} className="flex items-start gap-3 p-3 bg-category-skin-light rounded-lg">
                  <Shield className="w-5 h-5 text-category-skin flex-shrink-0 mt-0.5" />
                  <span className="text-sm">{strategy}</span>
                </div>
              ))}
            </div>
          </div>

          {dandruffData.triggers.length > 0 && (
            <div>
              <h4 className="font-semibold mb-3 text-scoring-critical">Identified Triggers</h4>
              <div className="flex flex-wrap gap-2">
                {dandruffData.triggers.map((trigger, index) => (
                  <Badge key={index} variant="secondary" className="bg-scoring-critical/10 text-scoring-critical">
                    {trigger}
                  </Badge>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default DandruffAnalysisSection;