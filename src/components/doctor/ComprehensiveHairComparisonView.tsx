import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Progress } from '@/components/ui/progress';
import { 
  Activity, 
  TrendingUp, 
  TrendingDown, 
  Minus, 
  Target,
  FileText,
  Image as ImageIcon,
  ChevronRight,
  AlertTriangle,
  CheckCircle,
  Droplets,
  Zap
} from 'lucide-react';
import { motion } from 'framer-motion';

interface ComprehensiveHairComparisonViewProps {
  comparisonData: any;
  treatmentContext?: any;
}

const hairAreas = [
  { key: 'frontal', label: 'Frontal Scalp' },
  { key: 'crown', label: 'Crown' },
  { key: 'left_side', label: 'Left Side' },
  { key: 'right_side', label: 'Right Side' },
  { key: 'back', label: 'Back of Head' },
  { key: 'macro', label: 'Macro Close-up' }
];

export const ComprehensiveHairComparisonView: React.FC<ComprehensiveHairComparisonViewProps> = ({
  comparisonData,
  treatmentContext
}) => {
  const [selectedArea, setSelectedArea] = useState('frontal');
  const [activeTab, setActiveTab] = useState('overview');

  const visualData = comparisonData?.visual_comparison_data;
  const progressMetrics = comparisonData?.progress_metrics;
  const areaComparisons = progressMetrics?.area_comparisons || {};

  // Create image mappings for all 6 hair views
  const createHairImageMap = (images: string[]) => {
    if (!images || images.length < 6) return {};
    return {
      frontal: images[0],
      crown: images[1],
      left_side: images[2],
      right_side: images[3],
      back: images[4],
      macro: images[5]
    };
  };

  const baselineImages = visualData?.baseline_images ? createHairImageMap(visualData.baseline_images) : {};
  const followUpImages = visualData?.follow_up_images ? createHairImageMap(visualData.follow_up_images) : {};

  const getTrendIcon = (value: number) => {
    if (value > 5) return <TrendingUp className="h-4 w-4 text-green-600" />;
    if (value < -5) return <TrendingDown className="h-4 w-4 text-red-600" />;
    return <Minus className="h-4 w-4 text-gray-500" />;
  };

  const getDensityColor = (change: number) => {
    if (change > 0) return 'text-green-600 bg-green-50';
    if (change < 0) return 'text-red-600 bg-red-50';
    return 'text-gray-600 bg-gray-50';
  };

  const renderOverallProgress = () => (
    <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
      <Card>
        <CardContent className="pt-6 text-center">
          <div className="text-2xl font-bold text-gray-900 mb-1">
            {Math.abs(comparisonData?.improvement_score || 0).toFixed(1)}%
          </div>
          <p className="text-sm text-gray-600">Hair Health Change</p>
          <div className="flex justify-center mt-2">
            {getTrendIcon(comparisonData?.improvement_score || 0)}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="pt-6 text-center">
          <div className="text-2xl font-bold text-gray-900 mb-1">
            {progressMetrics?.density_change || 'N/A'}
          </div>
          <p className="text-sm text-gray-600">Average Density Change</p>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="pt-6 text-center">
          <div className="text-2xl font-bold text-gray-900 mb-1">
            {progressMetrics?.thickness_improvement || 'N/A'}%
          </div>
          <p className="text-sm text-gray-600">Thickness Improvement</p>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="pt-6 text-center">
          <div className="text-2xl font-bold text-gray-900 mb-1">
            {progressMetrics?.scalp_health_score || 'N/A'}
          </div>
          <p className="text-sm text-gray-600">Scalp Health Score</p>
        </CardContent>
      </Card>
    </div>
  );

  const renderAreaSelector = () => (
    <div className="mb-6">
      <Select value={selectedArea} onValueChange={setSelectedArea}>
        <SelectTrigger className="w-64">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {hairAreas.map((area) => (
            <SelectItem key={area.key} value={area.key}>
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4" />
                {area.label}
                {areaComparisons[area.key]?.density_change && (
                  <Badge 
                    variant="outline" 
                    className={`text-xs ${
                      areaComparisons[area.key].density_change > 0 
                        ? 'text-green-600' 
                        : 'text-red-600'
                    }`}
                  >
                    {areaComparisons[area.key].density_change > 0 ? '+' : ''}
                    {areaComparisons[area.key].density_change}
                  </Badge>
                )}
              </div>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );

  const renderAllAreasComparison = () => (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {hairAreas.map((area) => {
        const baselineImage = baselineImages[area.key];
        const followUpImage = followUpImages[area.key];
        const areaData = areaComparisons[area.key] || {};

        return (
          <motion.div
            key={area.key}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-4"
          >
            <h3 className="text-lg font-semibold flex items-center gap-2">
              <Activity className="h-5 w-5" />
              {area.label}
              {areaData.density_change && (
                <Badge 
                  variant="outline"
                  className={
                    areaData.density_change > 0 
                      ? 'text-green-600 border-green-200' 
                      : 'text-red-600 border-red-200'
                  }
                >
                  {areaData.density_change > 0 ? '+' : ''}
                  {areaData.density_change} follicles/cm²
                </Badge>
              )}
            </h3>

            <div className="grid grid-cols-2 gap-4">
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm text-gray-600">Baseline</CardTitle>
                </CardHeader>
                <CardContent className="pt-0">
                  {baselineImage ? (
                    <img 
                      src={baselineImage} 
                      alt={`Baseline ${area.label}`}
                      className="w-full h-40 object-cover rounded-lg border"
                    />
                  ) : (
                    <div className="w-full h-40 bg-gray-100 rounded-lg border flex items-center justify-center">
                      <ImageIcon className="h-8 w-8 text-gray-400" />
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm text-gray-600">Follow-up</CardTitle>
                </CardHeader>
                <CardContent className="pt-0">
                  {followUpImage ? (
                    <img 
                      src={followUpImage} 
                      alt={`Follow-up ${area.label}`}
                      className="w-full h-40 object-cover rounded-lg border"
                    />
                  ) : (
                    <div className="w-full h-40 bg-gray-100 rounded-lg border flex items-center justify-center">
                      <ImageIcon className="h-8 w-8 text-gray-400" />
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Hair-specific metrics */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="bg-blue-50 p-3 rounded-lg text-center">
                <div className="text-sm text-gray-600">Density</div>
                <div className="font-semibold text-blue-800">
                  {areaData.baseline_density || 'N/A'} → {areaData.follow_up_density || 'N/A'}
                </div>
                <div className="text-xs text-gray-500">follicles/cm²</div>
              </div>
              
              <div className="bg-green-50 p-3 rounded-lg text-center">
                <div className="text-sm text-gray-600">Thickness</div>
                <div className="font-semibold text-green-800">
                  {areaData.thickness_change || 'N/A'}%
                </div>
                <div className="text-xs text-gray-500">change</div>
              </div>

              <div className="bg-purple-50 p-3 rounded-lg text-center">
                <div className="text-sm text-gray-600">Health Score</div>
                <div className="font-semibold text-purple-800">
                  {areaData.region_health_score || 'N/A'}/100
                </div>
                <div className="text-xs text-gray-500">score</div>
              </div>
            </div>

            {/* Hair-specific findings */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {areaData.improvements && areaData.improvements.length > 0 && (
                <Card className="border-green-200 bg-green-50">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm text-green-800 flex items-center gap-1">
                      <CheckCircle className="h-4 w-4" />
                      Improvements
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="pt-0">
                    <ul className="space-y-1">
                      {areaData.improvements.slice(0, 3).map((improvement: string, idx: number) => (
                        <li key={idx} className="text-xs text-green-700 flex items-start gap-1">
                          <ChevronRight className="h-3 w-3 mt-0.5 flex-shrink-0" />
                          {improvement}
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              )}

              {areaData.concerns && areaData.concerns.length > 0 && (
                <Card className="border-orange-200 bg-orange-50">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm text-orange-800 flex items-center gap-1">
                      <AlertTriangle className="h-4 w-4" />
                      Concerns
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="pt-0">
                    <ul className="space-y-1">
                      {areaData.concerns.slice(0, 3).map((concern: string, idx: number) => (
                        <li key={idx} className="text-xs text-orange-700 flex items-start gap-1">
                          <ChevronRight className="h-3 w-3 mt-0.5 flex-shrink-0" />
                          {concern}
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              )}
            </div>
          </motion.div>
        );
      })}
    </div>
  );

  const renderHairHealthMetrics = () => (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
      <Card>
        <CardContent className="pt-4 text-center">
          <Droplets className="h-6 w-6 mx-auto text-blue-600 mb-2" />
          <div className="text-lg font-bold text-gray-900">
            {progressMetrics?.hydration_improvement || 'N/A'}%
          </div>
          <p className="text-sm text-gray-600">Hydration Change</p>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="pt-4 text-center">
          <Zap className="h-6 w-6 mx-auto text-yellow-600 mb-2" />
          <div className="text-lg font-bold text-gray-900">
            {progressMetrics?.growth_rate_change || 'N/A'}%
          </div>
          <p className="text-sm text-gray-600">Growth Rate</p>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="pt-4 text-center">
          <Target className="h-6 w-6 mx-auto text-green-600 mb-2" />
          <div className="text-lg font-bold text-gray-900">
            {progressMetrics?.follicle_health_score || 'N/A'}/100
          </div>
          <p className="text-sm text-gray-600">Follicle Health</p>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="pt-4 text-center">
          <AlertTriangle className="h-6 w-6 mx-auto text-red-600 mb-2" />
          <div className="text-lg font-bold text-gray-900">
            {progressMetrics?.miniaturization_count || 'N/A'}
          </div>
          <p className="text-sm text-gray-600">Miniaturized Hairs</p>
        </CardContent>
      </Card>
    </div>
  );

  const renderTreatmentAnalysis = () => (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Activity className="h-5 w-5" />
          Hair Treatment Efficacy Analysis
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {treatmentContext && (
          <div className="bg-blue-50 p-4 rounded-lg">
            <h4 className="font-semibold text-blue-800 mb-2">Active Hair Treatment Plan</h4>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-gray-600">Plan Name:</span>
                <span className="ml-2 font-medium">{treatmentContext.plan_name}</span>
              </div>
              <div>
                <span className="text-gray-600">Duration:</span>
                <span className="ml-2 font-medium">{treatmentContext.duration_weeks || 'N/A'} weeks</span>
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card>
            <CardContent className="pt-4 text-center">
              <div className="text-lg font-bold text-gray-900">
                {progressMetrics?.treatment_response || 'Not assessed'}
              </div>
              <p className="text-sm text-gray-600">Treatment Response</p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-4 text-center">
              <div className="text-lg font-bold text-gray-900">
                {progressMetrics?.growth_phase_improvement || 'N/A'}%
              </div>
              <p className="text-sm text-gray-600">Growth Phase</p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-4 text-center">
              <div className="text-lg font-bold text-gray-900">
                {progressMetrics?.quality_confidence_score || 'N/A'}%
              </div>
              <p className="text-sm text-gray-600">Analysis Confidence</p>
            </CardContent>
          </Card>
        </div>

        {progressMetrics?.recommendations && progressMetrics.recommendations.length > 0 && (
          <div>
            <h4 className="font-semibold text-gray-800 mb-3">Hair Care Recommendations</h4>
            <ul className="space-y-2">
              {progressMetrics.recommendations.map((recommendation: string, idx: number) => (
                <li key={idx} className="flex items-start gap-2 text-sm">
                  <Target className="h-4 w-4 text-blue-600 mt-0.5 flex-shrink-0" />
                  {recommendation}
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );

  return (
    <div className="space-y-6">
      <div className="border-b pb-4">
        <h2 className="text-2xl font-bold text-gray-900">Comprehensive Hair Analysis Comparison</h2>
        <p className="text-gray-600 mt-1">6-View Hair Analysis with Follicular Health Tracking</p>
      </div>

      {renderOverallProgress()}

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full h-auto grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="areas">All Views</TabsTrigger>
          <TabsTrigger value="metrics">Health Metrics</TabsTrigger>
          <TabsTrigger value="treatment">Treatment Analysis</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          {renderOverallProgress()}
          
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {hairAreas.map((area) => {
              const areaData = areaComparisons[area.key] || {};
              const densityChange = areaData.density_change || 0;
              
              return (
                <Card key={area.key} className="text-center">
                  <CardContent className="pt-4">
                    <div className="text-lg font-semibold mb-1">{area.label}</div>
                    <div className={`text-2xl font-bold ${densityChange > 0 ? 'text-green-600' : densityChange < 0 ? 'text-red-600' : 'text-gray-500'}`}>
                      {densityChange > 0 ? '+' : ''}{densityChange}
                    </div>
                    <p className="text-xs text-gray-500">follicles/cm²</p>
                    <Progress 
                      value={Math.min(100, Math.abs(densityChange) * 10)} 
                      className="mt-2" 
                    />
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </TabsContent>

        <TabsContent value="areas" className="space-y-6">
          {renderAllAreasComparison()}
        </TabsContent>

        <TabsContent value="metrics" className="space-y-6">
          {renderHairHealthMetrics()}
          {renderAreaSelector()}
          {/* Detailed metrics for selected area */}
        </TabsContent>

        <TabsContent value="treatment" className="space-y-6">
          {renderTreatmentAnalysis()}
        </TabsContent>
      </Tabs>
    </div>
  );
};