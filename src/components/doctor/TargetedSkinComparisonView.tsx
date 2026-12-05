import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Progress } from '@/components/ui/progress';
import { Button } from '@/components/ui/button';
import { 
  Target, 
  TrendingUp, 
  TrendingDown, 
  Minus, 
  Activity,
  AlertTriangle,
  FileText,
  Image as ImageIcon,
  ChevronRight,
  CheckCircle,
  MapPin,
  Zap,
  Download,
  Calendar
} from 'lucide-react';
import { motion } from 'framer-motion';
import { generateComparisonHTMLReport } from '@/utils/htmlReportGenerator';
import { SafeMarkdown } from '@/components/ui/SafeMarkdown';
import { safePrint } from '@/lib/print-utils';

interface TargetedSkinComparisonViewProps {
  comparisonData: any;
  treatmentContext?: any;
}

export const TargetedSkinComparisonView: React.FC<TargetedSkinComparisonViewProps> = ({
  comparisonData,
  treatmentContext
}) => {
  const [activeTab, setActiveTab] = useState('overview');

  const handleExportReport = () => {
    const htmlContent = generateComparisonHTMLReport(comparisonData);
    const blob = new Blob([htmlContent], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `skin-comparison-report-${new Date().toISOString().split('T')[0]}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handlePrintReport = async () => {
    const htmlContent = generateComparisonHTMLReport(comparisonData);
    const printWindow = window.open('', '_blank');
    if (printWindow) {
      printWindow.document.write(htmlContent);
      printWindow.document.close();
      
      // Wait for content to load, then trigger print
      printWindow.addEventListener('load', async () => {
        // Give extra time for images to load
        await new Promise(resolve => setTimeout(resolve, 1000));
        printWindow.print();
      });
    }
  };

  const visualData = comparisonData?.visual_comparison_data;
  const progressMetrics = comparisonData?.progress_metrics;

  const getTrendIcon = (value: number) => {
    if (value > 10) return <TrendingUp className="h-4 w-4 text-green-600" />;
    if (value < -10) return <TrendingDown className="h-4 w-4 text-red-600" />;
    return <Minus className="h-4 w-4 text-gray-500" />;
  };

  const getSeverityColor = (severity: string) => {
    switch (severity.toLowerCase()) {
      case 'mild': return 'text-green-600 bg-green-50';
      case 'moderate': return 'text-yellow-600 bg-yellow-50';
      case 'severe': return 'text-red-600 bg-red-50';
      default: return 'text-gray-600 bg-gray-50';
    }
  };

  const renderOverallProgress = () => (
    <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
      <Card>
        <CardContent className="pt-6 text-center">
          <div className="text-2xl font-bold text-gray-900 mb-1">
            {Math.abs(comparisonData?.improvement_score || 0).toFixed(1)}%
          </div>
          <p className="text-sm text-gray-600">Condition Improvement</p>
          <div className="flex justify-center mt-2">
            {getTrendIcon(comparisonData?.improvement_score || 0)}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="pt-6 text-center">
          <div className="text-2xl font-bold text-gray-900 mb-1">
            {progressMetrics?.severity_reduction || 'N/A'}
          </div>
          <p className="text-sm text-gray-600">Severity Reduction</p>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="pt-6 text-center">
          <div className="text-2xl font-bold text-gray-900 mb-1">
            {progressMetrics?.area_reduction || 'N/A'}%
          </div>
          <p className="text-sm text-gray-600">Area Reduction</p>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="pt-6 text-center">
          <div className="text-2xl font-bold text-gray-900 mb-1">
            {progressMetrics?.confidence_score || 'N/A'}%
          </div>
          <p className="text-sm text-gray-600">Analysis Confidence</p>
        </CardContent>
      </Card>
    </div>
  );

  const renderImageComparison = () => {
    const visualChanges = comparisonData?.visual_changes || {};
    
    // Handle both old and new naming conventions for image URLs
    const baselineImage = visualChanges.baseline_image || visualChanges.baseline_image_url;
    const followupImage = visualChanges.followup_image || visualChanges.followup_image_url;
    
    const baselineDate = visualChanges.baseline_date ? new Date(visualChanges.baseline_date).toLocaleDateString() : 'N/A';
    const followupDate = visualChanges.followup_date ? new Date(visualChanges.followup_date).toLocaleDateString() : 'N/A';

    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <ImageIcon className="h-5 w-5" />
              Baseline Condition
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="aspect-square bg-muted rounded-lg overflow-hidden mb-4">
              {baselineImage ? (
                <img 
                  src={baselineImage} 
                  alt="Baseline scan" 
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <ImageIcon className="h-12 w-12 text-gray-400" />
                  <span className="ml-2 text-muted-foreground">Baseline image not available</span>
                </div>
              )}
            </div>
            
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4" />
                <span className="font-medium">Date:</span> {baselineDate}
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-600">Condition:</span>
                <Badge variant="outline">
                  {progressMetrics?.baseline_condition || 'Not specified'}
                </Badge>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-600">Severity:</span>
                <Badge className={getSeverityColor(progressMetrics?.baseline_severity || 'unknown')}>
                  {progressMetrics?.baseline_severity || 'N/A'}
                </Badge>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-600">Affected Area:</span>
                <span className="text-sm font-medium">
                  {progressMetrics?.baseline_area_cm2 || 'N/A'} cm²
                </span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <ImageIcon className="h-5 w-5" />
              Follow-up Condition
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="aspect-square bg-muted rounded-lg overflow-hidden mb-4">
              {followupImage ? (
                <img 
                  src={followupImage} 
                  alt="Follow-up scan" 
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <ImageIcon className="h-12 w-12 text-gray-400" />
                  <span className="ml-2 text-muted-foreground">Follow-up image not available</span>
                </div>
              )}
            </div>
            
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4" />
                <span className="font-medium">Date:</span> {followupDate}
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-600">Condition:</span>
                <Badge variant="outline">
                  {progressMetrics?.follow_up_condition || 'Not specified'}
                </Badge>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-600">Severity:</span>
                <Badge className={getSeverityColor(progressMetrics?.follow_up_severity || 'unknown')}>
                  {progressMetrics?.follow_up_severity || 'N/A'}
                </Badge>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-600">Affected Area:</span>
                <span className="text-sm font-medium">
                  {progressMetrics?.follow_up_area_cm2 || 'N/A'} cm²
                </span>
              </div>
            </div>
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
          Clinical Findings Comparison
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <h4 className="font-medium text-gray-800 mb-3">Baseline Findings</h4>
            <div className="space-y-2">
              {progressMetrics?.baseline_findings ? (
                Object.entries(progressMetrics.baseline_findings).map(([key, value]: [string, any]) => (
                  <div key={key} className="flex justify-between items-center p-2 bg-gray-50 rounded">
                    <span className="capitalize font-medium">{key.replace('_', ' ')}</span>
                    <span className="text-sm text-gray-600">
                      {typeof value === 'object' ? JSON.stringify(value) : value}
                    </span>
                  </div>
                ))
              ) : (
                <p className="text-sm text-gray-500">No baseline findings available</p>
              )}
            </div>
          </div>
          
          <div>
            <h4 className="font-medium text-gray-800 mb-3">Follow-up Findings</h4>
            <div className="space-y-2">
              {progressMetrics?.follow_up_findings ? (
                Object.entries(progressMetrics.follow_up_findings).map(([key, value]: [string, any]) => (
                  <div key={key} className="flex justify-between items-center p-2 bg-gray-50 rounded">
                    <span className="capitalize font-medium">{key.replace('_', ' ')}</span>
                    <span className="text-sm text-gray-600">
                      {typeof value === 'object' ? JSON.stringify(value) : value}
                    </span>
                  </div>
                ))
              ) : (
                <p className="text-sm text-gray-500">No follow-up findings available</p>
              )}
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
              <p className="text-sm font-medium text-gray-600">Pain/Discomfort</p>
              <div className="flex items-center gap-2 mt-1">
                <Target className="h-4 w-4" />
                <span className="text-xl font-bold">
                  {progressMetrics?.pain_improvement || 'N/A'}%
                </span>
              </div>
            </div>
          </div>
          <Progress 
            value={Math.abs(progressMetrics?.pain_improvement || 0)} 
            className="mt-3"
          />
        </CardContent>
      </Card>

      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Inflammation</p>
              <div className="flex items-center gap-2 mt-1">
                <Activity className="h-4 w-4" />
                <span className="text-xl font-bold">
                  {progressMetrics?.inflammation_reduction || 'N/A'}%
                </span>
              </div>
            </div>
          </div>
          <Progress 
            value={Math.abs(progressMetrics?.inflammation_reduction || 0)} 
            className="mt-3"
          />
        </CardContent>
      </Card>

      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Lesion Count</p>
              <div className="flex items-center gap-2 mt-1">
                <MapPin className="h-4 w-4" />
                <span className="text-xl font-bold">
                  {progressMetrics?.lesion_count_change || 'N/A'}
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
      {progressMetrics?.improvements && progressMetrics.improvements.length > 0 && (
        <Card className="border-green-200 bg-green-50">
          <CardHeader>
            <CardTitle className="text-green-800 flex items-center gap-2">
              <CheckCircle className="h-5 w-5" />
              Key Improvements
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {progressMetrics.improvements.map((improvement: string, index: number) => (
                <li key={index} className="flex items-center gap-2">
                  <ChevronRight className="h-4 w-4 text-green-600" />
                  <span className="text-green-700">{improvement}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {progressMetrics?.concerns && progressMetrics.concerns.length > 0 && (
        <Card className="border-orange-200 bg-orange-50">
          <CardHeader>
            <CardTitle className="text-orange-800 flex items-center gap-2">
              <AlertTriangle className="h-5 w-5" />
              Areas of Concern
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {progressMetrics.concerns.map((concern: string, index: number) => (
                <li key={index} className="flex items-center gap-2">
                  <ChevronRight className="h-4 w-4 text-orange-600" />
                  <span className="text-orange-700">{concern}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );

  const renderTreatmentAnalysis = () => (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Zap className="h-5 w-5" />
          Targeted Treatment Analysis
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {treatmentContext && (
          <div className="bg-blue-50 p-4 rounded-lg">
            <h4 className="font-semibold text-blue-800 mb-2">Active Treatment Plan</h4>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-gray-600">Plan Name:</span>
                <span className="ml-2 font-medium">{treatmentContext.plan_name}</span>
              </div>
              <div>
                <span className="text-gray-600">Target Condition:</span>
                <span className="ml-2 font-medium">{treatmentContext.treatment_type}</span>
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
                {progressMetrics?.healing_rate || 'N/A'}%
              </div>
              <p className="text-sm text-gray-600">Healing Rate</p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-4 text-center">
              <div className="text-lg font-bold text-gray-900">
                {progressMetrics?.recurrence_risk || 'N/A'}%
              </div>
              <p className="text-sm text-gray-600">Recurrence Risk</p>
            </CardContent>
          </Card>
        </div>

        {progressMetrics?.recommendations && progressMetrics.recommendations.length > 0 && (
          <div>
            <h4 className="font-semibold text-gray-800 mb-3">Treatment Recommendations</h4>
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
      <div className="flex justify-between items-center border-b pb-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Targeted Skin Analysis Comparison</h2>
          <p className="text-gray-600 mt-1">Focused Analysis of Specific Skin Condition</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={handleExportReport}>
            <Download className="w-4 h-4 mr-2" />
            Export Report
          </Button>
          <Button variant="outline" size="sm" onClick={handlePrintReport}>
            <FileText className="w-4 h-4 mr-2" />
            Print Report
          </Button>
        </div>
      </div>

      {renderOverallProgress()}

      {/* Enhanced Before/After Images Section - Following Template Structure */}
      <div className="space-y-6">
        <h3 className="text-xl font-semibold">📸 Before/After Comparison</h3>
        {renderImageComparison()}
        
        <h3 className="text-xl font-semibold">🔍 Key Changes</h3>
        <Card>
          <CardContent className="pt-6">
            {comparisonData?.key_changes && comparisonData.key_changes.length > 0 ? (
              <ul className="space-y-2">
                {comparisonData.key_changes.map((change: string, index: number) => (
                  <li key={index} className="flex items-center gap-2">
                    <ChevronRight className="h-4 w-4 text-blue-600" />
                    <span>{change}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted-foreground">No significant changes detected.</p>
            )}
          </CardContent>
        </Card>

        <h3 className="text-xl font-semibold">💡 Treatment Effectiveness Analysis</h3>
        <Card>
          <CardContent className="pt-6">
            {comparisonData?.treatment_effectiveness ? (
              <SafeMarkdown 
                content={comparisonData.treatment_effectiveness}
                className="prose prose-gray max-w-none text-gray-700 leading-relaxed"
              />
            ) : (
              <p className="text-muted-foreground">Treatment effectiveness analysis not available.</p>
            )}
          </CardContent>
        </Card>

        <h3 className="text-xl font-semibold">📝 Recommendations</h3>
        <Card>
          <CardContent className="pt-6">
            {comparisonData?.recommendations && comparisonData.recommendations.length > 0 ? (
              <ul className="space-y-2">
                {comparisonData.recommendations.map((rec: string, index: number) => (
                  <li key={index} className="flex items-center gap-2">
                    <ChevronRight className="h-4 w-4 text-green-600" />
                    <span>{rec}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted-foreground">No specific recommendations available.</p>
            )}
          </CardContent>
        </Card>

        <h3 className="text-xl font-semibold">🚀 Next Steps</h3>
        <Card>
          <CardContent className="pt-6">
            {comparisonData?.next_steps && comparisonData.next_steps.length > 0 ? (
              <ul className="space-y-2">
                {comparisonData.next_steps.map((step: string, index: number) => (
                  <li key={index} className="flex items-center gap-2">
                    <ChevronRight className="h-4 w-4 text-orange-600" />
                    <span>{step}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted-foreground">No specific next steps available.</p>
            )}
          </CardContent>
        </Card>

        <h3 className="text-xl font-semibold">📅 Progress Timeline</h3>
        <Card>
          <CardContent className="pt-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <span className="font-medium">Duration:</span>
                <p className="text-lg">{comparisonData?.progress_timeline?.duration_days || 0} days</p>
              </div>
              <div>
                <span className="font-medium">Baseline Date:</span>
                <p className="text-lg">
                  {comparisonData?.visual_changes?.baseline_date 
                    ? new Date(comparisonData.visual_changes.baseline_date).toLocaleDateString() 
                    : 'N/A'}
                </p>
              </div>
              <div>
                <span className="font-medium">Follow-up Date:</span>
                <p className="text-lg">
                  {comparisonData?.visual_changes?.followup_date 
                    ? new Date(comparisonData.visual_changes.followup_date).toLocaleDateString() 
                    : 'N/A'}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};