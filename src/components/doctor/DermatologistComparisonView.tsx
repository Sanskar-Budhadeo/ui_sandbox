import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Progress } from '@/components/ui/progress';
import { 
  TrendingUp, 
  TrendingDown, 
  Minus, 
  Eye, 
  AlertCircle, 
  CheckCircle, 
  Activity,
  Target,
  FileText,
  ChevronRight,
  RefreshCw
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { AreaMetricsTable } from './AreaMetricsTable';
import { TreatmentEffectivenessCard } from './TreatmentEffectivenessCard';

interface DermatologistComparisonViewProps {
  comparisonData: any;
  patientName?: string;
}

interface AreaComparison {
  baseline_findings: any;
  follow_up_findings: any;
  severity_change: number;
  improvement_percentage: number;
  key_improvements: string[];
  concerns: string[];
  treatment_response: string;
  baseline_image: string;
  follow_up_image: string;
}

const areaLabels = {
  forehead: 'Forehead',
  right_cheek: 'Right Cheek', 
  left_cheek: 'Left Cheek',
  nose: 'Nose',
  chin: 'Chin'
};

export const DermatologistComparisonView: React.FC<DermatologistComparisonViewProps> = ({
  comparisonData,
  patientName = "Patient"
}) => {
  const [selectedArea, setSelectedArea] = useState<string>('forehead');
  const [activeTab, setActiveTab] = useState('overview');
  const [isRegenerating, setIsRegenerating] = useState(false);
  const { toast } = useToast();

  // Debug logging for comparison data structure
  console.log('DermatologistComparisonView received comparisonData:', comparisonData);
  console.log('Progress metrics:', comparisonData?.progress_metrics);
  console.log('Area comparisons:', comparisonData?.progress_metrics?.area_comparisons);

  // Extract new structured data
  const perAreaMetrics = comparisonData?.detailed_metrics?.per_area || {};
  const overallMetrics = comparisonData?.detailed_metrics?.overall || {};
  const treatmentEffectiveness = comparisonData?.treatment_effectiveness || {};
  const improvementScore = comparisonData?.improvement_score || 0;
  const visualData = comparisonData?.visual_comparison_data;

  // Create area-specific image mappings from visual data
  const createAreaImageMap = (images: string[]) => {
    if (!images || images.length < 5) return {};
    return {
      forehead: images[0] || images[1], // Use primary or fallback to second
      left_cheek: images[2],
      right_cheek: images[3], 
      nose: images[4],
      chin: images.length > 5 ? images[5] : ''
    };
  };
  
  const baselineAreaImages = visualData?.baseline_images ? createAreaImageMap(visualData.baseline_images) : {};
  const followUpAreaImages = visualData?.follow_up_images ? createAreaImageMap(visualData.follow_up_images) : {};

  // For now, use legacy structure until all components are updated
  const currentAreaData: AreaComparison = perAreaMetrics[selectedArea] || {};

  // Debug current area data
  console.log(`Current area data for ${selectedArea}:`, currentAreaData);
  console.log('Using visual data:', visualData);
  console.log('Baseline area images:', baselineAreaImages);
  console.log('Follow-up area images:', followUpAreaImages);

  const getTrendIcon = (percentage: number) => {
    if (percentage > 10) return <TrendingUp className="h-4 w-4 text-scoring-excellent" />;
    if (percentage < -10) return <TrendingDown className="h-4 w-4 text-scoring-poor" />;
    return <Minus className="h-4 w-4 text-neutral-500" />;
  };

  const getTreatmentResponseColor = (response: string) => {
    switch (response) {
      case 'excellent': return 'text-scoring-excellent';
      case 'good': return 'text-scoring-good';
      case 'moderate': return 'text-scoring-average';
      case 'stable': return 'text-neutral-600';
      case 'poor': return 'text-scoring-poor';
      default: return 'text-neutral-500';
    }
  };

  const renderAreaSelector = () => (
    <div className="mb-6">
      <Select value={selectedArea} onValueChange={setSelectedArea}>
        <SelectTrigger className="w-64">
          <SelectValue placeholder="Select facial area" />
        </SelectTrigger>
        <SelectContent>
          {Object.entries(areaLabels).map(([key, label]) => (
            <SelectItem key={key} value={key}>
              <div className="flex items-center gap-2">
                <Eye className="h-4 w-4" />
                {label}
              </div>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );

  const renderImageComparison = () => {
    // Use visual data images if area comparisons don't have image URLs
    const baselineImage = baselineAreaImages[selectedArea];
    const followUpImage = followUpAreaImages[selectedArea];
    
    if (!baselineImage && !followUpImage) {
      return (
        <div className="text-center py-8">
          <p className="text-neutral-500">No images available for {selectedArea} comparison</p>
        </div>
      );
    }

    return (
      <div className="grid grid-cols-2 gap-4 mb-6">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-neutral-600">
              Baseline - {areaLabels[selectedArea as keyof typeof areaLabels]}
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            {baselineImage ? (
              <img 
                src={baselineImage} 
                alt={`Baseline ${selectedArea}`}
                className="w-full h-48 object-cover rounded-lg border"
                onError={(e) => {
                  console.error(`Failed to load baseline image for ${selectedArea}:`, baselineImage);
                  e.currentTarget.style.display = 'none';
                  const parent = e.currentTarget.parentElement;
                  if (parent) {
                    parent.innerHTML = '<div class="w-full h-48 bg-neutral-100 rounded-lg border flex items-center justify-center"><span class="text-neutral-500">Image failed to load</span></div>';
                  }
                }}
              />
            ) : (
              <div className="w-full h-48 bg-neutral-100 rounded-lg border flex items-center justify-center">
                <div className="text-center">
                  <span className="text-neutral-500 block">No baseline image available</span>
                  <span className="text-xs text-neutral-400 mt-1 block">Area: {selectedArea}</span>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-neutral-600">
              Follow-up - {areaLabels[selectedArea as keyof typeof areaLabels]}
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            {followUpImage ? (
              <img 
                src={followUpImage} 
                alt={`Follow-up ${selectedArea}`}
                className="w-full h-48 object-cover rounded-lg border"
                onError={(e) => {
                  console.error(`Failed to load follow-up image for ${selectedArea}:`, followUpImage);
                  e.currentTarget.style.display = 'none';
                  const parent = e.currentTarget.parentElement;
                  if (parent) {
                    parent.innerHTML = '<div class="w-full h-48 bg-neutral-100 rounded-lg border flex items-center justify-center"><span class="text-neutral-500">Image failed to load</span></div>';
                  }
                }}
              />
            ) : (
              <div className="w-full h-48 bg-neutral-100 rounded-lg border flex items-center justify-center">
                <div className="text-center">
                  <span className="text-neutral-500 block">No follow-up image available</span>
                  <span className="text-xs text-neutral-400 mt-1 block">Area: {selectedArea}</span>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    );
  };

  const renderClinicalFindings = () => (
    <Card className="mb-6">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FileText className="h-5 w-5" />
          Clinical Findings Comparison - {areaLabels[selectedArea as keyof typeof areaLabels]}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 gap-6">
          <div>
            <h4 className="font-medium text-neutral-800 mb-3">Baseline Analysis</h4>
            <div className="space-y-2">
              {Object.entries(currentAreaData.baseline_findings || {}).map(([condition, data]: [string, any]) => (
                <div key={condition} className="flex justify-between items-center p-2 bg-neutral-50 rounded">
                  <span className="capitalize font-medium">{condition.replace('_', ' ')}</span>
                  <span className="text-sm text-neutral-600">
                    {typeof data === 'object' ? data.severity || 'Normal' : data}
                  </span>
                </div>
              ))}
            </div>
          </div>
          
          <div>
            <h4 className="font-medium text-neutral-800 mb-3">Follow-up Analysis</h4>
            <div className="space-y-2">
              {Object.entries(currentAreaData.follow_up_findings || {}).map(([condition, data]: [string, any]) => (
                <div key={condition} className="flex justify-between items-center p-2 bg-neutral-50 rounded">
                  <span className="capitalize font-medium">{condition.replace('_', ' ')}</span>
                  <span className="text-sm text-neutral-600">
                    {typeof data === 'object' ? data.severity || 'Normal' : data}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );

  const renderProgressMetrics = () => (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-neutral-600">Improvement</p>
              <div className="flex items-center gap-2 mt-1">
                {getTrendIcon(currentAreaData.improvement_percentage || 0)}
                <span className="text-2xl font-bold">
                  {Math.abs(currentAreaData.improvement_percentage || 0).toFixed(1)}%
                </span>
              </div>
            </div>
          </div>
          <Progress 
            value={Math.max(0, currentAreaData.improvement_percentage || 0)} 
            className="mt-3"
          />
        </CardContent>
      </Card>

      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-neutral-600">Treatment Response</p>
              <div className="flex items-center gap-2 mt-1">
                <Activity className="h-4 w-4" />
                <span className={`text-lg font-bold capitalize ${getTreatmentResponseColor(currentAreaData.treatment_response)}`}>
                  {currentAreaData.treatment_response || 'Unknown'}
                </span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-neutral-600">Severity Change</p>
              <div className="flex items-center gap-2 mt-1">
                <Target className="h-4 w-4" />
                <span className="text-2xl font-bold">
                  {currentAreaData.severity_change > 0 ? '+' : ''}{currentAreaData.severity_change || 0}
                </span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );

  const renderKeyFindings = () => (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
      {currentAreaData.key_improvements && currentAreaData.key_improvements.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-scoring-excellent">
              <CheckCircle className="h-5 w-5" />
              Key Improvements
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {currentAreaData.key_improvements.map((improvement: string, index: number) => (
                <li key={index} className="flex items-center gap-2">
                  <ChevronRight className="h-4 w-4 text-scoring-excellent" />
                  <span className="capitalize">{improvement}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {currentAreaData.concerns && currentAreaData.concerns.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-scoring-poor">
              <AlertCircle className="h-5 w-5" />
              Areas of Concern
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {currentAreaData.concerns.map((concern: string, index: number) => (
                <li key={index} className="flex items-center gap-2">
                  <ChevronRight className="h-4 w-4 text-scoring-poor" />
                  <span className="capitalize">{concern}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );

  const renderOverallAssessment = () => (
    <Card>
      <CardHeader>
        <CardTitle>Overall Clinical Assessment</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <h4 className="font-medium text-neutral-800 mb-3">Treatment Efficacy</h4>
            <Badge variant="secondary" className="mb-2">
              Not assessed
            </Badge>
            <p className="text-sm text-neutral-600">
              Overall improvement score: <span className="font-medium">{improvementScore.toFixed(1)}%</span>
            </p>
          </div>
          
          <div>
            <h4 className="font-medium text-neutral-800 mb-3">Compliance Indicators</h4>
            {overallMetrics.key_changes && overallMetrics.key_changes.length > 0 ? (
              <ul className="space-y-1">
                {overallMetrics.key_changes.map((change: string, index: number) => (
                  <li key={index} className="text-sm text-neutral-600">
                    • {change}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-neutral-600">No specific indicators noted</p>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );

  // Check if we have comparison data
  if (!comparisonData || !comparisonData.progress_metrics) {
    return (
      <div className="space-y-6">
        <div className="border-b pb-4">
          <h2 className="text-2xl font-bold text-neutral-900">Dermatologist Comparison Analysis</h2>
          <p className="text-neutral-600 mt-1">No comparison data available</p>
        </div>
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <AlertCircle className="h-12 w-12 text-neutral-400 mx-auto mb-4" />
              <p className="text-neutral-600">No comparison analysis data found.</p>
              <p className="text-sm text-neutral-500 mt-2">Please generate a comparison first.</p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const handleRegenerateComparison = async () => {
    setIsRegenerating(true);
    try {
      // Extract session IDs from URL params and comparison data
      const urlParams = new URLSearchParams(window.location.search);
      const followUpSessionId = urlParams.get('sessionId');
      const patientId = urlParams.get('patientId');
      
      // Try to get baseline session ID from comparison data first
      let baselineSessionId = comparisonData?.baseline_session_id;
      
      // If not available, extract from URL (some routes might have it)
      if (!baselineSessionId) {
        baselineSessionId = urlParams.get('baselineSessionId');
      }
      
      console.log('Regeneration params:', {
        baselineSessionId,
        followUpSessionId,
        patientId,
        comparisonDataKeys: comparisonData ? Object.keys(comparisonData) : []
      });
      
      if (!baselineSessionId || !followUpSessionId || !patientId) {
        toast({
          title: "Error",
          description: `Missing required session information: ${!baselineSessionId ? 'baseline session, ' : ''}${!followUpSessionId ? 'follow-up session, ' : ''}${!patientId ? 'patient ID' : ''}`,
          variant: "destructive"
        });
        return;
      }

      const { data: currentUser } = await supabase.auth.getUser();
      if (!currentUser.user) {
        toast({
          title: "Error", 
          description: "Authentication required",
          variant: "destructive"
        });
        return;
      }

      const { data, error } = await supabase.functions.invoke('generate-progress-comparison', {
        body: {
          patientId,
          doctorId: currentUser.user.id,
          baselineSessionId,
          followUpSessionId,
          analysisType: 'facial',
          treatmentTypes: ['facial']
        }
      });

      if (error) {
        console.error('Error regenerating comparison:', error);
        let errorMsg = error.message || 'Failed to regenerate comparison';
        try {
          if ((error as any).context && typeof (error as any).context.json === 'function') {
            const parsed = await (error as any).context.json();
            if (parsed?.error) errorMsg = parsed.error;
          }
        } catch {}
        toast({
          title: "Comparison Notice",
          description: errorMsg,
          variant: "destructive"
        });
      } else if (data?.error) {
        toast({
          title: "Comparison Notice",
          description: data.error,
          variant: "destructive"
        });
      } else {
        toast({
          title: "Success",
          description: "Comparison regenerated successfully"
        });
        // Refresh the page to load new data
        window.location.reload();
      }
    } catch (error: any) {
      console.error('Error:', error);
      toast({
        title: "Error",
        description: error?.message || "Failed to regenerate comparison", 
        variant: "destructive"
      });
    } finally {
      setIsRegenerating(false);
    }
  };

  // If we don't have structured comparison data
  if (!perAreaMetrics || Object.keys(perAreaMetrics).length === 0) {
    return (
      <div className="space-y-6">
        <div className="border-b pb-4">
          <h2 className="text-2xl font-bold text-neutral-900">Comparison Analysis for {patientName}</h2>
          <p className="text-neutral-600 mt-1">Session IDs: {comparisonData.baseline_session_id?.substring(0, 8)} → {comparisonData.follow_up_session_id?.substring(0, 8)}</p>
        </div>

        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <AlertCircle className="h-12 w-12 text-neutral-400 mx-auto mb-4" />
              <p className="text-neutral-600 mb-4">Area-specific comparison data is not available.</p>
              <p className="text-sm text-neutral-500 mb-4">
                Showing overall comparison using available image data instead.
              </p>
              
              {/* Show image comparison even without area-specific data */}
              {(visualData?.baseline_images?.length > 0 || visualData?.follow_up_images?.length > 0) && (
                <div className="mb-6">
                  <h3 className="text-lg font-semibold mb-4">Visual Comparison</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <h4 className="font-medium mb-2">Baseline</h4>
                      {baselineAreaImages[selectedArea] && (
                        <img 
                          src={baselineAreaImages[selectedArea]} 
                          alt={`Baseline ${selectedArea}`}
                          className="w-full h-64 object-cover rounded-lg border"
                        />
                      )}
                    </div>
                    <div>
                      <h4 className="font-medium mb-2">Follow-up</h4>
                      {followUpAreaImages[selectedArea] && (
                        <img 
                          src={followUpAreaImages[selectedArea]} 
                          alt={`Follow-up ${selectedArea}`}
                          className="w-full h-64 object-cover rounded-lg border"
                        />
                      )}
                    </div>
                  </div>
                </div>
              )}
              
              <Button 
                onClick={handleRegenerateComparison}
                disabled={isRegenerating}
                className="gap-2"
              >
                {isRegenerating ? (
                  <>
                    <RefreshCw className="h-4 w-4 animate-spin" />
                    Regenerating...
                  </>
                ) : (
                  <>
                    <RefreshCw className="h-4 w-4" />
                    Regenerate Comparison
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="border-b pb-4">
        <h2 className="text-2xl font-bold text-neutral-900">Comparison Analysis for {patientName}</h2>
        <div className="flex flex-wrap gap-2 mt-1 text-sm text-neutral-500">
          <span>Generated: {new Date(comparisonData.created_at).toLocaleString()}</span>
          <span>•</span>
          <span>Improvement: {improvementScore.toFixed(1)}%</span>
          <span>•</span>
          <span>Sessions: {comparisonData.baseline_session_id?.substring(0, 8)} → {comparisonData.follow_up_session_id?.substring(0, 8)}</span>
        </div>
      </div>
      
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="detailed">Detailed Analysis</TabsTrigger>
          <TabsTrigger value="clinical">Clinical Assessment</TabsTrigger>
        </TabsList>
        
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.2 }}
          >
            <TabsContent value="overview" className="pt-4">
              {renderAreaSelector()}
              {renderImageComparison()}
              {renderProgressMetrics()}
              {renderKeyFindings()}
            </TabsContent>
            
            <TabsContent value="detailed" className="pt-4">
              {renderAreaSelector()}
              {renderImageComparison()}
              {renderClinicalFindings()}
            </TabsContent>
            
            <TabsContent value="clinical" className="pt-4">
              {renderOverallAssessment()}
            </TabsContent>
          </motion.div>
        </AnimatePresence>
      </Tabs>
      
      <div className="flex justify-center pb-4">
        <Button 
          onClick={handleRegenerateComparison}
          disabled={isRegenerating}
          variant="outline"
          className="gap-2"
        >
          {isRegenerating ? (
            <>
              <RefreshCw className="h-4 w-4 animate-spin" />
              Regenerating...
            </>
          ) : (
            <>
              <RefreshCw className="h-4 w-4" />
              Regenerate Comparison
            </>
          )}
        </Button>
      </div>
    </div>
  );
};