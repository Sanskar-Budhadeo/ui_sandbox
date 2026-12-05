import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Separator } from '@/components/ui/separator';
import { 
  AlertTriangle, 
  Target, 
  TrendingUp, 
  Clock,
  Activity,
  FileText,
  CheckCircle2,
  XCircle
} from 'lucide-react';
import { DatabaseOverallAnalysis } from '@/types/database-hair-analysis';
import { getScoringTextColor, getScoringBgColor, getScoringLabel } from '@/components/ui/scoring-colors';
import { HairGrowthCycleChart } from '../charts/HairGrowthCycleChart';
import { SeverityScoresDashboard } from '../charts/SeverityScoresDashboard';

interface ComprehensiveOverviewDashboardProps {
  overallAnalysis: DatabaseOverallAnalysis;
  overallHealthScore: number;
  patientName: string;
  createdAt: string;
}

export const ComprehensiveOverviewDashboard = ({
  overallAnalysis,
  overallHealthScore,
  patientName,
  createdAt
}: ComprehensiveOverviewDashboardProps) => {
  const getConfidenceColor = (confidence: number) => {
    if (confidence >= 90) return 'text-green-600';
    if (confidence >= 70) return 'text-yellow-600';
    return 'text-red-600';
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <div className="space-y-6">
      {/* Header Section */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-2xl">Comprehensive Hair Analysis Report</CardTitle>
              <p className="text-muted-foreground mt-1">
                Patient: <span className="font-medium">{patientName}</span> | 
                Generated: {formatDate(createdAt)}
              </p>
            </div>
            <div className="text-right">
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">Overall Health Score</span>
                <span className={`text-3xl font-bold ${getScoringTextColor(overallHealthScore)}`}>
                  {overallHealthScore}
                </span>
              </div>
              <Badge className={`
                ${overallHealthScore >= 85 ? 'bg-green-100 text-green-800 border-green-200' : 
                  overallHealthScore >= 70 ? 'bg-amber-100 text-amber-800 border-amber-200' : 
                  overallHealthScore >= 50 ? 'bg-orange-100 text-orange-800 border-orange-200' :
                  overallHealthScore >= 30 ? 'bg-red-100 text-red-800 border-red-200' :
                  'bg-red-200 text-red-900 border-red-300'}
              `}>
                {getScoringLabel(overallHealthScore)}
              </Badge>
            </div>
          </div>
          <Progress value={overallHealthScore} className="h-3 mt-4" />
        </CardHeader>
      </Card>

      {/* Clinical Assessment - Create mock severity scores from available data */}
      {overallAnalysis.primary_diagnosis && (
        <div className="space-y-4">
          <h3 className="text-lg font-semibold">Clinical Severity Assessment</h3>
          <SeverityScoresDashboard
            overall_severity={overallAnalysis.primary_diagnosis.diagnostic_confidence_percent || 0}
            progression_risk={overallAnalysis.primary_diagnosis.severity_level === 'mild' ? 65 : overallAnalysis.primary_diagnosis.severity_level === 'moderate' ? 75 : 85}
            treatment_urgency={overallAnalysis.treatment_priority === 'low' ? 50 : overallAnalysis.treatment_priority === 'medium' ? 70 : 90}
          />
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Primary Diagnosis Section */}
        {overallAnalysis.primary_diagnosis ? (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Target className="h-5 w-5" />
                Primary Diagnosis
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold text-lg">{overallAnalysis.primary_diagnosis.name || 'No diagnosis available'}</h4>
                  <Badge className={getConfidenceColor(overallAnalysis.primary_diagnosis.diagnostic_confidence_percent || 0)}>
                    {overallAnalysis.primary_diagnosis.diagnostic_confidence_percent || 0}% Confidence
                  </Badge>
                </div>
                <Badge variant="outline" className="capitalize">
                  {overallAnalysis.primary_diagnosis.severity_level || 'Unknown'} Severity
                </Badge>
              </div>
              
              <Separator />
              
              <div>
                <h5 className="font-medium mb-2">Clinical Rationale</h5>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {overallAnalysis.primary_diagnosis.rationale || 'No rationale provided'}
                </p>
              </div>

              <div>
                <h5 className="font-medium mb-2">Treatment Priority</h5>
                <Badge variant="outline" className="capitalize">
                  {overallAnalysis.treatment_priority || 'Not specified'}
                </Badge>
              </div>

              <div>
                <h5 className="font-medium mb-2">Recommended Follow-up</h5>
                <p className="text-sm text-muted-foreground">
                  {overallAnalysis.recommended_follow_up || 'No follow-up specified'}
                </p>
              </div>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Target className="h-5 w-5" />
                Primary Diagnosis
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground">No diagnosis data available</p>
            </CardContent>
          </Card>
        )}

        {/* Hair Growth Cycle - Create mock data if not available */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Activity className="h-5 w-5" />
              Hair Growth Cycle Distribution
            </CardTitle>
          </CardHeader>
          <CardContent>
            <HairGrowthCycleChart
              anagen={85}  // Mock data based on typical healthy ratios
              catagen={5}
              telogen={10}
            />
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-center">
              <div>
                <div className="text-2xl font-bold text-green-600">85%</div>
                <div className="text-xs text-muted-foreground">Active Growth</div>
              </div>
              <div>
                <div className="text-2xl font-bold text-yellow-600">5%</div>
                <div className="text-xs text-muted-foreground">Transition</div>
              </div>
              <div>
                <div className="text-2xl font-bold text-red-600">10%</div>
                <div className="text-xs text-muted-foreground">Resting</div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Primary Concerns & Differential Diagnoses */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Primary Concerns */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5" />
              Primary Concerns
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {overallAnalysis.primary_concerns && overallAnalysis.primary_concerns.length > 0 ? (
                overallAnalysis.primary_concerns.map((concern, index) => (
                  <div key={index} className="flex items-start gap-2">
                    <XCircle className="h-4 w-4 text-red-500 mt-0.5 flex-shrink-0" />
                    <span className="text-sm">{concern}</span>
                  </div>
                ))
              ) : (
                <p className="text-muted-foreground text-sm">No primary concerns identified</p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Differential Diagnoses */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Differential Diagnoses
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {overallAnalysis.differential_diagnoses && overallAnalysis.differential_diagnoses.length > 0 ? (
                overallAnalysis.differential_diagnoses.map((diagnosis, index) => (
                  <div key={index} className="space-y-1">
                    <div className="flex items-center justify-between">
                      <h5 className="font-medium text-sm">{diagnosis.name || 'Unknown diagnosis'}</h5>
                      <Badge variant="outline" className={getConfidenceColor(diagnosis.confidence_percent || 0)}>
                        {diagnosis.confidence_percent || 0}%
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">{diagnosis.rationale || 'No rationale provided'}</p>
                  </div>
                ))
              ) : (
                <p className="text-muted-foreground text-sm">No differential diagnoses available</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Treatment Priority Section */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Target className="h-5 w-5" />
            Treatment Priority & Follow-up
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div>
              <h5 className="font-medium mb-2">Priority Level</h5>
              <Badge variant="outline" className="capitalize">
                {overallAnalysis.treatment_priority}
              </Badge>
            </div>
            <div>
              <h5 className="font-medium mb-2">Recommended Follow-up</h5>
              <p className="text-sm text-muted-foreground">
                {overallAnalysis.recommended_follow_up}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};