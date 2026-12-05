
import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { TrendingUp, TrendingDown, Minus, Calendar, BarChart3, ArrowRight } from 'lucide-react';
import { useSessionScans } from '@/hooks/useSessionScans';

interface SessionProgressComparisonProps {
  baselineSession: any;
  followUpSession: any;
  patientId: string;
}

export const SessionProgressComparison: React.FC<SessionProgressComparisonProps> = ({
  baselineSession,
  followUpSession,
  patientId
}) => {
  const [comparisonData, setComparisonData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  
  const { sessionScans } = useSessionScans([baselineSession.id, followUpSession.id]);

  useEffect(() => {
    const analyzeProgress = async () => {
      setLoading(true);
      
      try {
        // Get scan data for both sessions
        const baselineScans = sessionScans.find(s => s.sessionId === baselineSession.id);
        const followUpScans = sessionScans.find(s => s.sessionId === followUpSession.id);
        
        if (!baselineScans || !followUpScans) {
          setComparisonData(null);
          return;
        }

        // Calculate time difference
        const timeDiff = Math.round(
          (new Date(followUpSession.session_date).getTime() - new Date(baselineSession.session_date).getTime()) / 
          (1000 * 60 * 60 * 24)
        );

        // Mock analysis data (in real app, this would come from actual analysis results)
        const mockComparison = {
          timeDifference: timeDiff,
          scanCounts: {
            baseline: baselineScans.scanCount,
            followUp: followUpScans.scanCount
          },
          progressMetrics: [
            {
              metric: 'Overall Health Score',
              baseline: 65,
              followUp: 78,
              change: 13,
              unit: '%'
            },
            {
              metric: 'Treatment Response',
              baseline: 45,
              followUp: 72,
              change: 27,
              unit: '%'
            },
            {
              metric: 'Condition Severity',
              baseline: 7.2,
              followUp: 4.8,
              change: -2.4,
              unit: '/10',
              isReverse: true // Lower is better
            }
          ],
          overallTrend: 'improving', // improving, stable, declining
          confidenceLevel: 85
        };

        setComparisonData(mockComparison);
      } catch (error) {
        console.error('Error analyzing progress:', error);
        setComparisonData(null);
      } finally {
        setLoading(false);
      }
    };

    analyzeProgress();
  }, [baselineSession, followUpSession, sessionScans]);

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const getTrendIcon = (change: number, isReverse = false) => {
    const isImproving = isReverse ? change < 0 : change > 0;
    const isStable = Math.abs(change) < 0.1;
    
    if (isStable) return <Minus className="w-4 h-4 text-gray-500" />;
    if (isImproving) return <TrendingUp className="w-4 h-4 text-green-500" />;
    return <TrendingDown className="w-4 h-4 text-red-500" />;
  };

  const getTrendColor = (change: number, isReverse = false) => {
    const isImproving = isReverse ? change < 0 : change > 0;
    const isStable = Math.abs(change) < 0.1;
    
    if (isStable) return 'text-gray-600';
    if (isImproving) return 'text-green-600';
    return 'text-red-600';
  };

  const getOverallTrendBadge = () => {
    switch (comparisonData?.overallTrend) {
      case 'improving':
        return <Badge className="bg-green-100 text-green-800">Improving</Badge>;
      case 'stable':
        return <Badge className="bg-gray-100 text-gray-800">Stable</Badge>;
      case 'declining':
        return <Badge className="bg-red-100 text-red-800">Declining</Badge>;
      default:
        return <Badge variant="outline">Unknown</Badge>;
    }
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="animate-pulse space-y-4">
            <div className="h-4 bg-gray-200 rounded w-1/2"></div>
            <div className="h-4 bg-gray-200 rounded w-3/4"></div>
            <div className="h-4 bg-gray-200 rounded w-1/4"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!comparisonData) {
    return (
      <Card>
        <CardContent className="p-6 text-center">
          <BarChart3 className="w-12 h-12 mx-auto mb-4 text-gray-300" />
          <p className="text-gray-500">Progress comparison not available</p>
          <p className="text-sm text-gray-400">Both sessions need scan data for comparison</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-5 h-5" />
            Progress Comparison
          </div>
          {getOverallTrendBadge()}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Timeline */}
        <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
          <div className="text-center">
            <p className="font-medium text-gray-900">Baseline</p>
            <p className="text-sm text-gray-600">{formatDate(baselineSession.session_date)}</p>
            <p className="text-xs text-gray-500">{comparisonData.scanCounts.baseline} scans</p>
          </div>
          <div className="flex items-center gap-2">
            <ArrowRight className="w-4 h-4 text-gray-400" />
            <span className="text-sm text-gray-600">{comparisonData.timeDifference} days</span>
            <ArrowRight className="w-4 h-4 text-gray-400" />
          </div>
          <div className="text-center">
            <p className="font-medium text-gray-900">Follow-up</p>
            <p className="text-sm text-gray-600">{formatDate(followUpSession.session_date)}</p>
            <p className="text-xs text-gray-500">{comparisonData.scanCounts.followUp} scans</p>
          </div>
        </div>

        {/* Progress Metrics */}
        <div className="space-y-4">
          <h4 className="font-medium text-gray-900">Progress Metrics</h4>
          {comparisonData.progressMetrics.map((metric: any, index: number) => (
            <div key={index} className="flex items-center justify-between p-3 bg-white border border-gray-200 rounded-lg">
              <div className="flex-1">
                <p className="font-medium text-gray-900">{metric.metric}</p>
                <div className="flex items-center gap-4 mt-1">
                  <span className="text-sm text-gray-600">
                    Baseline: {metric.baseline}{metric.unit}
                  </span>
                  <span className="text-sm text-gray-600">
                    Current: {metric.followUp}{metric.unit}
                  </span>
                </div>
              </div>
              <div className={`flex items-center gap-2 ${getTrendColor(metric.change, metric.isReverse)}`}>
                {getTrendIcon(metric.change, metric.isReverse)}
                <span className="font-medium">
                  {metric.change > 0 ? '+' : ''}{metric.change}{metric.unit}
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Confidence Level */}
        <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-blue-900">Analysis Confidence</span>
            <span className="text-sm text-blue-700">{comparisonData.confidenceLevel}%</span>
          </div>
          <div className="w-full bg-blue-200 rounded-full h-2 mt-2">
            <div 
              className="bg-blue-500 h-2 rounded-full transition-all duration-300"
              style={{ width: `${comparisonData.confidenceLevel}%` }}
            ></div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex gap-2 pt-4 border-t border-gray-200">
          <Button variant="outline" size="sm" className="flex-1">
            <Calendar className="w-4 h-4 mr-2" />
            View Detailed Timeline
          </Button>
          <Button variant="outline" size="sm" className="flex-1">
            <BarChart3 className="w-4 h-4 mr-2" />
            Generate Report
          </Button>
        </div>
      </CardContent>
    </Card>
  );
};
