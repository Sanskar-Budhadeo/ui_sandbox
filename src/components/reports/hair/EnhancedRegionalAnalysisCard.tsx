import React from 'react';
import { SafeMarkdown } from '@/components/ui/SafeMarkdown';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { 
  Activity, 
  Users, 
  Gauge, 
  Droplets, 
  AlertCircle,
  CheckCircle,
  XCircle,
  Eye,
  Target,
  Zap,
  TrendingUp,
  Shield,
  Scissors,
  Bug,
  MapPin,
  Heart,
  Thermometer,
  FileText,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { DatabaseRegionAnalysis } from '@/types/database-hair-analysis';
import { getScoringTextColor, getScoringBgColor, getScoringLabel } from '@/components/ui/scoring-colors';

interface EnhancedRegionalAnalysisCardProps {
  title: string;
  analysis: DatabaseRegionAnalysis;
  imageUrl?: string;
}

export const EnhancedRegionalAnalysisCard = ({ 
  title, 
  analysis, 
  imageUrl 
}: EnhancedRegionalAnalysisCardProps) => {
  
  // Helper functions for scoring
  const getScoringColor = (score: number) => getScoringTextColor(score);
  const getScoringBadgeColor = (score: number) => getScoringBgColor(score);
  
  // Helper function to format zones
  const formatZones = (zones: string[]) => {
    return zones.length > 0 ? zones.join(', ') : 'None';
  };

  // Helper function for boolean indicators
  const getBooleanIcon = (value: boolean) => {
    return value ? <CheckCircle className="h-4 w-4 text-red-500" /> : <XCircle className="h-4 w-4 text-green-500" />;
  };

  const getBooleanText = (value: boolean, trueText: string, falseText: string) => {
    return value ? trueText : falseText;
  };

  // Reusable metric row component
  const MetricRow = ({ 
    icon, 
    label, 
    value, 
    unit, 
    score 
  }: { 
    icon: React.ReactNode;
    label: string;
    value: string | number;
    unit?: string;
    score?: number;
  }) => (
    <div className="flex items-center justify-between py-1">
      <div className="flex items-center gap-2">
        {icon}
        <span className="text-sm text-muted-foreground">{label}</span>
      </div>
      <div className="flex items-center gap-2">
        <span className="text-sm font-medium">{value}{unit}</span>
        {score !== undefined && (
          <Badge 
            variant="outline" 
            className={`
              ${score >= 85 ? 'bg-green-100 border-green-300 text-green-800' : 
                score >= 70 ? 'bg-amber-100 border-amber-300 text-amber-800' : 
                'bg-red-100 border-red-300 text-red-800'}
            `}
          >
            {getScoringLabel(score)}
          </Badge>
        )}
      </div>
    </div>
  );

  // Health indicator component
  const HealthIndicator = ({ present }: { present: boolean }) => (
    <Badge variant={present ? "destructive" : "secondary"} className="text-xs">
      {present ? "Present" : "Absent"}
    </Badge>
  );

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <span>{title}</span>
          <div className="flex items-center gap-2">
            <span className={`text-2xl font-bold ${getScoringColor(analysis.region_health_score)}`}>
              {analysis.region_health_score}
            </span>
            <Badge className={`
              ${analysis.region_health_score >= 85 ? 'bg-green-100 text-green-800 border-green-200' : 
                analysis.region_health_score >= 70 ? 'bg-amber-100 text-amber-800 border-amber-200' : 
                analysis.region_health_score >= 50 ? 'bg-orange-100 text-orange-800 border-orange-200' :
                analysis.region_health_score >= 30 ? 'bg-red-100 text-red-800 border-red-200' :
                'bg-red-200 text-red-900 border-red-300'}
            `}>
              {getScoringLabel(analysis.region_health_score)}
            </Badge>
          </div>
        </CardTitle>
        <Progress 
          value={analysis.region_health_score} 
          className="h-2"
        />
      </CardHeader>

      <CardContent className="space-y-6">
        {/* Image Display */}
        {imageUrl && (
          <div className="relative">
            <img 
              src={imageUrl} 
              alt={`${title} analysis`}
              className="w-full max-h-32 object-contain rounded-lg border bg-muted"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
                e.currentTarget.nextElementSibling?.classList.remove('hidden');
              }}
            />
            <div className="hidden w-full h-32 bg-muted rounded-lg border flex items-center justify-center">
              <div className="text-center">
                <Eye className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
                <p className="text-sm text-muted-foreground">Image not available</p>
              </div>
            </div>
            <Badge className="absolute top-2 right-2 bg-background/80 backdrop-blur-sm">
              Clinical Image
            </Badge>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Hair Density */}
          <div className="space-y-3">
            <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <Users className="h-4 w-4" />
              Hair Density
            </h4>
            <div className="space-y-2">
              <MetricRow 
                icon={<Activity className="h-4 w-4" />}
                label="Follicles per cm²"
                value={analysis.hair_density?.follicles_per_cm2 ?? analysis.density ?? 100}
                score={analysis.hair_density?.density_score ?? Math.min(100, (analysis.density ?? 100))}
              />
              <MetricRow 
                icon={<Gauge className="h-4 w-4" />}
                label="Density Status"
                value={analysis.hair_density?.density_status ?? 'Normal'}
                score={analysis.hair_density?.density_score ?? 75}
              />
            </div>
          </div>

          {/* Hair Thickness */}
          <div className="space-y-3">
            <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <Target className="h-4 w-4" />
              Hair Thickness
            </h4>
            <div className="space-y-2">
              <MetricRow 
                icon={<Gauge className="h-4 w-4" />}
                label="Average Thickness"
                value={analysis.hair_thickness?.average_thickness_microns ?? 70}
                unit="μm"
                score={Math.min(100, (analysis.hair_thickness?.average_thickness_microns ?? 70))}
              />
              <MetricRow 
                icon={<Activity className="h-4 w-4" />}
                label="Uniformity"
                value={analysis.hair_thickness?.thickness_uniformity ?? 'Even'}
                score={analysis.hair_thickness?.thickness_uniformity === 'even' ? 85 : 60}
              />
            </div>
          </div>

          {/* Follicular Health */}
          <div className="space-y-3">
            <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <Eye className="h-4 w-4" />
              Follicular Health
            </h4>
            <div className="space-y-2">
              <MetricRow 
                icon={<Users className="h-4 w-4" />}
                label="Visible Follicles/cm²"
                value={analysis.follicular_health?.visible_follicles_per_cm2 || 0}
                score={Math.min(analysis.follicular_health?.visible_follicles_per_cm2 || 0, 100)}
              />
              <MetricRow 
                icon={<TrendingUp className="h-4 w-4" />}
                label="Miniaturized Hairs"
                value={analysis.follicular_health?.miniaturized_hairs_count || 0}
                score={Math.max(0, 100 - (analysis.follicular_health?.miniaturized_hairs_count || 0) * 5)}
              />
              <MetricRow 
                icon={<AlertCircle className="h-4 w-4" />}
                label="Blocked Follicles"
                value={analysis.follicular_health?.blocked_follicles || 0}
                score={Math.max(0, 100 - (analysis.follicular_health?.blocked_follicles || 0) * 10)}
              />
              <MetricRow 
                icon={<XCircle className="h-4 w-4" />}
                label="Empty Follicles"
                value={analysis.follicular_health?.empty_follicle_count || 0}
                score={Math.max(0, 100 - (analysis.follicular_health?.empty_follicle_count || 0) * 10)}
              />
               <div className="flex items-center justify-between">
                 <span className="text-sm text-muted-foreground">Inflammation Detected</span>
                 <HealthIndicator present={analysis.follicular_health?.follicle_inflammation_detected || false} />
               </div>
               <div className="flex items-center justify-between">
                 <span className="text-sm text-muted-foreground">Dormant Follicles Visible</span>
                 <HealthIndicator present={analysis.follicular_health?.dormant_follicles_visible || false} />
               </div>
            </div>
          </div>

          {/* Hair Shedding */}
          <div className="space-y-3">
            <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <Scissors className="h-4 w-4" />
              Hair Shedding
            </h4>
            <div className="space-y-2">
              <MetricRow 
                icon={<TrendingUp className="h-4 w-4" />}
                label="Visible Shedding Hairs"
                value={analysis.hair_shedding?.visible_shedding_hairs ?? 0}
                score={Math.max(0, 100 - (analysis.hair_shedding?.visible_shedding_hairs ?? 0) * 3)}
              />
              <MetricRow 
                icon={<AlertCircle className="h-4 w-4" />}
                label="Alopecia Signs"
                value={analysis.hair_shedding?.early_signs_of_alopecia ?? 'Unknown'}
                score={analysis.hair_shedding?.early_signs_of_alopecia === 'none' ? 100 : analysis.hair_shedding?.early_signs_of_alopecia === 'mild' ? 70 : 40}
              />
            </div>
          </div>

          {/* Growth Cycle */}
          <div className="space-y-3">
            <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <Zap className="h-4 w-4" />
              Growth Cycle
            </h4>
            <div className="space-y-2">
              <MetricRow 
                icon={<Activity className="h-4 w-4" />}
                label="Anagen:Telogen Ratio"
                value={analysis.growth_cycle?.anagen_to_telogen_ratio?.toFixed(2) ?? '0.00'}
                score={Math.min(100, (analysis.growth_cycle?.anagen_to_telogen_ratio ?? 0) * 100)}
              />
              <MetricRow 
                icon={<Gauge className="h-4 w-4" />}
                label="Phase Distribution"
                value={analysis.growth_cycle?.growth_phase_distribution ?? 'Unknown'}
                score={analysis.growth_cycle?.growth_phase_distribution === 'normal' ? 85 : 60}
              />
            </div>
          </div>

          {/* Oil & Sebum */}
          <div className="space-y-3">
            <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <Droplets className="h-4 w-4" />
              Oil & Sebum
            </h4>
            <div className="space-y-2">
              <MetricRow 
                icon={<Droplets className="h-4 w-4" />}
                label="Sebum Level Score"
                value={analysis.oil_sebum?.sebum_level_score ?? 50}
                score={analysis.oil_sebum?.sebum_level_score ?? 50}
              />
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Shine Detected</span>
                <HealthIndicator present={analysis.oil_sebum?.shine_detected ?? false} />
              </div>
            </div>
          </div>

          {/* Scalp Health */}
          <div className="space-y-3">
            <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <Shield className="h-4 w-4" />
              Scalp Health
            </h4>
            <div className="space-y-2">
              <MetricRow 
                icon={<Droplets className="h-4 w-4" />}
                label="Hydration Score"
                value={analysis.scalp_health?.hydration_score ?? 50}
                score={analysis.scalp_health?.hydration_score ?? 50}
              />
              <MetricRow 
                icon={<Heart className="h-4 w-4" />}
                label="Scalp Condition"
                value={analysis.scalp_health?.scalp_condition ?? 'Normal'}
                score={analysis.scalp_health?.scalp_condition === 'healthy' ? 90 : 60}
              />
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Dandruff Present</span>
                <HealthIndicator present={analysis.scalp_health?.dandruff_flakes_present ?? false} />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Redness/Scaling</span>
                <HealthIndicator present={analysis.scalp_health?.redness_or_scaling ?? false} />
              </div>
            </div>
          </div>

          {/* Scalp Sensitivity */}
          <div className="space-y-3">
            <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <Thermometer className="h-4 w-4" />
              Scalp Sensitivity
            </h4>
            <div className="space-y-2">
              <MetricRow 
                icon={<Gauge className="h-4 w-4" />}
                label="Sensitivity Score"
                value={analysis.scalp_sensitivity?.scalp_sensitivity_score ?? 25}
                score={Math.max(0, 100 - (analysis.scalp_sensitivity?.scalp_sensitivity_score ?? 25))}
              />
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Painful Zones</span>
                <span className="text-sm font-medium">{formatZones(analysis.scalp_sensitivity?.painful_zones_on_touch ?? [])}</span>
              </div>
            </div>
          </div>

          {/* Vascularity */}
          <div className="space-y-3">
            <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <Heart className="h-4 w-4" />
              Vascularity
            </h4>
            <div className="space-y-2">
              <MetricRow 
                icon={<Eye className="h-4 w-4" />}
                label="Capillary Visibility"
                value={analysis.vascularity?.capillary_visibility ?? 'Normal'}
                score={analysis.vascularity?.capillary_visibility === 'normal' ? 85 : 60}
              />
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Vascular Issues</span>
                <HealthIndicator present={analysis.vascularity?.vascular_issues_suspected ?? false} />
              </div>
            </div>
          </div>

          {/* Hair Breakage */}
          <div className="space-y-3">
            <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <Scissors className="h-4 w-4" />
              Hair Breakage
            </h4>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Breakage Signs</span>
                <HealthIndicator present={analysis.hair_breakage?.hair_breakage_signs ?? false} />
              </div>
              <MetricRow 
                icon={<TrendingUp className="h-4 w-4" />}
                label="Split Ends Ratio"
                value={`${((analysis.hair_breakage?.split_ends_ratio ?? 0.1) * 100).toFixed(1)}%`}
                score={Math.max(0, 100 - (analysis.hair_breakage?.split_ends_ratio ?? 0.1) * 200)}
              />
            </div>
          </div>

          {/* Infection Signs */}
          <div className="space-y-3">
            <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <Bug className="h-4 w-4" />
              Infection Signs
            </h4>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Fungal Pattern</span>
                <HealthIndicator present={analysis.infection_signs?.fungal_pattern_detected ?? false} />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Scalp Infection</span>
                <HealthIndicator present={analysis.infection_signs?.scalp_infection_signs ?? false} />
              </div>
              <MetricRow 
                icon={<AlertCircle className="h-4 w-4" />}
                label="Seborrheic Dermatitis"
                value={analysis.infection_signs?.seborrheic_dermatitis_risk ?? 'Low'}
                score={analysis.infection_signs?.seborrheic_dermatitis_risk === 'none' ? 100 : 50}
              />
            </div>
          </div>
        </div>

        {/* Zone Mapping */}
        <div className="mt-6 space-y-4">
          <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
            <MapPin className="h-4 w-4" />
            Zone Mapping
          </h4>
          
          {(analysis.zone_map?.thinning_zones?.length ?? 0) > 0 && (
            <div className="p-3 bg-orange-50 rounded-lg border border-orange-200">
              <div className="flex items-center gap-2 mb-2">
                <TrendingUp className="h-4 w-4 text-orange-600" />
                <span className="text-sm font-medium text-orange-800">Thinning Zones</span>
              </div>
              <div className="flex flex-wrap gap-1">
                {(analysis.zone_map?.thinning_zones ?? []).map((zone, index) => (
                  <Badge key={index} variant="outline" className="text-orange-700 border-orange-300">
                    {zone}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          {(analysis.zone_map?.blocked_follicles_zones?.length ?? 0) > 0 && (
            <div className="p-3 bg-red-50 rounded-lg border border-red-200">
              <div className="flex items-center gap-2 mb-2">
                <AlertCircle className="h-4 w-4 text-red-600" />
                <span className="text-sm font-medium text-red-800">Blocked Follicles Zones</span>
              </div>
              <div className="flex flex-wrap gap-1">
                {(analysis.zone_map?.blocked_follicles_zones ?? []).map((zone, index) => (
                  <Badge key={index} variant="outline" className="text-red-700 border-red-300">
                    {zone}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          {(analysis.zone_map?.dandruff_zones?.length ?? 0) > 0 && (
            <div className="p-3 bg-yellow-50 rounded-lg border border-yellow-200">
              <div className="flex items-center gap-2 mb-2">
                <Droplets className="h-4 w-4 text-yellow-600" />
                <span className="text-sm font-medium text-yellow-800">Dandruff Zones</span>
              </div>
              <div className="flex flex-wrap gap-1">
                {(analysis.zone_map?.dandruff_zones ?? []).map((zone, index) => (
                  <Badge key={index} variant="outline" className="text-yellow-700 border-yellow-300">
                    {zone}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          {(analysis.zone_map?.painful_zones_on_touch?.length ?? 0) > 0 && (
            <div className="p-3 bg-purple-50 rounded-lg border border-purple-200">
              <div className="flex items-center gap-2 mb-2">
                <Thermometer className="h-4 w-4 text-purple-600" />
                <span className="text-sm font-medium text-purple-800">Painful Zones</span>
              </div>
              <div className="flex flex-wrap gap-1">
                {(analysis.zone_map?.painful_zones_on_touch ?? []).map((zone, index) => (
                  <Badge key={index} variant="outline" className="text-purple-700 border-purple-300">
                    {zone}
                  </Badge>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Specific Region Features */}
        {analysis.hairline && (
          <div className="mt-6 p-4 bg-blue-50 rounded-lg border border-blue-200">
            <h4 className="text-sm font-semibold text-blue-800 mb-2 flex items-center gap-2">
              <Target className="h-4 w-4" />
              Hairline Analysis
            </h4>
            <div className="space-y-2">
               <MetricRow 
                icon={<Eye className="h-4 w-4" />}
                label="Hairline Shape"
                value={analysis.hairline.hairline_shape ?? 'Normal'}
                score={analysis.hairline.hairline_shape === 'mature' ? 80 : 90}
              />
              <MetricRow 
                icon={<TrendingUp className="h-4 w-4" />}
                label="Recession Score"
                value={analysis.hairline.recession_score ?? 0}
                score={Math.max(0, 100 - (analysis.hairline.recession_score ?? 0) * 10)}
              />
            </div>
          </div>
        )}

        {analysis.crown_thinning && (
          <div className="mt-6 p-4 bg-purple-50 rounded-lg border border-purple-200">
            <h4 className="text-sm font-semibold text-purple-800 mb-2 flex items-center gap-2">
              <Target className="h-4 w-4" />
              Crown Analysis
            </h4>
            <div className="space-y-2">
               <MetricRow 
                icon={<TrendingUp className="h-4 w-4" />}
                label="Thinning Level"
                value={analysis.crown_thinning.thinning_level ?? 'None'}
                score={analysis.crown_thinning.thinning_level === 'mild' ? 70 : analysis.crown_thinning.thinning_level === 'moderate' ? 50 : 30}
              />
              <MetricRow 
                icon={<Eye className="h-4 w-4" />}
                label="Whorl Pattern"
                value={analysis.crown_thinning.whorl_pattern ?? 'Normal'}
                score={85}
              />
            </div>
          </div>
        )}

        {/* Summary */}
        <div className="mt-6 p-4 bg-blue-50 rounded-lg border border-blue-200">
          <h4 className="text-sm font-semibold text-blue-800 mb-2">Clinical Summary</h4>
          <SafeMarkdown 
            content={analysis.summary}
            className="text-sm text-blue-700 prose prose-sm max-w-none"
          />
        </div>

        {/* Regional Recommendations */}
        {analysis.recommended_actions && analysis.recommended_actions.length > 0 && (
          <div className="mt-4 p-4 bg-green-50 rounded-lg border border-green-200">
            <h4 className="text-sm font-semibold text-green-800 mb-2">Recommended Actions</h4>
            <ul className="text-sm text-green-700 space-y-1">
              {analysis.recommended_actions.map((recommendation, index) => (
                <li key={index} className="flex items-start gap-2">
                  <CheckCircle className="h-3 w-3 mt-0.5 flex-shrink-0" />
                  {recommendation}
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
};