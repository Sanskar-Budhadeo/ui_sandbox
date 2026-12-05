import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Activity, Droplet, Brush, Binary, Heart, Shield } from "lucide-react";
import { HairAnalysis } from "@/types/hair-analysis";
import { RegionalDensityAnalysis } from "@/components/reports/sections/RegionalDensityAnalysis";
import { HairGrowthLineChart } from "@/components/reports/charts/HairGrowthLineChart";
import { ChemicalCompositionChart } from "@/components/reports/charts/ChemicalCompositionChart";
import { GrowthPhaseChart } from "@/components/reports/charts/GrowthPhaseChart";
import { EnvironmentalImpactSection } from "@/components/reports/charts/EnvironmentalImpactSection";
import { SurfaceAnalysisSection } from "@/components/reports/charts/SurfaceAnalysisSection";
import { getScoringTextColor } from "@/components/ui/scoring-colors";
import { MobileCard } from "@/components/ui/mobile-card";
import { useMobileDetection } from "@/hooks/useMobileDetection";
import { ConsumerHairReport } from "@/components/reports/consumer/ConsumerHairReport";

interface HairAnalysisSectionProps {
  analysis: HairAnalysis;
}

export const HairAnalysisSection = ({ analysis }: HairAnalysisSectionProps) => {
  const { isMobile } = useMobileDetection();

  // For mobile, use the streamlined consumer report
  if (isMobile) {
    return <ConsumerHairReport analysis={analysis} />;
  }

  const healthStatus = analysis.health_status || 'Unknown';
  const healthStatusColor = {
    Excellent: "text-scoring-excellent",
    Good: "text-scoring-good",
    Fair: "text-scoring-average",
    Poor: "text-scoring-poor",
    "Needs Improvement": "text-scoring-poor",
  }[healthStatus] || "text-muted-foreground";

  const hairDiameter = analysis.hair_diameter || { average: 0, variation: 0 };
  const surfaceAnalysis = analysis.surface_analysis || { cuticle_health: 'Normal', texture: 'Normal', shine: 'Normal' };
  const recommendedTreatments = Array.isArray(analysis.recommended_treatments) ? analysis.recommended_treatments : [];
  const careTips = Array.isArray(analysis.care_tips) ? analysis.care_tips : [];

  const formatNumber = (value: number | undefined | null): string => {
    if (value === undefined || value === null) return '0';
    return value.toString();
  };

  const parsePercentage = (value: number | string | undefined | null): number => {
    if (value === undefined || value === null) return 0;
    if (typeof value === 'number') {
      return value <= 10 ? value * 10 : value;
    }
    if (typeof value === 'string' && value.endsWith('%')) {
      return parseInt(value, 10) || 0;
    }
    const parsed = parseInt(value, 10) || 0;
    return parsed <= 10 ? parsed * 10 : parsed;
  };

  const breakageRate = parsePercentage(analysis.breakage_rate);
  const surfaceQuality = parsePercentage(analysis.surface_quality);
  const overallHealthScore = parsePercentage(analysis.overall_health_score);
  const hydrationScore = parsePercentage(analysis.hydration_score);
  const salonProcedures = Array.isArray(analysis.salon_procedures) ? analysis.salon_procedures : [];

  // Desktop uses Card
  const CardWrapper = Card;

  return (
    <div className="space-y-6">
      {/* Overview Card */}
      <CardWrapper>
        {!isMobile && (
          <CardHeader>
            <CardTitle className="text-xl flex items-center gap-2">
              <Heart className="w-5 h-5 text-category-hair" />
              Hair Health Overview
            </CardTitle>
          </CardHeader>
        )}
        <CardContent className={isMobile ? "p-0" : ""}>
          {isMobile && (
            <div className="flex items-center gap-2 mb-4">
              <Heart className="w-5 h-5 text-category-hair" />
              <h3 className="text-lg font-semibold text-foreground">Hair Health Overview</h3>
            </div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-medium text-muted-foreground mb-1">Overall Health Score</h3>
                <div className="flex items-center gap-2">
                  <Progress value={overallHealthScore} className="w-full" />
                  <span className="text-sm font-medium text-foreground">{overallHealthScore}%</span>
                </div>
              </div>
              
              <div>
                <h3 className="text-sm font-medium text-muted-foreground mb-1">Health Status</h3>
                <span className={`text-lg font-semibold ${healthStatusColor}`}>
                  {healthStatus}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="p-4 bg-muted rounded-lg">
                <h4 className="text-sm font-medium text-muted-foreground mb-2">Hair Type</h4>
                <p className="text-lg font-semibold text-foreground">{analysis.hair_type || 'Unknown'}</p>
              </div>
              <div className="p-4 bg-muted rounded-lg">
                <h4 className="text-sm font-medium text-muted-foreground mb-2">Curl Pattern</h4>
                <p className="text-lg font-semibold text-foreground">{analysis.curl_pattern || 'Unknown'}</p>
              </div>
            </div>
          </div>
        </CardContent>
      </CardWrapper>

      {/* Detailed Analysis Card */}
      <CardWrapper>
        {!isMobile && (
          <CardHeader>
            <CardTitle className="text-xl flex items-center gap-2">
              <Activity className="w-5 h-5 text-primary" />
              Detailed Analysis
            </CardTitle>
          </CardHeader>
        )}
        <CardContent className={isMobile ? "p-0" : ""}>
          {isMobile && (
            <div className="flex items-center gap-2 mb-4">
              <Activity className="w-5 h-5 text-primary" />
              <h3 className="text-lg font-semibold text-foreground">Detailed Analysis</h3>
            </div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-medium text-muted-foreground mb-2">Porosity</h3>
                <div className="flex items-center gap-2">
                  <Droplet className="w-4 h-4 text-primary" />
                  <span className="font-medium text-foreground">{analysis.porosity || 'Medium'}</span>
                </div>
              </div>
              <div>
                <h3 className="text-sm font-medium text-muted-foreground mb-2">Density</h3>
                <div className="flex items-center gap-2">
                  <Binary className="w-4 h-4 text-category-medicine" />
                  <span className="font-medium text-foreground">{analysis.density || 'Medium'}</span>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-medium text-muted-foreground mb-2">Elasticity</h3>
                <span className="font-medium text-foreground">{analysis.elasticity || 'Medium'}</span>
              </div>
              <div>
                <h3 className="text-sm font-medium text-muted-foreground mb-2">Scalp Condition</h3>
                <span className="font-medium text-foreground">{analysis.scalp_condition || 'Normal'}</span>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-medium text-muted-foreground mb-2">Damage Level</h3>
                <span className="font-medium text-foreground">{analysis.damage_level || 'Minimal'}</span>
              </div>
              {hydrationScore > 0 && (
                <div>
                  <h3 className="text-sm font-medium text-muted-foreground mb-2">Hydration</h3>
                  <div className="flex items-center gap-2">
                    <Progress value={hydrationScore} className="w-20" />
                    <span className="text-sm font-medium text-foreground">{hydrationScore}%</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </CardWrapper>

      {/* Technical Measurements Card */}
      <CardWrapper>
        {!isMobile && (
          <CardHeader>
            <CardTitle className="text-xl flex items-center gap-2">
              <Brush className="w-5 h-5 text-category-medicine" />
              Technical Measurements
            </CardTitle>
          </CardHeader>
        )}
        <CardContent className={isMobile ? "p-0" : ""}>
          {isMobile && (
            <div className="flex items-center gap-2 mb-4">
              <Brush className="w-5 h-5 text-category-medicine" />
              <h3 className="text-lg font-semibold text-foreground">Technical Measurements</h3>
            </div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-medium text-muted-foreground mb-2">Breakage Rate</h3>
                <Progress value={breakageRate} className="w-full" />
                <span className="text-sm text-muted-foreground mt-1 block">
                  {breakageRate}% breakage observed
                </span>
              </div>
              
              <div>
                <h3 className="text-sm font-medium text-muted-foreground mb-2">Strand Thickness</h3>
                <span className="font-medium text-foreground">{analysis.strand_thickness || 'Medium'}</span>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-medium text-muted-foreground mb-2">Growth Rate</h3>
                <div className="flex items-center gap-2">
                  <span className="font-medium text-foreground">{formatNumber(analysis.growth_rate)} cm/month</span>
                  <Badge variant="outline" className="text-xs border-border">
                    {analysis.growth_rate && analysis.growth_rate > 1.2 ? 'Above Average' : 
                     analysis.growth_rate && analysis.growth_rate > 0.8 ? 'Normal' : 'Below Average'}
                  </Badge>
                </div>
              </div>
              
              <div>
                <h3 className="text-sm font-medium text-muted-foreground mb-2">Surface Quality</h3>
                <Progress value={surfaceQuality} className="w-full" />
                <span className="text-sm text-muted-foreground mt-1 block">
                  {surfaceQuality}% smoothness
                </span>
              </div>
            </div>
          </div>
        </CardContent>
      </CardWrapper>

      {/* Recommendations Card */}
      <CardWrapper>
        {!isMobile && (
          <CardHeader>
            <CardTitle className="text-xl">Recommended Treatments</CardTitle>
          </CardHeader>
        )}
        <CardContent className={isMobile ? "p-0" : ""}>
          {isMobile && (
            <h3 className="text-lg font-semibold text-foreground mb-4">Recommended Treatments</h3>
          )}
          {recommendedTreatments.length > 0 ? (
            <div className="space-y-4">
              {recommendedTreatments.map((treatment, index) => (
                <div key={index} className="p-3 bg-muted rounded-lg">
                  <p className="text-sm text-foreground">{treatment}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-muted-foreground">No specific treatments recommended.</p>
          )}
        </CardContent>
      </CardWrapper>

      {/* Salon Procedures Card */}
      {salonProcedures.length > 0 && (
        <CardWrapper>
          {!isMobile && (
            <CardHeader>
              <CardTitle className="text-xl">Recommended Salon Procedures</CardTitle>
            </CardHeader>
          )}
          <CardContent className={isMobile ? "p-0" : ""}>
            {isMobile && (
              <h3 className="text-lg font-semibold text-foreground mb-4">Recommended Salon Procedures</h3>
            )}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {salonProcedures.map((procedure, index) => (
                <div key={index} className="p-4 border border-border rounded-lg">
                  <p className="font-medium text-foreground">{procedure}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </CardWrapper>
      )}

      {/* Growth Phase Distribution */}
      {analysis.growth_phase_distribution && (
        <GrowthPhaseChart 
          data={{
            anagen: typeof analysis.growth_phase_distribution.anagen === 'string' 
              ? parseFloat(analysis.growth_phase_distribution.anagen) 
              : analysis.growth_phase_distribution.anagen,
            catagen: typeof analysis.growth_phase_distribution.catagen === 'string' 
              ? parseFloat(analysis.growth_phase_distribution.catagen) 
              : analysis.growth_phase_distribution.catagen,
            telogen: typeof analysis.growth_phase_distribution.telogen === 'string' 
              ? parseFloat(analysis.growth_phase_distribution.telogen) 
              : analysis.growth_phase_distribution.telogen
          }}
        />
      )}

      {/* Chemical Composition */}
      {analysis.chemical_composition && Array.isArray(analysis.chemical_composition) && (
        <ChemicalCompositionChart 
          data={{
            protein: analysis.chemical_composition.find(c => c.component?.toLowerCase().includes('protein'))?.percentage || 65,
            moisture: analysis.chemical_composition.find(c => c.component?.toLowerCase().includes('moisture'))?.percentage || 15,
            lipids: analysis.chemical_composition.find(c => c.component?.toLowerCase().includes('lipid'))?.percentage || 12,
            minerals: analysis.chemical_composition.find(c => c.component?.toLowerCase().includes('mineral'))?.percentage || 8
          }}
        />
      )}

      {/* Surface Analysis Breakdown */}
      {analysis.surface_analysis && (
        <SurfaceAnalysisSection data={analysis.surface_analysis} />
      )}

      {/* Hair Diameter Details */}
      {analysis.hair_diameter && (
        <CardWrapper>
          {!isMobile && (
            <CardHeader>
              <CardTitle className="text-xl flex items-center gap-2">
                <Binary className="w-5 h-5 text-category-medicine" />
                Hair Diameter Analysis
              </CardTitle>
            </CardHeader>
          )}
          <CardContent className={isMobile ? "p-0" : ""}>
            {isMobile && (
              <div className="flex items-center gap-2 mb-4">
                <Binary className="w-5 h-5 text-category-medicine" />
                <h3 className="text-lg font-semibold text-foreground">Hair Diameter Analysis</h3>
              </div>
            )}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <div>
                  <h3 className="text-sm font-medium text-muted-foreground mb-2">Average Diameter</h3>
                  <span className="text-lg font-semibold text-foreground">{analysis.hair_diameter.average || 'N/A'} μm</span>
                </div>
                <div>
                  <h3 className="text-sm font-medium text-muted-foreground mb-2">Diameter Variation</h3>
                  <div className="flex items-center gap-2">
                    <Progress value={analysis.hair_diameter.variation || 0} className="w-20" />
                    <span className="text-sm text-foreground">{analysis.hair_diameter.variation || 0}%</span>
                  </div>
                </div>
              </div>
              <div className="p-4 bg-muted rounded-lg">
                <h4 className="font-medium mb-2 text-foreground">Diameter Classification</h4>
                <p className="text-sm text-muted-foreground">
                  {(analysis.hair_diameter.average || 0) < 50 ? 'Fine hair - requires gentle handling' :
                   (analysis.hair_diameter.average || 0) < 80 ? 'Medium hair - versatile styling options' :
                   'Coarse hair - strong but may need extra moisture'}
                </p>
              </div>
            </div>
          </CardContent>
        </CardWrapper>
      )}

      {/* Protection Level Enhancement */}
      {analysis.protection_level && (
        <CardWrapper>
          {!isMobile && (
            <CardHeader>
              <CardTitle className="text-xl flex items-center gap-2">
                <Shield className="w-5 h-5 text-primary" />
                Protection Status
              </CardTitle>
            </CardHeader>
          )}
          <CardContent className={isMobile ? "p-0" : ""}>
            {isMobile && (
              <div className="flex items-center gap-2 mb-4">
                <Shield className="w-5 h-5 text-primary" />
                <h3 className="text-lg font-semibold text-foreground">Protection Status</h3>
              </div>
            )}
            <div className="flex items-center justify-between p-4 bg-muted rounded-lg">
              <div>
                <h3 className="font-medium text-foreground">Current Protection Level</h3>
                <p className="text-sm text-muted-foreground">Environmental and chemical protection assessment</p>
              </div>
              <Badge 
                className={`text-lg px-4 py-2 ${
                  String(analysis.protection_level).toLowerCase() === 'high' ? 'text-scoring-excellent bg-scoring-excellent/10' :
                  String(analysis.protection_level).toLowerCase() === 'medium' ? 'text-scoring-good bg-scoring-good/10' :
                  'text-scoring-poor bg-scoring-poor/10'
                }`}
              >
                {analysis.protection_level}
              </Badge>
            </div>
          </CardContent>
        </CardWrapper>
      )}

      {/* Environmental Impact Assessment */}
      {analysis.environmental_impact_assessment && Array.isArray(analysis.environmental_impact_assessment) && (
        <EnvironmentalImpactSection 
          data={{
            uv_exposure: analysis.environmental_impact_assessment.find(e => e.factor?.toLowerCase().includes('uv'))?.impact || 65,
            pollution_level: analysis.environmental_impact_assessment.find(e => e.factor?.toLowerCase().includes('pollution'))?.impact || 45,
            humidity_impact: analysis.environmental_impact_assessment.find(e => e.factor?.toLowerCase().includes('humidity'))?.impact || 30,
            wind_damage: analysis.environmental_impact_assessment.find(e => e.factor?.toLowerCase().includes('wind'))?.impact || 25
          }}
        />
      )}

      {/* Regional Density Analysis */}
      {analysis.regional_density && (
        <RegionalDensityAnalysis analysis={analysis} />
      )}

      {/* Care Tips Card */}
      <CardWrapper>
        {!isMobile && (
          <CardHeader>
            <CardTitle className="text-xl">Care Tips</CardTitle>
          </CardHeader>
        )}
        <CardContent className={isMobile ? "p-0" : ""}>
          {isMobile && (
            <h3 className="text-lg font-semibold text-foreground mb-4">Care Tips</h3>
          )}
          {careTips.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {careTips.map((tip, index) => (
                <div key={index} className="p-3 bg-category-skin-light rounded-lg">
                  <p className="text-sm text-category-skin">{tip}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-muted-foreground">No specific care tips available.</p>
          )}
        </CardContent>
      </CardWrapper>
    </div>
  );
};
